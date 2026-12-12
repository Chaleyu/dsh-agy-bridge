import type { TokenUsage } from '@deepseek-ai/dsh-llm';
import type { AcpPromptUsage } from './types.js';
export declare function mapAcpUsageToDsh(usage?: AcpPromptUsage): TokenUsage | undefined;
export declare const IMPLICIT_CACHE_TTL_MS = 3300000;
export declare const MAX_EMPTY_OUTPUT_RETRIES = 2;
export declare function mergeContinuationUsage(finalUsage: TokenUsage | undefined, priorOutputTokens: number, priorReasoningTokens: number, fallbackUsage: TokenUsage | undefined): TokenUsage | undefined;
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
export declare function estimatePromptPartsTokens(parts: readonly {
    type: string;
    text?: string;
}[]): number;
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
