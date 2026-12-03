import type { Context } from '@deepseek-ai/cordis';
/**
 * Track the provider chosen for each session's model requests. Used by the
 * delegation guide and the anti-nesting guard: when a session's main model is
 * the Antigravity route, delegating to another Antigravity subagent is pure
 * self-recursion and would monopolize the shared pool.
 */
export interface SessionModelTracker {
    providerOf(sessionId: string | undefined): string | undefined;
    isAgySession(sessionId: string | undefined): boolean;
    dispose(): void;
}
export declare function installSessionModelTracker(ctx: Context, agyProviderId: string): SessionModelTracker;
/**
 * Inject the global subagent delegation guide. The provider function reads the
 * assembly's session and suppresses the guide entirely for Antigravity main
 * sessions (anti-nesting), so a reasoning model never sees instructions to
 * delegate to itself.
 */
export declare function installDelegationGuide(ctx: Context, tracker: SessionModelTracker, agyProviderId: string): () => void;
