/** Services the bundled archived-session manager needs from a web profile. */
export const SESSION_MANAGER_SERVICES = [
    'webServer',
    'workspaceRegistry',
    'sessionPersistence',
    'sessionQuery',
    'storageDomain',
];
/**
 * Mounts the bundled archived-session manager as an optional child fiber.
 *
 * The host half reads its five session services synchronously in apply(), so it
 * cannot join this plugin's top-level inject list: that would keep the whole ACP
 * bridge from loading in TUI and headless profiles. ctx.inject waits for the
 * services and runs the callback only where they all exist.
 */
export function mountSessionManager(ctx, load, services = SESSION_MANAGER_SERVICES) {
    ctx.inject([...services], async (scope) => {
        let module;
        try {
            module = await load();
        }
        catch (error) {
            ctx.logger?.warn?.(`dsh-acp-bridge: failed to load the bundled session manager: ${String(error)}`);
            return;
        }
        try {
            module.apply(scope);
        }
        catch (error) {
            ctx.logger?.warn?.(`dsh-acp-bridge: failed to mount the bundled session manager: ${String(error)}`);
        }
    });
}
//# sourceMappingURL=session-manager.js.map