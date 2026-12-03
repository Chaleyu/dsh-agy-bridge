import type { Context } from '@deepseek-ai/cordis';

/** Provider id registered by this plugin. */
export const AGY_SEARCH_PROVIDER_ID = 'agy';
/** Base-bundle row that owns `searchProvider`. */
export const WEB_SEARCH_ENTRY_ID = 'web';
/** Base-bundle row that owns the web_search timeout budget. */
export const TOOL_WEB_ENTRY_ID = 'tool-web';
export const SEARCH_TIMEOUT_FIELD = 'searchTimeoutMs';
/** Deep research routinely exceeds the 60s base budget; keep ~2x headroom. */
export const AGY_SEARCH_TIMEOUT_MS = 300_000;

export interface ConfigEntryLike {
  options: { id: string; name?: string; config?: unknown };
}

export interface ConfigRowLike {
  entry: ConfigEntryLike;
  inherited: Record<string, unknown>;
  override: Record<string, unknown>;
}

export interface ProviderSelectionEditor {
  configuration(): ConfigRowLike[];
  edit(
    entry: ConfigEntryLike,
    change: (current: Record<string, unknown>, inherited: Record<string, unknown>) => Record<string, unknown>,
  ): Promise<void>;
}

/** Resolve the optional host `configEditor`; deployments without it simply skip takeover. */
export function providerSelectionEditor(ctx: Context): ProviderSelectionEditor | undefined {
  const service = ctx.get('configEditor') as ProviderSelectionEditor | undefined;
  if (service === undefined) return undefined;
  return typeof service.configuration === 'function' && typeof service.edit === 'function' ? service : undefined;
}

function configOf(row: ConfigRowLike): Record<string, unknown> {
  return (row.entry.options.config ?? {}) as Record<string, unknown>;
}

async function writeField(
  editor: ProviderSelectionEditor,
  row: ConfigRowLike,
  field: string,
  target: unknown,
): Promise<boolean> {
  if (configOf(row)[field] === target) return false;
  await editor.edit(row.entry, (raw) => {
    const next = { ...raw };
    if (target === undefined) Reflect.deleteProperty(next, field);
    else next[field] = target;
    return next;
  });
  return true;
}

/**
 * Apply (or revert) the global web_search takeover: select the AGY provider and
 * raise the tool-web budget to 300000ms. Only the two dedicated fields are
 * touched; user-authored larger budgets are preserved. Failures are reported by
 * the caller and never break provider registration.
 */
export async function applySearchTakeover(
  editor: ProviderSelectionEditor | undefined,
  enabled: boolean,
): Promise<string[]> {
  if (editor === undefined) return [];
  const rows = editor.configuration();
  const changed: string[] = [];

  const web = rows.find((row) => row.entry.options.id === WEB_SEARCH_ENTRY_ID);
  if (web !== undefined) {
    const target: unknown = enabled ? AGY_SEARCH_PROVIDER_ID : web.inherited.searchProvider;
    if (await writeField(editor, web, 'searchProvider', target)) changed.push(WEB_SEARCH_ENTRY_ID);
  }

  const toolWeb = rows.find((row) => row.entry.options.id === TOOL_WEB_ENTRY_ID);
  if (toolWeb !== undefined) {
    const current = configOf(toolWeb)[SEARCH_TIMEOUT_FIELD];
    const target: unknown = enabled
      ? typeof current === 'number' && current >= AGY_SEARCH_TIMEOUT_MS
        ? current
        : AGY_SEARCH_TIMEOUT_MS
      : current === AGY_SEARCH_TIMEOUT_MS
        ? toolWeb.inherited[SEARCH_TIMEOUT_FIELD]
        : current;
    if (await writeField(editor, toolWeb, SEARCH_TIMEOUT_FIELD, target)) changed.push(TOOL_WEB_ENTRY_ID);
  }

  return changed;
}
