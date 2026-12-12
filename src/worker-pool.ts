import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm';
import { SharedTransport } from './acp-transport.js';
import type { AgyModelCatalog } from './catalog.js';
import { Semaphore, waitWithSignal } from './concurrency.js';
import type { AgentDriver } from './driver.js';
import type { LoopbackMcpBridge } from './mcp-bridge.js';
import { ModelDiscovery, type CatalogEvents } from './model-discovery.js';
import { SessionRuntime } from './session-runtime.js';
import { extractReplayMetadata, type ImageBytesLoader } from './session-sync.js';
import type { AcpPromptPart, AgyAuxTextOptions, AgyVisionOptions, ResolvedBridgeConfig } from './types.js';

export { SessionRuntime, SessionRuntime as AgyWorkerSlot } from './session-runtime.js';
export {
  IMPLICIT_CACHE_TTL_MS, MAX_EMPTY_OUTPUT_RETRIES, createInFlightTurnUsageState,
  estimateIntermediateStepUsage, mapAcpUsageToDsh, reconcileFinalStepUsage, type InFlightTurnUsageState,
} from './turn-usage.js';

interface AgyPoolOptions extends CatalogEvents {
  getConfig: () => ResolvedBridgeConfig;
  driver?: AgentDriver;
  mcpBridge: LoopbackMcpBridge;
  catalog: AgyModelCatalog;
  loadImage?: ImageBytesLoader;
  /** One process-wide semaphore shared with search, subagents and images. */
  limiter: Semaphore;
}

/** Multiplex independent DSH conversations over one long-lived ACP connection. */
export class AgyWorkerPool {
  readonly #sessions = new Map<string | symbol, { runtime: SessionRuntime; gate: Semaphore }>();
  #transport: SharedTransport;
  readonly #opts: AgyPoolOptions;
  #discovery: ModelDiscovery;
  #lifetime = new AbortController();

  constructor(opts: AgyPoolOptions) {
    this.#opts = opts;
    this.#discovery = this.#createDiscovery();
    this.#transport = this.#createTransport();
  }

  #createTransport(): SharedTransport {
    const discovery = this.#discovery;
    return new SharedTransport(this.#opts.driver, (models, image) =>
      discovery.publish(models, this.#opts.catalog.tier, image));
  }

  #createDiscovery(): ModelDiscovery {
    return new ModelDiscovery(this.#opts.catalog, this.#opts.driver?.id ?? 'agy', this.#opts, async (onModels) => {
      const probe = new SessionRuntime({ ...this.#opts, transport: this.#transport, id: 'catalog', onModels });
      try {
        await probe.probeCatalog();
      } finally {
        await probe.dispose();
      }
    });
  }

  get limiter(): Semaphore {
    return this.#opts.limiter;
  }

  refreshCatalog(): Promise<void> {
    return this.#discovery.refresh();
  }

  ensureCatalogLoaded(): Promise<void> {
    return this.#discovery.ensure();
  }

  #signal(signal?: AbortSignal): AbortSignal {
    const lifetime = this.#lifetime.signal;
    return AbortSignal.any(signal ? [signal, lifetime] : [lifetime]);
  }

