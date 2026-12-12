import { LlmAdapter, type GenerateOptions, type LlmModelInfo, type LlmProviderInfo, type LlmResolvedModelInfo, type StreamChunk } from '@deepseek-ai/dsh-llm';
import { AgyModelCatalog } from './catalog.js';
import type { AgentDriver } from './driver.js';
import { type Semaphore } from './concurrency.js';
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
export declare function withDeadline(promise: Promise<unknown>, ms: number): Promise<void>;
export declare class AgyAcpAdapter extends LlmAdapter {
    #private;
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
    });
    get driver(): AgentDriver;
    get catalog(): AgyModelCatalog;
    get pool(): AgyWorkerPool;
    get limiter(): Semaphore;
    get config(): ResolvedBridgeConfig;
    get providerId(): string;
    /** Configured default model, else the first model advertised by `agy acp`. */
    defaultModelId(): string | undefined;
    /** Run one plain-text auxiliary turn (deep search, subagent helpers) on the shared pool. */
    runText(opts: AgyAuxTextOptions): Promise<string>;
    /** Run one vision turn; the image is sent as an ACP image part. */
    runVision(opts: AgyVisionOptions): Promise<string>;
    providerInfo(provider: string): LlmProviderInfo;
    listModels(provider: string): Promise<readonly LlmModelInfo[]>;
    resolveModel(provider: string, model: string, signal?: AbortSignal): Promise<LlmResolvedModelInfo>;
    stream(options: GenerateOptions): AsyncIterable<StreamChunk>;
    dispose(): Promise<void>;
}
