import type { LlmModelInfo, LlmResolvedModelInfo } from '@deepseek-ai/dsh-llm';
import { type AcpAvailableModel, type AcpSubscriptionTier, type CatalogModelEntry, type CatalogSnapshot } from './types.js';
/**
 * Default effective context window cap advertised to DSH so DSH's own visible compaction
 * (`0.8 × 500k = 400k`) runs cleanly before `agy` hits its silent ~500k internal `CHECKPOINT`.
 */
export declare const AGY_PRE_CHECKPOINT_CONTEXT_CAP = 500000;
export declare function clampEffectiveContextWindow(rawWindow: number, maxContextWindow?: number): number;
export declare function defaultContextWindowForModel(modelId: string, maxContextWindow?: number): number;
/**
 * Group raw ACP `availableModels` into clean DSH model families with `reasoningEfforts`
 * while preserving standalone models (`gemini-pro-orchestrator`, single-effort models, etc.).
 */
export declare function buildCatalogEntries(rawModels: readonly AcpAvailableModel[], observedContextWindows?: ReadonlyMap<string, number>, maxContextWindow?: number): CatalogModelEntry[];
export interface AgyModelCatalogOptions {
    cacheDir?: string;
    /** Cache file name inside `cacheDir`; one catalog per ACP backend keeps model lists apart. */
    cacheFile?: string;
    getMaxContextWindow?: () => number;
    /** Injectable model-list projection (the agent driver's `listModels`). */
    listModels?: (rawModels: readonly AcpAvailableModel[], observedContextWindows?: ReadonlyMap<string, number>, maxContextWindow?: number) => readonly CatalogModelEntry[];
}
/**
 * In-memory and disk-backed catalog of models discovered from official `agy acp`.
 */
export declare class AgyModelCatalog {
    #private;
    constructor(opts?: string | AgyModelCatalogOptions);
    get snapshot(): CatalogSnapshot | undefined;
    get hasLiveModels(): boolean;
    get tier(): AcpSubscriptionTier | undefined;
    /**
     * First advertised model family. Used by auxiliary calls (search, image
     * understanding) when the user did not configure `defaultModel`. Never
     * hardcodes a model id: if `agy acp` advertises nothing, the caller reports
     * a clear "run agy login" error instead.
     */
    defaultModelId(): string | undefined;
    recordContextWindow(modelId: string, size: number): void;
    update(rawModels: readonly AcpAvailableModel[], tier?: AcpSubscriptionTier, image?: boolean): CatalogSnapshot;
    toLlmModelInfos(provider: string): LlmModelInfo[];
    /**
     * Map a DSH `(model, reasoningEffort)` pair to the exact ACP `modelId` accepted by `agy`.
     * Accepts both grouped family IDs (`gemini-4-carbon` + `high`) and raw IDs (`gemini-4-carbon-high`).
     */
    resolveRawModelId(model: string, reasoningEffort?: string): string;
    toResolvedModelInfo(provider: string, model: string): LlmResolvedModelInfo;
}
