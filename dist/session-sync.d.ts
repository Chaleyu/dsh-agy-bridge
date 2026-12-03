import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment';
import type { ContentBlock, RequestMessage } from '@deepseek-ai/dsh-llm';
import type { AcpPromptPart, AgyReplayMetadata, McpToolResultContentItem } from './types.js';
export type ImageBytesLoader = (ref: ImageAttachmentRef, signal?: AbortSignal) => Promise<{
    base64: string;
    mimeType: string;
} | undefined>;
export declare function extractReplayMetadata(msg: RequestMessage): AgyReplayMetadata | undefined;
/** Strip third-party persona headers (including model-name banners that change on model switch). */
export declare function cleanSystemPromptText(rawSystemPrompt: string | undefined): string;
/**
 * Extract effective system prompt from `options.system` and `role: 'system'` messages.
 * Under `systemPromptUpdate: 'in-history'`, the latest `system` node holds the effective prompt
 * (and an empty latest node after cleared nodes means no active prompt).
 */
export declare function extractSystemPrompt(messages: readonly RequestMessage[], explicitSystem?: string, endExclusive?: number): string | undefined;
/**
 * Neutralize third-party agent persona headers and format DSH operational guidelines
 * for inclusion in the initial user turn (keeping `agy`'s `systemInstruction` 100% untouched).
 */
export declare function formatHarnessGuidelines(rawSystemPrompt: string | undefined, bridgeToolNames: readonly string[] | boolean): string | undefined;
/**
 * Identify passive ambient context snapshots injected alongside a turn (using DSH's structured
 * `source` metadata rather than matching English prose) so they are ordered before the active request.
 * Active non-human triggers (`tool-jobs`, `subagent-settled`, `agent-message`, `schedule`, `goal`,
 * `webhook`, etc.) return `false` and remain primary turn inputs.
 */
export declare function isAmbientContextMessage(msg: RequestMessage): boolean;
/** Serialize non-image content blocks of a message into deterministic text for digesting or replay. */
export declare function blocksToPlainText(blocks: readonly ContentBlock[]): string;
/**
 * Compute a deterministic digest over the entire prefix `[0, endExclusive)` (including cleaned
 * `system` instructions, `developer` context, `user` messages/snapshots, `assistant` turns, and
 * `tool` results).
 *
 * Stripping third-party model-name persona lines from `system` ensures hot model switching keeps
 * an identical prefix digest, while any genuine prefix mutation (compaction, tool-result pruning,
 * image offload, rewind, or in-place instruction replacement) deterministically triggers a clean rebuild.
 */
export declare function computeHistoryPrefixDigest(messages: readonly RequestMessage[], endExclusive?: number, explicitSystem?: string): string;
/**
 * Convert a DSH `ToolResultMessage`'s blocks (including live images from e.g. `read_image`)
 * plus any mid-turn trailing messages into structured MCP `tools/call` content blocks.
 * Trailing notes are emitted in a separate content item so the tool output itself is never mutated.
 */
export declare function buildMcpToolResultContent(opts: {
    content: readonly ContentBlock[];
    trailingNotes?: readonly string[];
    loadImage?: ImageBytesLoader;
    signal?: AbortSignal;
}): Promise<McpToolResultContentItem[]>;
/** Convert incremental tail messages into ACP prompt parts, placing ambient snapshots before primary inputs. */
export declare function buildIncrementalPromptParts(opts: {
    tailMessages: readonly RequestMessage[];
    priorSystemPrompt?: string;
    loadImage?: ImageBytesLoader;
    signal?: AbortSignal;
}): Promise<AcpPromptPart[]>;
/**
 * Antigravity CLI (`agy`) hard-truncates any single `USER_INPUT` step at 192,000 UTF-8 bytes
 * when constructing the upstream model prompt. Keep individual `USER_INPUT` steps safely below it.
 */
export declare const MAX_USER_INPUT_STEP_BYTES = 176000;
export declare function truncateUtf8Middle(text: string, maxBytes: number): string;
/**
 * Build prompt parts for the first turn of a brand-new session (no prior completed turns).
 * Multi-turn history is always hydrated natively into `agy`'s SQLite trajectory DB, never
 * flattened into an XML `<conversation_history>` text blob.
 */
export declare function buildInitialTurnPromptParts(opts: {
    messages: readonly RequestMessage[];
    systemPrompt?: string;
    bridgeToolNames?: readonly string[] | boolean;
    loadImage?: ImageBytesLoader;
    signal?: AbortSignal;
}): Promise<AcpPromptPart[]>;
export interface PendingToolResolution {
    toolCallId: string;
    content: readonly ContentBlock[];
    text: string;
    isError?: boolean;
    trailingNotes?: readonly string[];
}
export type SessionSyncDecision = {
    kind: 'resolve-pending-tools';
    resolutions: PendingToolResolution[];
} | {
    kind: 'warm-incremental';
    tailMessages: RequestMessage[];
    priorSystemPrompt?: string;
} | {
    kind: 'resume-incremental';
    resumeAcpSessionId: string;
    tailMessages: RequestMessage[];
    priorSystemPrompt?: string;
    anchorHadToolCalls?: boolean;
} | {
    kind: 'cold-full-replay';
    reason: string;
};
/**
 * Deterministic 3-way synchronization state machine between DSH's `options.messages` and an ACP session:
 * 1. `resolve-pending-tools`: settle dispatched MCP tool calls with multimodal content + trailing notes.
 * 2. `warm-incremental` / `resume-incremental`: prefix & toolset unchanged (or aborted tail repairable in-place) -> send only tail additions.
 * 3. `cold-full-replay`: prefix mutated/compacted or no resumable anchor -> open fresh session and hydrate native SQLite trajectory.
 */
export declare function planSessionSync(opts: {
    messages: readonly RequestMessage[];
    explicitSystem?: string;
    activeAcpSessionId?: string;
    lastSyncedAnchorId?: string;
    lastToolsFingerprint?: string;
    currentToolsFingerprint: string;
    lastHistoryPrefixDigest?: string;
    pendingToolCallIds: ReadonlySet<string>;
    allowResumeFromReplay: boolean;
    dshSessionId?: string;
    purpose?: string;
}): SessionSyncDecision;
