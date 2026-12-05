import type { Context } from '@deepseek-ai/cordis';
import { AgyAcpAdapter } from './adapter.js';
import { Config, resolveBridgeConfig, type RawPluginConfig } from './config.js';
export declare const name = "dsh-acp-bridge";
export declare const inject: readonly ["llm", "tools", "web", "subagents", "systemPrompt"];
export { Config, AgyAcpAdapter, resolveBridgeConfig };
/**
 * Unified, TOS-safe Antigravity plugin:
 * - main conversation via the official `agy acp --stdio` hot-session pool;
 * - deep search, subagents, image understanding and CLI image generation;
 * - one global `poolSize` semaphore for every local `agy` call;
 * - anti-nesting guard when the main model is already Antigravity.
 */
export declare function apply(ctx: Context, config?: RawPluginConfig): void;
declare const _default: {
    name: string;
    inject: readonly ["llm", "tools", "web", "subagents", "systemPrompt"];
    Config: import("@deepseek-ai/schemastery").default<Schemastery.ObjectS<NoInfer<{
        providerId: import("@deepseek-ai/schemastery").default<string, string, "defined">;
        providerName: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        agyPath: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        workingDirectory: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        poolSize: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        defaultModel: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        defaultEffort: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        idleMinutes: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        batchWindowMs: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        startupTimeoutMs: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        requestTimeoutMs: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        maxToolOutputBytes: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        maxContextWindow: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        resumeSessions: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        proxy: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        searchOverride: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        delegationGuide: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        registerSubagentTools: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        readImageAgy: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        agyImageTool: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        imageModel: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        imageEffort: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        imageTimeoutMs: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        imageMaxBytes: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        imageOutputDir: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        sessionsEnabled: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
    }>>, Schemastery.ObjectT<NoInfer<{
        providerId: import("@deepseek-ai/schemastery").default<string, string, "defined">;
        providerName: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        agyPath: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        workingDirectory: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        poolSize: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        defaultModel: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        defaultEffort: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        idleMinutes: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        batchWindowMs: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        startupTimeoutMs: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        requestTimeoutMs: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        maxToolOutputBytes: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        maxContextWindow: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        resumeSessions: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        proxy: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        searchOverride: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        delegationGuide: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        registerSubagentTools: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        readImageAgy: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        agyImageTool: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
        imageModel: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        imageEffort: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        imageTimeoutMs: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        imageMaxBytes: import("@deepseek-ai/schemastery").default<number, number, "volatile-defined">;
        imageOutputDir: import("@deepseek-ai/schemastery").default<string, string, "volatile-defined">;
        sessionsEnabled: import("@deepseek-ai/schemastery").default<boolean, boolean, "volatile-defined">;
    }>>, "plain">;
    apply: typeof apply;
};
export default _default;
