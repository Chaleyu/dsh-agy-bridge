import { LlmAdapter, type GenerateOptions, type LlmModelInfo, type LlmProviderInfo, type LlmResolvedModelInfo, type StreamChunk } from '@deepseek-ai/dsh-llm';
import { AgyModelCatalog } from './catalog.js';
import type { AgentDriver } from './driver.js';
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
export declare class AgyAcpAdapter extends LlmAdapter {
    #private;
    constructor(opts: {
        getConfig: () => ResolvedBridgeConfig;
        limiter: Semaphore;
        driver?: AgentDriver;
        catalog?: AgyModelCatalog;
        mcpBridge?: LoopbackMcpBridge;
        loadImage?: ImageBytesLoader;
        onCatalogError?: (error: string | undefined) => void;
        onTierUpdated?: (tierName: string | undefined) => void;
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
