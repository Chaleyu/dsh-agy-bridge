import type { ReasoningEffortId } from '@deepseek-ai/dsh-llm';
/** Recognized reasoning effort levels in ascending order of compute effort. */
export declare const EFFORT_ORDER: readonly ["minimal", "low", "medium", "high", "extra", "xhigh", "max", "ultra", "persistent"];
export type AgyEffortSlug = (typeof EFFORT_ORDER)[number];
/** Raw model entry advertised by `agy acp` in `session/new`. */
export interface AcpAvailableModel {
    modelId: string;
    name: string;
    description?: string;
}
/** Subscription tier metadata returned in `session/new._meta.antigravity.tier`. */
export interface AcpSubscriptionTier {
    id?: string;
    name?: string;
    upgradeUri?: string;
}
/** Grouped model family route exposed to DSH selectors and `resolveModel()`. */
export interface CatalogModelEntry {
    /** Base family ID exposed in DSH (e.g. `gemini-4-carbon`) or standalone ID. */
    id: string;
    /** Clean display name without effort suffix (e.g. `Gemini 4 Carbon`). */
    name: string;
    /** Description shown in model selectors. */
    description?: string;
    /** Map from effort slug (`low` | `medium` | `high` | `xhigh`) to raw `agy` modelId. */
    effortToRawModelId: ReadonlyMap<AgyEffortSlug, string>;
    /** Default effort slug when `effortToRawModelId` is non-empty. */
    defaultEffort?: AgyEffortSlug;
    /** Standalone raw modelId when the model has no effort variants. */
    standaloneRawModelId?: string;
    /** Context window in tokens. */
    contextWindow: number;
}
/** Snapshot of discovered models and account tier from `agy acp`. */
export interface CatalogSnapshot {
    updatedAt: number;
    tier?: AcpSubscriptionTier;
    rawModels: readonly AcpAvailableModel[];
    entries: readonly CatalogModelEntry[];
}
/** Content part accepted by ACP `session/prompt`. */
export type AcpPromptPart = {
    type: 'text';
    text: string;
} | {
    type: 'image';
    data: string;
    mimeType: string;
};
/** Usage counters returned by ACP `session/prompt`. */
export interface AcpPromptUsage {
    inputTokens?: number;
    outputTokens?: number;
    cachedReadTokens?: number;
    cachedWriteTokens?: number;
    thoughtTokens?: number;
    totalTokens?: number;
}
/** Final response of ACP `session/prompt`. */
export interface AcpPromptResponse {
    stopReason?: string;
    usage?: AcpPromptUsage;
}
/** Content item returned inside an MCP `tools/call` response. */
export type McpToolResultContentItem = {
    type: 'text';
    text: string;
} | {
    type: 'image';
    data: string;
    mimeType: string;
};
/** Payload accepted when settling a pending MCP `tools/call` invocation. */
export interface McpToolCallResolution {
    content?: readonly McpToolResultContentItem[];
    text?: string;
    isError?: boolean;
}
/** Suspended MCP `tools/call` invocation awaiting DSH execution. */
export interface PendingMcpToolCall {
    /** Stable DSH tool call ID correlated across assistant and tool messages. */
    toolCallId: string;
    /** Unprefixed DSH tool name (exact match in `options.tools`). */
    toolName: string;
    /** Sanitized JSON string of tool arguments. */
    argumentsJson: string;
    /** Timestamp when the MCP bridge received this invocation. */
    receivedAt: number;
    /** Resolve the suspended HTTP MCP call back to `agy`. */
    resolve: (result: McpToolCallResolution) => void;
    /** Reject/abort the suspended HTTP MCP call when cancelled or torn down. */
    cancel: (reason?: string) => void;
}
/** Adapter-private state persisted inside DSH's `ReplayEnvelope.response`. */
export interface AgyReplayMetadata {
    version: 1;
    dshSessionId?: string;
    acpSessionId: string;
    rawModelId: string;
    syncedMessageCount: number;
    lastAnchorId?: string;
    toolsFingerprint: string;
    historyPrefixDigest?: string;
    cachedPromptBaseline?: number;
    baselineUpdatedAt?: number;
}
/** Resolved runtime configuration for `AgyAcpAdapter`. */
export interface ResolvedAgyAcpConfig {
    providerId: string;
    providerName: string;
    agyPath?: string;
    workingDirectory?: string;
    /** Global concurrent `agy` call limit shared by every bridge feature. */
    poolSize: number;
    idleTtlMs: number;
    batchWindowMs: number;
    startupTimeoutMs: number;
    requestTimeoutMs: number;
    maxToolOutputBytes: number;
    maxContextWindow: number;
    resumeSessions: boolean;
    cacheDir?: string;
}
/** Unified configuration resolved from the `dsh-acp-bridge` settings schema. */
export interface ResolvedBridgeConfig extends ResolvedAgyAcpConfig {
    /** Extra ACP backends to mount next to agy; empty auto-detects. */
    additionalAcpAgents: string[];
    defaultModel?: string;
    defaultEffort: AgyEffortSlug;
    /** Optional HTTP(S) proxy exported to every `agy` child process. Empty = direct. */
    proxy?: string;
    searchOverride: boolean;
    delegationGuide: boolean;
    registerSubagentTools: boolean;
    readImageAgy: boolean;
    agyImageTool: boolean;
    imageModel?: string;
    imageEffort?: AgyEffortSlug;
    imageTimeoutMs: number;
    imageMaxBytes: number;
    imageOutputDir?: string;
    /** Mount the bundled archived-session manager (host routes + settings section). */
    sessionsEnabled: boolean;
    uiEnabled: boolean;
    quota: {
        endpoint?: string;
        apiKeyRef?: string;
        apiKey?: string;
        minIntervalSec?: number;
    };
}
/** One auxiliary (non-conversation) ACP turn executed inside the shared queue. */
export interface AgyAuxTextOptions {
    prompt: string;
    /** Optional model family id or raw `agy` model id. */
    model?: string;
    reasoningEffort?: AgyEffortSlug | string;
    signal?: AbortSignal;
    /**
     * Official read-only built-ins to enable for this auxiliary turn. Main
     * conversations always keep `enabledTools` empty so every local action goes
     * through DSH; deep search opts in only to `search_web`/`read_url_content`.
     */
    builtinTools?: readonly string[];
    /** Built-in tools whose permission prompts are auto-allowed (read-only tools only). */
    allowedBuiltinTools?: readonly string[];
}
/** One auxiliary vision turn: the image is sent as an ACP image part. */
export interface AgyVisionOptions extends Omit<AgyAuxTextOptions, 'prompt'> {
    prompt: string;
    data: Uint8Array;
    mimeType: string;
}
/** Diagnostic report produced by `runDoctor()`. */
export interface AgyDoctorReport {
    ok: boolean;
    agyPath?: string;
    agyVersion?: string;
    stateDir: string;
    stateDirWritable: boolean;
    protocolVersion?: number;
    capabilities?: {
        image: boolean;
        loadSession: boolean;
        systemPromptAppend: boolean;
    };
    tier?: AcpSubscriptionTier;
    rawModelCount: number;
    familyModels: Array<{
        id: string;
        name: string;
        efforts: ReasoningEffortId[];
        defaultEffort?: ReasoningEffortId;
    }>;
    error?: string;
}
