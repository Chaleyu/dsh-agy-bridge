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
import type { Semaphore } from './concurrency.js';
import { LoopbackMcpBridge } from './mcp-bridge.js';
import type { ImageBytesLoader } from './session-sync.js';
import type { AgyAuxTextOptions, AgyVisionOptions, ResolvedBridgeConfig } from './types.js';
import { AgyWorkerPool } from './worker-pool.js';

/**
 * Native DeepSeek Harness `LlmAdapter` backed exclusively by the local official
 * Antigravity CLI (`agy acp --stdio`) and a loopback Streamable-HTTP Eager MCP bridge.
 *
 * Every Antigravity call in this plugin (main conversation, deep search,
 * subagents, image understanding, CLI image generation) shares one `Semaphore`,
 * so `poolSize` is a true process-wide concurrency limit.
 */
export class AgyAcpAdapter extends LlmAdapter {
  readonly #getConfig: () => ResolvedBridgeConfig;
  readonly #driver: AgentDriver;
  readonly #catalog: AgyModelCatalog;
  readonly #mcpBridge: LoopbackMcpBridge;
  readonly #pool: AgyWorkerPool;
  #lastTierName?: string;
  #onCatalogError?: (error: string | undefined) => void;
  #onTierUpdated?: (tierName: string | undefined) => void;

  constructor(opts: {
    getConfig: () => ResolvedBridgeConfig;
    limiter: Semaphore;
    driver?: AgentDriver;
    catalog?: AgyModelCatalog;
    mcpBridge?: LoopbackMcpBridge;
    loadImage?: ImageBytesLoader;
    onCatalogError?: (error: string | undefined) => void;
    onTierUpdated?: (tierName: string | undefined) => void;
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
    this.#lastTierName = this.#catalog.tier?.name;
    this.#mcpBridge = opts.mcpBridge ?? new LoopbackMcpBridge();
    this.#onCatalogError = opts.onCatalogError;
    this.#onTierUpdated = opts.onTierUpdated;
    this.#pool = new AgyWorkerPool({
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
      tierName && cfg.providerName === DEFAULT_PROVIDER_NAME
        ? `Antigravity (${tierName})`
        : cfg.providerName;
    return {
      id: provider,
      name: displayName,
    };
  }

  override async listModels(provider: string): Promise<readonly LlmModelInfo[]> {
    try {
      await this.#pool.ensureCatalogLoaded();
      this.#notifyTierIfChanged();
      this.#onCatalogError?.(undefined);
    } catch (err) {
      this.#onCatalogError?.(err instanceof Error ? err.message : String(err));
      if (!this.#catalog.snapshot) return [];
    }
    return this.#catalog.toLlmModelInfos(provider);
  }

  #notifyTierIfChanged(): void {
    const nextTier = this.#catalog.tier?.name;
    if (nextTier !== this.#lastTierName) {
      this.#lastTierName = nextTier;
      this.#onTierUpdated?.(nextTier);
    }
  }

  override async resolveModel(
    provider: string,
    model: string,
    signal?: AbortSignal,
  ): Promise<LlmResolvedModelInfo> {
    if (signal?.aborted) {
      throw signal.reason ?? new Error('Model resolution aborted');
    }
    if (!this.#catalog.snapshot) {
      try {
        await Promise.race([
          this.#pool.ensureCatalogLoaded(),
          ...(signal
            ? [
                new Promise<never>((_, reject) => {
                  signal.addEventListener(
                    'abort',
                    () => reject(signal.reason ?? new Error('Model resolution aborted')),
                    { once: true },
                  );
                }),
              ]
            : []),
        ]);
        this.#onCatalogError?.(undefined);
      } catch (err) {
        if (signal?.aborted) throw err;
        this.#onCatalogError?.(err instanceof Error ? err.message : String(err));
      }
    }
    return this.#catalog.toResolvedModelInfo(provider, model);
  }

  override stream(options: GenerateOptions): AsyncIterable<StreamChunk> {
    const cfg = this.#getConfig();
    const model = options.model?.trim() || cfg.defaultModel || this.defaultModelId() || options.model;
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
