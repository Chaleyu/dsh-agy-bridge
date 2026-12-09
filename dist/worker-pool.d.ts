import type { GenerateOptions, StreamChunk, TokenUsage } from '@deepseek-ai/dsh-llm';
import { AcpWorkerClient, type AcpAgentCapabilitiesSummary } from './acp-client.js';
import { Semaphore } from './concurrency.js';
import type { AgentDriver } from './driver.js';
import type { AgyModelCatalog } from './catalog.js';
import { type LoopbackMcpBridge } from './mcp-bridge.js';
import { type ImageBytesLoader } from './session-sync.js';
import type { AcpPromptPart, AcpPromptUsage, AgyAuxTextOptions, AgyVisionOptions, ResolvedBridgeConfig } from './types.js';
export declare function mapAcpUsageToDsh(usage?: AcpPromptUsage): TokenUsage | undefined;
export declare const IMPLICIT_CACHE_TTL_MS = 3300000;
export declare const MAX_EMPTY_OUTPUT_RETRIES = 2;
export interface InFlightTurnUsageState {
    emittedInput: number;
    emittedOutput: number;
    emittedCacheRead: number;
    emittedCacheWrite: number;
    emittedReasoning: number;
    emittedSteps: number;
    toolBatchCount: number;
    pendingStepUsed?: number;
    lastStepUsed?: number;
    finalStepObservedUsed?: number;
    compactionDetected?: boolean;
    estimatedPrevTotalTokens?: number;
    pendingInputDeltaTokens?: number;
}
export declare function createInFlightTurnUsageState(): InFlightTurnUsageState;
/**
 * Estimate single-step `TokenUsage` for an intermediate tool-calling step (`j < K`)
 * from ACP's real-time `usage_update.used` count (or prompt-delta fallback when omitted)
 * so DSH's context-occupancy meter reflects single-step context pressure while preserving
 * exact end-of-turn cumulative billing and cache-hit ratios.
 */
export declare function estimateIntermediateStepUsage(opts: {
    stepUsedTokens: number;
    emittedOutputChars: number;
    emittedThoughtChars?: number;
    cachedPromptBaseline: number;
    authoritative?: boolean;
}): {
    usage: TokenUsage;
    nextCachedPromptBaseline: number;
    compacted: boolean;
};
/**
 * Reconcile ACP's cumulative `session/prompt` end-of-turn usage against intermediate
 * step usages emitted during tool loops so that:
 * 1. Across steps `1..K`, `sum(step.usage)` equals ACP's cumulative turn totals (including cache hit %);
 * 2. Final step `K` reports only step `K`'s single-step prompt size (avoiding `K × context` 100% spikes).
 */
export declare function reconcileFinalStepUsage(rawUsage: AcpPromptUsage | undefined, turnState: InFlightTurnUsageState | undefined): {
    usage: TokenUsage | undefined;
    nextCachedPromptBaseline: number;
};
/** Owns one ACP transport, including its initialization and crash replacement. */
declare class SharedTransport {
    #private;
    constructor(driver?: AgentDriver);
    get(cfg: ResolvedBridgeConfig): Promise<AcpWorkerClient>;
    recycle(stale: AcpWorkerClient): Promise<void>;
    dispose(): Promise<void>;
}
/** Session-local stream, bridge and replay state. */
export declare class SessionRuntime {
    #private;
    readonly id: string;
    constructor(opts: {
        id: string;
        transport?: SharedTransport;
        onIdle?: () => void;
        getConfig: () => ResolvedBridgeConfig;
        mcpBridge: LoopbackMcpBridge;
        catalog: AgyModelCatalog;
        loadImage?: ImageBytesLoader;
        driver?: AgentDriver;
    });
    get busy(): boolean;
    get hasPendingToolTurn(): boolean;
    get lastUsedAt(): number;
    get boundKey(): string | undefined;
    setBoundKey(key: string | undefined): void;
    get activeAcpSessionId(): string | undefined;
    /** Ensure `agy` is started and fetch catalog models via a lightweight probe session if needed. */
    probeCatalog(): Promise<AcpAgentCapabilitiesSummary>;
    streamTurn(options: GenerateOptions<string>): AsyncGenerator<StreamChunk>;
    /**
     * Run one auxiliary text/vision turn (search, image understanding) on a
     * fresh ACP session over the same warm transport. The caller (AgyWorkerPool)
     * owns the global concurrency slot, so this never bypasses the queue.
     */
    runAuxTurn(opts: {
        parts: readonly AcpPromptPart[];
        model?: string;
        reasoningEffort?: string;
        signal?: AbortSignal;
        timeoutMs?: number;
        builtinTools?: readonly string[];
        allowedBuiltinTools?: readonly string[];
    }): Promise<string>;
    dispose(): Promise<void>;
}
interface AgyPoolOptions {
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
    /** The bridge-wide concurrency semaphore (also used by CLI image generation). */
    get limiter(): Semaphore;
    ensureCatalogLoaded(): Promise<void>;
    stream(options: GenerateOptions<string>): AsyncGenerator<StreamChunk>;
    /** Run one plain-text auxiliary turn through the same queue and ACP transport. */
    runText(opts: AgyAuxTextOptions): Promise<string>;
    /** Run one vision auxiliary turn: the image travels as an ACP image part. */
    runVision(opts: AgyVisionOptions): Promise<string>;
    dispose(): Promise<void>;
}
export { SessionRuntime as AgyWorkerSlot };
