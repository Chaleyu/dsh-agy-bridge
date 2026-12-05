import type { Context } from '@deepseek-ai/cordis';

/** Services the bundled archived-session manager needs from a web profile. */
export const SESSION_MANAGER_SERVICES = [
  'webServer',
  'workspaceRegistry',
  'sessionPersistence',
  'sessionQuery',
  'storageDomain',
] as const;

export interface SessionManagerMountContext {
  inject(services: string[], callback: (scope: Context) => void): unknown;
  logger?: { warn?: (message: string) => void };
}

interface SessionManagerModule {
  apply(target: Context): void;
}

/**
 * Mounts the bundled archived-session manager as an optional child fiber.
 *
 * The host half reads its five session services synchronously in apply(), so it
 * cannot join this plugin's top-level inject list: that would keep the whole ACP
 * bridge from loading in TUI and headless profiles. ctx.inject waits for the
 * services and runs the callback only where they all exist.
 */
export function mountSessionManager(
  ctx: SessionManagerMountContext,
  load: () => Promise<unknown>,
  services: readonly string[] = SESSION_MANAGER_SERVICES,
): void {
  const module = load();
  ctx.inject([...services], (scope) => {
    void module.then(
      (loaded) => {
        try {
          (loaded as SessionManagerModule).apply(scope);
        } catch (error) {
          ctx.logger?.warn?.(
            `dsh-acp-bridge: failed to mount the bundled session manager: ${String(error)}`,
          );
        }
      },
      (error: unknown) => {
        ctx.logger?.warn?.(
          `dsh-acp-bridge: failed to load the bundled session manager: ${String(error)}`,
        );
      },
    );
  });
}