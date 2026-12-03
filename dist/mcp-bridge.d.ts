import http from 'node:http';
import type { ToolSchema } from '@deepseek-ai/dsh-llm';
import type { McpToolCallResolution, PendingMcpToolCall } from './types.js';
export declare const MCP_SERVER_NAME = "dsh";
/** Truncate UTF-8 text to at most `maxBytes` without splitting multi-byte code points. */
export declare function truncateToolOutputUtf8(text: string, maxBytes: number): string;
/** Encode arbitrary DSH tool names into safe MCP tool identifiers (`[a-zA-Z0-9_-]`). */
export declare function encodeMcpToolName(name: string, usedNames: Set<string>): string;
/** Compute a deterministic fingerprint over active tool schemas so we detect schema changes. */
export declare function computeToolsFingerprint(tools: readonly ToolSchema[] | undefined): string;
/** Strip `agy`-injected `toolSummary` unless the DSH tool explicitly declared it. */
export declare function sanitizeMcpToolArguments(rawArgs: unknown, schema: ToolSchema | undefined): Record<string, unknown>;
interface JsonRpcRequest {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: Record<string, unknown>;
}
/** Per-ACP-session tool registration handle on the shared loopback MCP server. */
export declare class McpSessionEndpoint {
    #private;
    readonly token: string;
    readonly path: string;
    constructor(opts: {
        token: string;
        url: string;
        maxToolOutputBytes: number;
        batchWindowMs: number;
        onDispose: () => void;
    });
    /** ACP `session/new` / `session/load` MCP server descriptor (loopback HTTP). */
    toAcpMcpServerConfig(): {
        type: 'http';
        name: string;
        url: string;
        headers: Array<{
            name: string;
            value: string;
        }>;
    };
    setTools(tools: readonly ToolSchema[] | undefined): void;
    get hasTools(): boolean;
    /** Encoded names as advertised by this endpoint in MCP tools/list. */
    get bridgeToolNames(): string[];
    get pendingCount(): number;
    getPendingCalls(): PendingMcpToolCall[];
    /** IDs of pending tool calls that have already been flushed to DSH (excludes staged stragglers). */
    getDispatchedCallIds(): Set<string>;
    getPendingCall(toolCallId: string): PendingMcpToolCall | undefined;
    /** Check whether an ACP `session/request_permission` tool request belongs to our DSH bridge. */
    isAllowedPermissionRequest(toolName?: string, rawInput?: Record<string, unknown>): boolean;
    /** Wait for the next coalesced batch of MCP tool calls during an active prompt turn. */
    onNextBatch(listener: (batch: PendingMcpToolCall[]) => void): () => void;
    /** Resolve one suspended MCP tool call with DSH's `ToolResultMessage` content (text and/or images). */
    resolveToolCall(toolCallId: string, result: McpToolCallResolution): boolean;
    /** Cancel all suspended MCP tool calls (e.g. on user abort or session teardown). */
    cancelAllPending(reason?: string): void;
    dispose(): void;
    /** Handle one JSON-RPC message sent by `agy` over Streamable HTTP. */
    handleRpc(msg: JsonRpcRequest, res: http.ServerResponse): void;
}
/**
 * Shared loopback Streamable-HTTP MCP bridge bound exclusively to `127.0.0.1:0`.
 */
export declare class LoopbackMcpBridge {
    #private;
    ensureStarted(): Promise<string>;
    createSessionEndpoint(opts: {
        maxToolOutputBytes: number;
        batchWindowMs: number;
    }): Promise<McpSessionEndpoint>;
    close(): Promise<void>;
}
export {};
