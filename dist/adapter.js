import { LlmAdapter, } from '@deepseek-ai/dsh-llm';
import { AgyModelCatalog } from './catalog.js';
import { agyDriver } from './drivers/agy.js';
import { DEFAULT_PROVIDER_NAME } from './config.js';
import { LoopbackMcpBridge } from './mcp-bridge.js';
import { AgyWorkerPool } from './worker-pool.js';
/**
 * Resolve after `ms` at the latest. The awaited promise is intentionally left
 * running: callers use this to stop blocking on a slow ACP handshake while the
 * discovery it started still lands in the catalog for the next menu open.
 */
export async function withDeadline(promise, ms) {
    let timer;
    try {
        await Promise.race([
            promise.then(() => undefined, () => undefined),
            new Promise((resolve) => {
                timer = setTimeout(resolve, ms);
                timer.unref?.();
            }),
        ]);
    }
    finally {
        clearTimeout(timer);
    }
}
/**
 * Native DeepSeek Harness `LlmAdapter` backed exclusively by the local official
 * Antigravity CLI (`agy acp --stdio`) and a loopback Streamable-HTTP Eager MCP bridge.
 *
 * Every Antigravity call in this plugin (main conversation, deep search,
 * subagents, image understanding, CLI image generation) shares one `Semaphore`,
 * so `poolSize` is a true process-wide concurrency limit.
 */
export class AgyAcpAdapter extends LlmAdapter {
    #getConfig;
    #driver;
    #catalog;
    #mcpBridge;
    #pool;
    #catalogDeadlineMs;
    #lastTierName;
    #onCatalogError;
    #onTierUpdated;
    constructor(opts) {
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
        this.#catalogDeadlineMs = Math.max(0, opts.catalogDeadlineMs ?? 0);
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
    get driver() {
        return this.#driver;
    }
    get catalog() {
        return this.#catalog;
    }
    get pool() {
        return this.#pool;
    }
    get limiter() {
        return this.#pool.limiter;
    }
    get config() {
        return this.#getConfig();
    }
    get providerId() {
        return this.#getConfig().providerId;
    }
    /** Configured default model, else the first model advertised by `agy acp`. */
    defaultModelId() {
        return this.#getConfig().defaultModel ?? this.#catalog.defaultModelId();
    }
    /** Run one plain-text auxiliary turn (deep search, subagent helpers) on the shared pool. */
    runText(opts) {
        const cfg = this.#getConfig();
        return this.#pool.runText({
            ...opts,
            ...(opts.model ? {} : cfg.defaultModel ? { model: cfg.defaultModel } : {}),
            reasoningEffort: opts.reasoningEffort ?? cfg.defaultEffort,
        });
    }
    /** Run one vision turn; the image is sent as an ACP image part. */
    runVision(opts) {
        const cfg = this.#getConfig();
        return this.#pool.runVision({
            ...opts,
            ...(opts.model ? {} : cfg.defaultModel ? { model: cfg.defaultModel } : {}),
            reasoningEffort: opts.reasoningEffort ?? cfg.defaultEffort,
        });
    }
    providerInfo(provider) {
        const cfg = this.#getConfig();
        const tierName = this.#catalog.tier?.name;
        const displayName = tierName && cfg.providerName === DEFAULT_PROVIDER_NAME
            ? `Antigravity (${tierName})`
            : cfg.providerName;
        return {
            id: provider,
            name: displayName,
        };
    }
    async listModels(provider) {
        try {
            const probe = this.#pool.ensureCatalogLoaded();
            if (this.#catalogDeadlineMs > 0) {
                // A timed-out probe keeps running; its failure is reported late rather
                // than dropped, and its models land for the next menu open.
                const settled = probe.catch((err) => {
                    this.#onCatalogError?.(err instanceof Error ? err.message : String(err));
                });
                await withDeadline(settled, this.#catalogDeadlineMs);
                if (!this.#catalog.snapshot)
                    return [];
            }
            else {
                await probe;
            }
            this.#notifyTierIfChanged();
            this.#onCatalogError?.(undefined);
        }
        catch (err) {
            this.#onCatalogError?.(err instanceof Error ? err.message : String(err));
            if (!this.#catalog.snapshot)
                return [];
        }
        return this.#catalog.toLlmModelInfos(provider);
    }
    #notifyTierIfChanged() {
        const nextTier = this.#catalog.tier?.name;
        if (nextTier !== this.#lastTierName) {
            this.#lastTierName = nextTier;
            this.#onTierUpdated?.(nextTier);
        }
    }
    async resolveModel(provider, model, signal) {
        if (signal?.aborted) {
            throw signal.reason ?? new Error('Model resolution aborted');
        }
        if (!this.#catalog.snapshot) {
            try {
                await Promise.race([
                    this.#pool.ensureCatalogLoaded(),
                    ...(signal
                        ? [
                            new Promise((_, reject) => {
                                signal.addEventListener('abort', () => reject(signal.reason ?? new Error('Model resolution aborted')), { once: true });
                            }),
                        ]
                        : []),
                ]);
                this.#onCatalogError?.(undefined);
            }
            catch (err) {
                if (signal?.aborted)
                    throw err;
                this.#onCatalogError?.(err instanceof Error ? err.message : String(err));
            }
        }
        return this.#catalog.toResolvedModelInfo(provider, model);
    }
    stream(options) {
        const cfg = this.#getConfig();
        const model = options.model?.trim() || cfg.defaultModel || this.defaultModelId() || options.model;
        // The configured default thinking level applies whenever DSH leaves the
        // effort unset (main turns, subagent turns); an explicit DSH choice wins.
        const reasoningEffort = options.reasoningEffort ?? cfg.defaultEffort;
        return this.#pool.stream({ ...options, model, reasoningEffort });
    }
    async dispose() {
        await this.#pool.dispose();
        await this.#mcpBridge.close();
    }
}
//# sourceMappingURL=adapter.js.map