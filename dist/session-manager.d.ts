import type { Context } from '@deepseek-ai/cordis';
/** Services the bundled archived-session manager needs from a web profile. */
export declare const SESSION_MANAGER_SERVICES: readonly ["webServer", "workspaceRegistry", "sessionPersistence", "sessionQuery", "storageDomain"];
export interface SessionManagerMountContext {
    inject(services: string[], callback: (scope: Context) => void): unknown;
    logger?: {
        warn?: (message: string) => void;
    };
}
/**
 * Mounts the bundled archived-session manager as an optional child fiber.
 *
 * The host half reads its five session services synchronously in apply(), so it
 * cannot join this plugin's top-level inject list: that would keep the whole ACP
 * bridge from loading in TUI and headless profiles. ctx.inject waits for the
 * services and runs the callback only where they all exist.
 */
export declare function mountSessionManager(ctx: SessionManagerMountContext, load: () => Promise<unknown>, services?: readonly string[]): void;
