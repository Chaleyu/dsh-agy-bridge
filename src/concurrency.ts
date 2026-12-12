export interface SemaphoreStats {
  limit: number;
  inUse: number;
  queued: number;
}

export const DEFAULT_QUEUE_LIMIT = 128;
export const DEFAULT_QUEUE_TIMEOUT_MS = 120_000;

type QueueOptions = { queueLimit?: number; queueTimeoutMs?: number };

interface Waiter {
  cleanup(): void;
  resolve: (release: () => void) => void;
  reject: (error: unknown) => void;
  signal?: AbortSignal;
}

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

  readonly #options: () => QueueOptions;

  constructor(limit: number, options: () => QueueOptions = () => ({})) {
    this.#options = options;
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

  setLimit(limit: number): void {
    const next = Semaphore.normalize(limit);
    if (next === this.#limit) return;
    this.#limit = next;
    this.#drain();
  }

  async acquire(signal?: AbortSignal): Promise<() => void> {
    if (signal?.aborted) throw abortReason(signal);
    if (this.#inUse < this.#limit) {
      this.#inUse += 1;
      return this.#makeRelease();
    }
    const { queueLimit = DEFAULT_QUEUE_LIMIT, queueTimeoutMs = DEFAULT_QUEUE_TIMEOUT_MS } = this.#options();
    if (this.#queue.length >= queueLimit) throw new Error('ACP queue full / ACP 队列已满');
    return new Promise<() => void>((resolve, reject) => {
      const cancel = (reason: Error) => {
        const index = this.#queue.indexOf(waiter);
        if (index < 0) return;
        this.#queue.splice(index, 1);
        waiter.cleanup();
        reject(reason);
      };
      const onAbort = () => cancel(abortReason(signal!));
      const timer = setTimeout(() => cancel(new Error(`ACP queue timed out / ACP 排队超时 (${queueTimeoutMs} ms)`)), queueTimeoutMs);
      const waiter: Waiter = {
        resolve, reject, signal,
        cleanup() {
          clearTimeout(timer);
          signal?.removeEventListener('abort', onAbort);
        },
      };
      signal?.addEventListener('abort', onAbort, { once: true });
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
      waiter.cleanup();
      if (waiter.signal?.aborted) {
        waiter.reject(abortReason(waiter.signal));
        continue;
      }
      this.#inUse += 1;
      waiter.resolve(this.#makeRelease());
    }
  }
}
