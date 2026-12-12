import {
  LlmAdapter,
  type GenerateOptions,
  type LlmModelInfo,
  type LlmProviderInfo,
  type LlmResolvedModelInfo,
  type StreamChunk,
} from '@deepseek-ai/dsh-llm';
import { AgyModelCatalog } from './catalog.js';
import type { AgentDriver } from './driver.js';
import { agyDriver } from './drivers/agy.js';
import { DEFAULT_PROVIDER_NAME } from './config.js';
import { waitWithSignal, type Semaphore } from './concurrency.js';
import { LoopbackMcpBridge } from './mcp-bridge.js';
import type { ImageBytesLoader } from './session-sync.js';
import type { AgyAuxTextOptions, AgyVisionOptions, ResolvedBridgeConfig } from './types.js';
import type { CatalogEvents } from './model-discovery.js';
import { AgyWorkerPool } from './worker-pool.js';

/**
 * Resolve after `ms` at the latest. The awaited promise is intentionally left
 * running: callers use this to stop blocking on a slow ACP handshake while the
 * discovery it started still lands in the catalog for the next menu open.
 */
export async function withDeadline(promise: Promise<unknown>, ms: number): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  try {
    await Promise.race([
      promise.then(() => undefined, () => undefined),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, ms);
        timer.unref?.();
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export class AgyAcpAdapter extends LlmAdapter {
  readonly #getConfig: () => ResolvedBridgeConfig;
  readonly #driver: AgentDriver;
  readonly #catalog: AgyModelCatalog;
  readonly #mcpBridge: LoopbackMcpBridge;
  readonly #pool: AgyWorkerPool;
  readonly #catalogDeadlineMs: number;

  constructor(opts: CatalogEvents & {
    getConfig: () => ResolvedBridgeConfig;
    limiter: Semaphore;
    driver?: AgentDriver;
    catalog?: AgyModelCatalog;
    /**
     * How long `listModels` may block on the first ACP handshake. 0 waits
     * forever (agy). A positive value caps the wait and returns whatever the
     * catalog already knows, so one slow backend cannot freeze the model menu.
     */
    catalogDeadlineMs?: number;
    mcpBridge?: LoopbackMcpBridge;
    loadImage?: ImageBytesLoader;
  }) {
    super();
    this.#getConfig = opts.getConfig;
    this.#driver = opts.driver ?? agyDriver;
    const initialCfg = opts.getConfig();
    this.#catalog =
      opts.catalog ??
      new AgyModelCatalog({
        cacheDir: initialCfg.cacheDir,
        getMaxContextWindow: () => this.#getConfig().maxContextWindow,
        listModels: this.#driver.listModels.bind(this.#driver),
      });
    this.#catalogDeadlineMs = Math.max(0, opts.catalogDeadlineMs ?? 0);
    this.#mcpBridge = opts.mcpBridge ?? new LoopbackMcpBridge();
    this.#pool = new AgyWorkerPool({
      onCatalogError: opts.onCatalogError,
      onCatalogLoaded: opts.onCatalogLoaded,
      onTierUpdated: opts.onTierUpdated,
      getConfig: this.#getConfig,
      driver: this.#driver,
      mcpBridge: this.#mcpBridge,
      catalog: this.#catalog,
      loadImage: opts.loadImage,
      limiter: opts.limiter,
    });
  }

  get driver(): AgentDriver {
    return this.#driver;
  }

  get catalog(): AgyModelCatalog {
    return this.#catalog;
  }

  get pool(): AgyWorkerPool {
    return this.#pool;
  }

  get limiter(): Semaphore {
    return this.#pool.limiter;
  }

  get config(): ResolvedBridgeConfig {
    return this.#getConfig();
  }

  get providerId(): string {
    return this.#getConfig().providerId;
  }

  /** Configured default model, else the first model advertised by `agy acp`. */
  defaultModelId(): string | undefined {
    return this.#getConfig().defaultModel ?? this.#catalog.defaultModelId();
  }

  /** Run one plain-text auxiliary turn (deep search, subagent helpers) on the shared pool. */
  runText(opts: AgyAuxTextOptions): Promise<string> {
    const cfg = this.#getConfig();
    return this.#pool.runText({
      ...opts,
      ...(opts.model ? {} : cfg.defaultModel ? { model: cfg.defaultModel } : {}),
      reasoningEffort: opts.reasoningEffort ?? cfg.defaultEffort,
    });
  }

  /** Run one vision turn; the image is sent as an ACP image part. */
  runVision(opts: AgyVisionOptions): Promise<string> {
    const cfg = this.#getConfig();
    return this.#pool.runVision({
      ...opts,
      ...(opts.model ? {} : cfg.defaultModel ? { model: cfg.defaultModel } : {}),
      reasoningEffort: opts.reasoningEffort ?? cfg.defaultEffort,
    });
  }

  override providerInfo(provider: string): LlmProviderInfo {
    const cfg = this.#getConfig();
    const tierName = this.#catalog.tier?.name;
    const displayName =
      this.#driver.id === 'agy' && tierName && cfg.providerName === DEFAULT_PROVIDER_NAME
        ? `Antigravity (${tierName})`
        : cfg.providerName;
    return {
      id: provider,
      name: displayName,
    };
  }

  override async listModels(provider: string): Promise<readonly LlmModelInfo[]> {
    const probe = this.#pool.refreshCatalog();
    if (!this.#catalog.snapshot?.entries.length) {
      if (this.#catalogDeadlineMs > 0) await withDeadline(probe, this.#catalogDeadlineMs);
      else await probe;
    }
    return this.#catalog.toLlmModelInfos(provider);
  }

  override async resolveModel(
    provider: string,
    model: string,
    signal?: AbortSignal,
  ): Promise<LlmResolvedModelInfo> {
    if (signal?.aborted) {
      throw signal.reason ?? new Error('Model resolution aborted');
    }
    await waitWithSignal(this.#pool.refreshCatalog(), signal);
    return this.#catalog.toResolvedModelInfo(provider, model);
  }

  override stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    const cfg = this.#getConfig();
    const model = options.model?.trim() || cfg.defaultModel || options.model;
    // The configured default thinking level applies whenever DSH leaves the
    // effort unset (main turns, subagent turns); an explicit DSH choice wins.
    const reasoningEffort =
      options.reasoningEffort ?? (cfg.defaultEffort as GenerateOptions['reasoningEffort']);
    return this.#pool.stream({ ...options, model, reasoningEffort });
  }

  async dispose(): Promise<void> {
    await this.#pool.dispose();
    await this.#mcpBridge.close();
  }
}
