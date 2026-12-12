import type { Semaphore } from '../concurrency.js';
import type { ResolvedBridgeConfig } from '../types.js';
import type { Context } from '@deepseek-ai/cordis';
export interface SubagentToolOptions {
    providerId: string;
    toolName: string;
    defaultModel: () => string | undefined;
    /** Session-based fallback for the anti-nesting check (model.current may be unset). */
    isAgySession?: (sessionId: string) => boolean;
}
/**
 * Register a dedicated Antigravity subagent tool. Delegations run through
 * `ctx.subagents` with the Antigravity route as the child model, so the child's
 * turns also acquire the shared `poolSize` semaphore.
 *
 * Anti-nesting guard: when the calling session's main model is already the
 * Antigravity route, the delegation is refused. Otherwise the child would
 * consume the same small pool and recursively spawn more Antigravity agents.
 */
export declare function registerAgySubagentTool(ctx: Context, options: SubagentToolOptions): (() => void) | undefined;
export declare function bindAcpSubagentTool(ctx: Context, limiter: Semaphore, settings: () => ResolvedBridgeConfig): () => void;
