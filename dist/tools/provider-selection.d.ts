import type { Context } from '@deepseek-ai/cordis';
/** Provider id registered by this plugin. */
export declare const AGY_SEARCH_PROVIDER_ID = "agy";
/** Base-bundle row that owns `searchProvider`. */
export declare const WEB_SEARCH_ENTRY_ID = "web";
/** Base-bundle row that owns the web_search timeout budget. */
export declare const TOOL_WEB_ENTRY_ID = "tool-web";
export declare const SEARCH_TIMEOUT_FIELD = "searchTimeoutMs";
/** Deep research routinely exceeds the 60s base budget; keep ~2x headroom. */
export declare const AGY_SEARCH_TIMEOUT_MS = 300000;
export interface ConfigEntryLike {
    options: {
        id: string;
        name?: string;
        config?: unknown;
    };
}
export interface ConfigRowLike {
    entry: ConfigEntryLike;
    inherited: Record<string, unknown>;
    override: Record<string, unknown>;
}
export interface ProviderSelectionEditor {
    configuration(): ConfigRowLike[];
    edit(entry: ConfigEntryLike, change: (current: Record<string, unknown>, inherited: Record<string, unknown>) => Record<string, unknown>): Promise<void>;
}
/** Resolve the optional host `configEditor`; deployments without it simply skip takeover. */
export declare function providerSelectionEditor(ctx: Context): ProviderSelectionEditor | undefined;
/**
 * Apply (or revert) the global web_search takeover: select the AGY provider and
 * raise the tool-web budget to 300000ms. Only the two dedicated fields are
 * touched; user-authored larger budgets are preserved. Failures are reported by
 * the caller and never break provider registration.
 */
export declare function applySearchTakeover(editor: ProviderSelectionEditor | undefined, enabled: boolean): Promise<string[]>;
