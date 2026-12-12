/**
 * One global counting semaphore shared by every local `agy` call.
 *
 * The limit is `poolSize` (default 2). The main ACP conversation, deep search,
 * subagents, image understanding and CLI image generation all acquire a slot,
 * so a single machine never runs more than `poolSize` Antigravity calls at once.
 * The limit is re-read on every acquire, so settings changes apply live.
 */
export interface SemaphoreStats {
  limit: number;
  inUse: number;
  queued: number;
}

interface Waiter {
  resolve: (release: () => void) => void;
  reject: (error: unknown) => void;
  signal?: AbortSignal;
  onAbort?: () => void;
}

/** Stop one caller waiting without cancelling shared work for other sessions. */
export async function waitWithSignal<T>(pending: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return pending;
  signal.throwIfAborted();
  let onAbort!: () => void;
  try {
    return await Promise.race([pending, new Promise<never>((_, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener('abort', onAbort, { once: true });
    })]);
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}

function abortReason(signal: AbortSignal): Error {
  return signal.reason instanceof Error ? signal.reason : new Error('Request aborted while waiting for an ACP slot');
}

export class Semaphore {
  #limit: number;
  #inUse = 0;
  readonly #queue: Waiter[] = [];

  constructor(limit: number) {
    this.#limit = Semaphore.normalize(limit);
  }

  static normalize(limit: number): number {
    if (!Number.isFinite(limit)) return 1;
    return Math.max(1, Math.min(64, Math.round(limit)));
  }

  get limit(): number {
    return this.#limit;
  }

  get stats(): SemaphoreStats {
    return { limit: this.#limit, inUse: this.#inUse, queued: this.#queue.length };
  }

  /** Change the limit; queued callers are admitted immediately when capacity grows. */
  setLimit(limit: number): void {
    const next = Semaphore.normalize(limit);
    if (next === this.#limit) return;
    this.#limit = next;
    this.#drain();
  }

  /**
   * Wait for one slot. The returned release function is idempotent.
   * Rejects with the signal's reason when aborted while queued.
   */
  async acquire(signal?: AbortSignal): Promise<() => void> {
    if (signal?.aborted) throw abortReason(signal);
    if (this.#inUse < this.#limit) {
      this.#inUse += 1;
      return this.#makeRelease();
    }
    return new Promise<() => void>((resolve, reject) => {
      const waiter: Waiter = { resolve, reject, ...(signal ? { signal } : {}) };
      if (signal) {
        waiter.onAbort = () => {
          const index = this.#queue.indexOf(waiter);
          if (index >= 0) this.#queue.splice(index, 1);
          reject(abortReason(signal));
        };
        signal.addEventListener('abort', waiter.onAbort, { once: true });
      }
      this.#queue.push(waiter);
    });
  }

  async withSlot<T>(signal: AbortSignal | undefined, task: () => Promise<T>): Promise<T> {
    const release = await this.acquire(signal);
    try {
      return await task();
    } finally {
      release();
    }
  }

  #makeRelease(): () => void {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.#inUse = Math.max(0, this.#inUse - 1);
      this.#drain();
    };
  }

  #drain(): void {
    while (this.#inUse < this.#limit && this.#queue.length > 0) {
      const waiter = this.#queue.shift()!;
      if (waiter.onAbort && waiter.signal) {
        waiter.signal.removeEventListener('abort', waiter.onAbort);
      }
      if (waiter.signal?.aborted) {
        waiter.reject(abortReason(waiter.signal));
        continue;
      }
      this.#inUse += 1;
      waiter.resolve(this.#makeRelease());
    }
  }
}