  /** Acquire the shared slot using the *current* `poolSize` (live settings). */
  async #acquire(signal?: AbortSignal): Promise<() => void> {
    this.#opts.limiter.setLimit(this.#opts.getConfig().poolSize);
    return this.#opts.limiter.acquire(signal);
  }

  async *stream(options: GenerateOptions<string>): AsyncGenerator<StreamChunk> {
    const lifetime = this.#lifetime.signal;
    const signal = this.#signal(options.signal);
    signal.throwIfAborted();
    await waitWithSignal(this.ensureCatalogLoaded(), signal);
    signal.throwIfAborted();
    const usesConversationSession =
      Boolean(options.sessionId) &&
      (options.purpose === undefined || options.purpose === 'compaction');
    let key: string | symbol = usesConversationSession
      ? String(options.sessionId)
      : Symbol('request');
    // Unkeyed tool continuations can rejoin only another unkeyed request.
    if (typeof key === 'symbol' && options.purpose === undefined) {
      for (let i = options.messages.length - 1; i >= 0; i--) {
        const replay = extractReplayMetadata(options.messages[i]!);
        if (!replay) continue;
        for (const [candidate, { runtime }] of this.#sessions) {
          if (typeof candidate === 'symbol' && runtime.activeAcpSessionId === replay.acpSessionId) key = candidate;
        }
        break;
      }
    }
    let slot = this.#sessions.get(key);
    if (!slot) {
      const gate = new Semaphore(1);
      const runtime = new SessionRuntime({
        ...this.#opts, transport: this.#transport, id: String(key),
        onModels: this.#discovery.publish,
        onIdle: () => {
          if (gate.stats.inUse) return false;
          if (this.#sessions.get(key)?.gate === gate) this.#sessions.delete(key);
          return true;
        },
      });
      slot = { runtime, gate };
      this.#sessions.set(key, slot);
    }
    const { runtime, gate } = slot;
    const unlock = await gate.acquire(signal);
    let releaseSlot: (() => void) | undefined;
    let iterator: AsyncGenerator<StreamChunk> | undefined;
    try {
      releaseSlot = await this.#acquire(signal);
      signal.throwIfAborted();
      lifetime.addEventListener('abort', releaseSlot, { once: true });
      iterator = runtime.streamTurn({ ...options, signal });
      // Iterate explicitly so the slot is released BEFORE a tool-call finish is
      // handed to DSH. Tools then run while the ACP prompt is parked, and can
      // acquire a slot themselves even when poolSize is 1 (no self-deadlock).
      while (true) {
        const step = await iterator.next();
        if (step.done) break;
        if (step.value.type === 'finish' && step.value.reason.kind === 'tool-calls') {
          releaseSlot();
        }
        yield step.value;
      }
    } finally {
      if (releaseSlot) {
        lifetime.removeEventListener('abort', releaseSlot);
        releaseSlot();
      }
      try {
        await iterator?.return(undefined);
      } finally {
        unlock();
        if (!gate.stats.inUse && (!runtime.activeAcpSessionId || (typeof key === 'symbol' && !runtime.hasPendingToolTurn))) {
          if (this.#sessions.get(key) === slot) this.#sessions.delete(key);
          await runtime.dispose();
        }
      }
    }
  }

  /** Run one plain-text auxiliary turn through the same queue and ACP transport. */
  async runText(opts: AgyAuxTextOptions): Promise<string> {
    return this.#runAux([{ type: 'text', text: opts.prompt }], opts);
  }

  /** Run one vision auxiliary turn: the image travels as an ACP image part. */
  async runVision(opts: AgyVisionOptions): Promise<string> {
    const parts: AcpPromptPart[] = [
      { type: 'text', text: opts.prompt },
      { type: 'image', data: Buffer.from(opts.data).toString('base64'), mimeType: opts.mimeType },
    ];
    return this.#runAux(parts, opts);
  }

  async #runAux(
    parts: readonly AcpPromptPart[],
    opts: AgyAuxTextOptions | AgyVisionOptions,
  ): Promise<string> {
    const signal = this.#signal(opts.signal);
    signal.throwIfAborted();
    await waitWithSignal(this.ensureCatalogLoaded(), signal);
    signal.throwIfAborted();
    const release = await this.#acquire(signal);
    const runtime = new SessionRuntime({
      ...this.#opts, transport: this.#transport, id: 'aux', onModels: this.#discovery.publish,
    });
    try {
      return await runtime.runAuxTurn({ ...opts, parts, signal });
    } finally {
      release();
      await runtime.dispose();
    }
  }

  async dispose(): Promise<void> {
    this.#lifetime.abort(new Error('ACP pool disposed'));
    this.#discovery.dispose();
    const transport = this.#transport;
    const slots = [...this.#sessions.values()];
    this.#sessions.clear();
    this.#lifetime = new AbortController();
    this.#discovery = this.#createDiscovery();
    this.#transport = this.#createTransport();
    await Promise.allSettled(slots.map(slot => slot.runtime.dispose()));
    await transport.dispose();
  }
}
