import { HarnessError } from '@deepseek-ai/dsh-llm';
import type { AgentDriver } from './driver.js';
import { type McpSessionEndpoint } from './mcp-bridge.js';
import type { AcpAvailableModel, AcpPromptPart, AcpPromptResponse, AcpSubscriptionTier } from './types.js';
export declare function isInBandStreamInterruptedNotice(chunkText: string): boolean;
export declare function classifyInBandAgyApiError(chunkText: string): HarnessError | undefined;
export interface AcpAgentCapabilitiesSummary {
    protocolVersion: number;
    image: boolean;
    loadSession: boolean;
    systemPromptAppend: boolean;
}
export interface AcpNewSessionResult {
    sessionId: string;
    currentModelId?: string;
    availableModels: AcpAvailableModel[];
    tier?: AcpSubscriptionTier;
}
export interface AcpStreamCallbacks {
    onThoughtDelta?: (text: string) => void;
    onTextDelta?: (text: string) => void;
    onUsageUpdate?: (used: number, size: number) => void;
}
/**
 * Persistent JSON-RPC 2.0 client over one official `agy acp --stdio` child process.
 */
export declare class AcpWorkerClient {
    #private;
    constructor(opts: {
        agyPath: string;
        onConfigModels?: (models: AcpAvailableModel[]) => void;
        driver?: AgentDriver;
        cwd?: string;
        startupTimeoutMs: number;
        extraArgs?: readonly string[];
        proxy?: string;
    });
    get alive(): boolean;
    get capabilities(): AcpAgentCapabilitiesSummary | undefined;
    get cwd(): string;
    start(): Promise<AcpAgentCapabilitiesSummary>;
    /**
     * Create a new ACP session while preserving Antigravity's official `systemInstruction`
     * 100% untouched (never sets `excludeDefaultComponents: true` or `systemPrompt.append`,
     * avoiding Cloud Code Assist `systemInstruction` WAF false-positive 429s).
     */
    createSession(opts: {
        endpoint?: McpSessionEndpoint;
        cwd?: string;
        /** Official built-in tool names to enable (default: none; DSH tools are used instead). */
        enabledTools?: readonly string[];
        /** Official built-in tools whose permission requests are auto-allowed for this turn. */
        allowedBuiltinTools?: readonly string[];
    }): Promise<AcpNewSessionResult>;
    /**
     * Resume a persisted ACP session (`session/load`) while suppressing historical update replay
     * and keeping Antigravity's `systemInstruction` 100% untouched.
     */
    loadSession(opts: {
        sessionId: string;
        endpoint?: McpSessionEndpoint;
        cwd?: string;
    }): Promise<void>;
    setModel(sessionId: string, rawModelId: string): Promise<void>;
    setStreamCallbacks(sessionId: string, callbacks?: AcpStreamCallbacks): void;
    /**
     * Start `session/prompt` and return its completion promise. Note that when `agy` invokes
     * an MCP tool on this session’s endpoint, this promise remains pending until all MCP tool calls
     * in the turn have resolved and `agy` finishes its final response (or is cancelled).
     */
    prompt(sessionId: string, parts: readonly AcpPromptPart[], timeoutMs?: number): Promise<AcpPromptResponse>;
    /** Request graceful cancellation of an in-flight `session/prompt` turn. */
    cancelPrompt(sessionId: string): void;
    closeSession(sessionId: string): Promise<void>;
    dispose(): Promise<void>;
}
