import z from '@deepseek-ai/schemastery';
import type { AgyEffortSlug, ResolvedBridgeConfig } from './types.js';
export declare const DEFAULT_PROVIDER_ID = "agy-acp";
export declare const DEFAULT_PROVIDER_NAME = "Antigravity (AGY ACP)";
/**
 * Cap advertised DSH `contextWindow` at 500k by default so DSH's visible compaction
 * (`thresholdRatio = 0.8` -> 400k) preempts `agy`'s silent ~500k internal `CHECKPOINT` freeze.
 */
export declare const DEFAULT_MAX_CONTEXT_WINDOW = 500000;
/** Shared limit for every local `agy` call: chat, search, subagents and images. */
export declare const DEFAULT_POOL_SIZE = 2;
export declare const MAX_POOL_SIZE = 8;
/** Reasoning levels exposed by the Antigravity catalog. */
export declare const BRIDGE_EFFORT_SLUGS: readonly ["low", "medium", "high", "xhigh"];
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    providerId: z<string, string, "defined">;
    /**
     * Which ACP backends to mount next to agy. Each mounted backend registers its
     * own provider route <id>-acp, so agy, codex, claude, … show up side by side
     * in the model picker. Empty means "every ACP agent detected on this machine";
     * listing ids narrows the set; `none` mounts only agy. Catalog discovery for
     * an extra backend is lazy and time-boxed, so a slow or logged-out agent
     * cannot stall boot or the model menu.
     */
    additionalAcpAgents: z<string[], string[], "defined">;
    providerName: z<string, string, "volatile-defined">;
    agyPath: z<string, string, "volatile-defined">;
    workingDirectory: z<string, string, "volatile-defined">;
    poolSize: z<number, number, "volatile-defined">;
    defaultModel: z<string, string, "volatile-defined">;
    defaultEffort: z<string, string, "volatile-defined">;
    idleMinutes: z<number, number, "volatile-defined">;
    batchWindowMs: z<number, number, "volatile-defined">;
    startupTimeoutMs: z<number, number, "volatile-defined">;
    requestTimeoutMs: z<number, number, "volatile-defined">;
    maxToolOutputBytes: z<number, number, "volatile-defined">;
    maxContextWindow: z<number, number, "volatile-defined">;
    resumeSessions: z<boolean, boolean, "volatile-defined">;
    proxy: z<string, string, "volatile-defined">;
    searchOverride: z<boolean, boolean, "volatile-defined">;
    delegationGuide: z<boolean, boolean, "volatile-defined">;
    registerSubagentTools: z<boolean, boolean, "volatile-defined">;
    acpSubagentProvider: z<string, string, "volatile-defined">;
    readImageAgy: z<boolean, boolean, "volatile-defined">;
    agyImageTool: z<boolean, boolean, "volatile-defined">;
    imageModel: z<string, string, "volatile-defined">;
    imageEffort: z<string, string, "volatile-defined">;
    imageTimeoutMs: z<number, number, "volatile-defined">;
    imageMaxBytes: z<number, number, "volatile-defined">;
    imageOutputDir: z<string, string, "volatile-defined">;
    uiEnabled: z<boolean, boolean, "volatile-defined">;
    quotaEndpoint: z<string, string, "volatile-defined">;
    quotaApiKeyRef: z<string, string, "volatile-defined">;
    quotaApiKey: z<string, string, "volatile-defined">;
    quotaMinIntervalSec: z<number, number, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    providerId: z<string, string, "defined">;
    /**
     * Which ACP backends to mount next to agy. Each mounted backend registers its
     * own provider route <id>-acp, so agy, codex, claude, … show up side by side
     * in the model picker. Empty means "every ACP agent detected on this machine";
     * listing ids narrows the set; `none` mounts only agy. Catalog discovery for
     * an extra backend is lazy and time-boxed, so a slow or logged-out agent
     * cannot stall boot or the model menu.
     */
    additionalAcpAgents: z<string[], string[], "defined">;
    providerName: z<string, string, "volatile-defined">;
    agyPath: z<string, string, "volatile-defined">;
    workingDirectory: z<string, string, "volatile-defined">;
    poolSize: z<number, number, "volatile-defined">;
    defaultModel: z<string, string, "volatile-defined">;
    defaultEffort: z<string, string, "volatile-defined">;
    idleMinutes: z<number, number, "volatile-defined">;
    batchWindowMs: z<number, number, "volatile-defined">;
    startupTimeoutMs: z<number, number, "volatile-defined">;
    requestTimeoutMs: z<number, number, "volatile-defined">;
    maxToolOutputBytes: z<number, number, "volatile-defined">;
    maxContextWindow: z<number, number, "volatile-defined">;
    resumeSessions: z<boolean, boolean, "volatile-defined">;
    proxy: z<string, string, "volatile-defined">;
    searchOverride: z<boolean, boolean, "volatile-defined">;
    delegationGuide: z<boolean, boolean, "volatile-defined">;
    registerSubagentTools: z<boolean, boolean, "volatile-defined">;
    acpSubagentProvider: z<string, string, "volatile-defined">;
    readImageAgy: z<boolean, boolean, "volatile-defined">;
    agyImageTool: z<boolean, boolean, "volatile-defined">;
    imageModel: z<string, string, "volatile-defined">;
    imageEffort: z<string, string, "volatile-defined">;
    imageTimeoutMs: z<number, number, "volatile-defined">;
    imageMaxBytes: z<number, number, "volatile-defined">;
    imageOutputDir: z<string, string, "volatile-defined">;
    uiEnabled: z<boolean, boolean, "volatile-defined">;
    quotaEndpoint: z<string, string, "volatile-defined">;
    quotaApiKeyRef: z<string, string, "volatile-defined">;
    quotaApiKey: z<string, string, "volatile-defined">;
    quotaMinIntervalSec: z<number, number, "volatile-defined">;
}>>, "plain">;
export type RawPluginConfig = Record<string, unknown>;
export declare function unwrapVolatileConfig(raw?: RawPluginConfig): Record<string, unknown>;
export declare function normalizeEffort(value: unknown, fallback?: AgyEffortSlug): AgyEffortSlug;
export declare function resolveBridgeConfig(raw?: RawPluginConfig): ResolvedBridgeConfig;
