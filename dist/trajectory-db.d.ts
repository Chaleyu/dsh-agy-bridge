import type { RequestMessage, ToolSchema } from '@deepseek-ai/dsh-llm';
/**
 * Official Gemini validator-bypass sentinel for replaying completed historical
 * tool calls / model turns that originated from non-Gemini providers (Claude,
 * DeepSeek, OpenAI) or compacted/aborted turns lacking a Google-issued binary
 * `thoughtSignature`.
 */
export declare const GEMINI_DUMMY_THOUGHT_SIGNATURE = "skip_thought_signature_validator";
export declare const AGY_STEP_TYPE_USER_INPUT = 14;
export declare const AGY_STEP_TYPE_PLANNER_RESPONSE = 15;
export declare const AGY_STEP_TYPE_MCP_TOOL = 132;
export interface ConvertedAgyToolCall {
    callId: string;
    dshToolName: string;
    mcpToolName: string;
    qualifiedAcpName: string;
    argumentsJson: string;
    toolSummary: string;
    outputText: string;
    isError: boolean;
}
export type ConvertedAgyStep = {
    kind: 'user-input';
    text: string;
} | {
    kind: 'planner-text';
    text: string;
} | {
    kind: 'planner-tool-batch';
    calls: ConvertedAgyToolCall[];
};
/**
 * Resolve the SQLite database path where `agy` stores a session trajectory
 * (`~/.gemini/antigravity-cli/conversations/<sessionId>.db`, or `$AGY_STATE_DIR` in tests).
 */
export declare function resolveAgyConversationDbPath(sessionId: string, env?: NodeJS.ProcessEnv): string;
/**
 * Split a full DSH `RequestMessage[]` list into:
 * - `historyMessages`: messages up through the last completed `assistant` / `tool` message
 *   (including in-place `system` messages so guidelines updates stay ordered), and
 * - `tailMessages`: trailing `user` / `developer` / `system` inputs for the active `session/prompt`.
 */
export declare function splitMessagesForTrajectorySync(messages: readonly RequestMessage[]): {
    hasPriorTurns: boolean;
    historyMessages: RequestMessage[];
    tailMessages: RequestMessage[];
};
/**
 * Convert historical DSH messages (from any provider — Claude, DeepSeek, OpenAI, or compacted/forked
 * DSH history) into Gemini-valid `agy` trajectory steps:
 * - Strips foreign `reasoning` blocks and attaches `GEMINI_DUMMY_THOUGHT_SIGNATURE` to completed
 *   assistant/tool steps so Cloud Code's validator accepts cross-model history.
 * - Skips orphaned/aborted `tool-call` blocks that have no matching `ToolResultMessage`.
 * - Splits mixed `text + tool-call` assistant messages into separate text and tool-batch steps
 *   so unsigned text and signed `functionCall` parts never mix.
 * - Coalesces consecutive `developer` + ambient + `user` messages into single `USER_INPUT` turns
 *   and guarantees the trajectory starts with a `USER_INPUT` step carrying `<workspace_guidelines>`.
 */
export declare function convertDshMessagesToAgySteps(opts: {
    historyMessages: readonly RequestMessage[];
    explicitSystem?: string;
    tools?: readonly ToolSchema[];
    bridgeToolNames?: readonly string[] | boolean;
}): ConvertedAgyStep[];
/**
 * Hydrate an `agy`-created SQLite session database (`<stateDir>/conversations/<sessionId>.db`)
 * with native multi-step trajectory records converted from DSH's `RequestMessage[]` history.
 */
export declare function hydrateAgyConversationDb(opts: {
    dbPath: string;
    sessionId: string;
    steps: readonly ConvertedAgyStep[];
}): {
    insertedRows: number;
};
/**
 * Inspect a `PLANNER_RESPONSE` step payload (protobuf) and return `true` if its
 * `planner_response` body (top-level field 20) carries one or more `tool_calls` (field 7).
 */
export declare function plannerPayloadHasToolCalls(payload: Uint8Array | null | undefined): boolean;
export interface RepairAgyDbResult {
    repaired: boolean;
    deletedRows: number;
    appendedClosingStep: boolean;
    remainingSteps: number;
}
/**
 * Repair an existing `agy` SQLite conversation database **in-place** after an aborted/interrupted
 * turn so `session/load` can resume the exact same ACP session while preserving all earlier
 * completed steps, real `thoughtSignature`s, and Gemini KV prefix cache:
 * 1. Removes trailing incomplete/canceled steps (`status !== DONE`), orphaned tool-call
 *    `PLANNER_RESPONSE` steps lacking completed `MCP_TOOL` results, and dangling `USER_INPUT`
 *    steps that never received a model response.
 * 2. If the clean prefix ends on a completed `MCP_TOOL` step (i.e. tools finished before abort),
 *    appends a single closing text `PLANNER_RESPONSE` so the next `USER_INPUT` preserves strict
 *    Gemini turn alternation.
 * 3. No-ops without writing if the DB tail is already healthy.
 */
export declare function repairAgyConversationDbTail(opts: {
    dbPath: string;
    sessionId: string;
}): RepairAgyDbResult;
