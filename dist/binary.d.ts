/**
 * Environment variables stripped before spawning `agy` so it never silently
 * falls back from Google AI Pro/Ultra subscription OAuth to pay-per-token API keys.
 */
export declare const STRIPPED_AUTH_ENV_KEYS: readonly ["GEMINI_API_KEY", "GOOGLE_API_KEY", "AGY_ADC_AUTH", "DSH_AGY_LOCAL_KEY"];
export declare function isExecutableFile(candidate: string): boolean;
export declare function findCodexCli(envPath: string): string | undefined;
/**
 * Discover the official local `agy` executable without invoking any unofficial endpoints.
 */
export declare function resolveAgyBinary(explicitPath?: string, env?: NodeJS.ProcessEnv): string;
/**
 * Build a sanitized child environment for `agy acp --stdio` that guarantees
 * subscription OAuth credentials are used rather than ambient API keys.
 */
export declare function createSanitizedAgyEnv(baseEnv?: NodeJS.ProcessEnv, proxy?: string): NodeJS.ProcessEnv;
/**
 * Return the Antigravity CLI state directory and verify whether it is writable.
 * A read-only `~/.gemini/antigravity-cli` causes `agy` token refresh during
 * `session/new` to stall indefinitely.
 */
export declare function checkAgyStateDirectory(homeDir?: string): {
    stateDir: string;
    writable: boolean;
};
/**
 * Query `agy --version` quickly for diagnostics without touching network endpoints.
 */
export declare function probeAgyVersion(agyPath: string, timeoutMs?: number): Promise<string | undefined>;
/** Older ACP binaries may not implement per-session HTTP MCP workers. */
export declare function supportsProcessPerSession(agyPath: string): Promise<boolean>;
