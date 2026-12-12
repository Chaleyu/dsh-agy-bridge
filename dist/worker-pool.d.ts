import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm';
import type { AgyModelCatalog } from './catalog.js';
import { Semaphore } from './concurrency.js';
import type { AgentDriver } from './driver.js';
import type { LoopbackMcpBridge } from './mcp-bridge.js';
import { type CatalogEvents } from './model-discovery.js';
import { type ImageBytesLoader } from './session-sync.js';
import type { AgyAuxTextOptions, AgyVisionOptions, ResolvedBridgeConfig } from './types.js';
export { SessionRuntime, SessionRuntime as AgyWorkerSlot } from './session-runtime.js';
export { IMPLICIT_CACHE_TTL_MS, MAX_EMPTY_OUTPUT_RETRIES, createInFlightTurnUsageState, estimateIntermediateStepUsage, mapAcpUsageToDsh, reconcileFinalStepUsage, type InFlightTurnUsageState, } from './turn-usage.js';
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
export declare class AgyWorkerPool {
    #private;
    constructor(opts: AgyPoolOptions);
    get limiter(): Semaphore;
    refreshCatalog(): Promise<void>;
    ensureCatalogLoaded(): Promise<void>;
    stream(options: GenerateOptions<string>): AsyncGenerator<StreamChunk>;
    /** Run one plain-text auxiliary turn through the same queue and ACP transport. */
    runText(opts: AgyAuxTextOptions): Promise<string>;
    /** Run one vision auxiliary turn: the image travels as an ACP image part. */
    runVision(opts: AgyVisionOptions): Promise<string>;
    dispose(): Promise<void>;
}
