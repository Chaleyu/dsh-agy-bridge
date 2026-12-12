import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import os from 'node:os';
import path from 'node:path';
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm';
import type { LlmModelBadge, LlmModelInfo, LlmResolvedModelInfo } from '@deepseek-ai/dsh-llm';
import {
  EFFORT_ORDER,
  type AcpAvailableModel,
  type AcpSubscriptionTier,
  type AgyEffortSlug,
  type CatalogModelEntry,
  type CatalogSnapshot,
} from './types.js';

const EFFORT_LABELS: Record<AgyEffortSlug, { name: string; description: string }> = {
  minimal: { name: 'Minimal', description: 'Ultra-low latency with minimal thinking' },
  low: { name: 'Low', description: 'Fastest responses with minimal thinking budget' },
  medium: { name: 'Medium', description: 'Balanced reasoning depth and latency' },
  high: { name: 'High', description: 'Deep multi-step reasoning for complex engineering tasks' },
  extra: { name: 'Extra', description: 'Extended reasoning budget above High' },
  xhigh: { name: 'XHigh', description: 'Maximum extended thinking budget' },
  max: { name: 'Max', description: 'Unbounded maximum reasoning depth' },
  ultra: { name: 'Ultra', description: 'Maximum reasoning with automatic task delegation' },
  persistent: { name: 'Persistent', description: 'Keep working on long-running tasks' },
};

const EFFORT_PATTERN = EFFORT_ORDER.join('|');
const EFFORT_SUFFIX_RE = new RegExp(`^(.+)-(${EFFORT_ORDER.filter(id => id !== 'persistent').join('|')})$`, 'i');
/** codex-acp advertises tiers with a bracketed suffix, e.g. `gpt-6.2-sol[xhigh]`. */
const BRACKET_EFFORT_RE = new RegExp(`^(.+?)\\[(${EFFORT_PATTERN})\\]$`, 'i');
const PAREN_EFFORT_NAME_RE = new RegExp(`\\s*\\((${EFFORT_PATTERN})\\)\\s*$`, 'i');

/**
 * Default effective context window cap advertised to DSH so DSH's own visible compaction
 * (`0.8 × 500k = 400k`) runs cleanly before `agy` hits its silent ~500k internal `CHECKPOINT`.
 */
export const AGY_PRE_CHECKPOINT_CONTEXT_CAP = 500_000;

export function clampEffectiveContextWindow(
  rawWindow: number,
  maxContextWindow = AGY_PRE_CHECKPOINT_CONTEXT_CAP,
): number {
  const safeRaw = Math.max(1, Math.round(rawWindow));
  if (maxContextWindow > 0) {
    return Math.min(safeRaw, Math.round(maxContextWindow));
  }
  return safeRaw;
}

export function defaultContextWindowForModel(
  modelId: string,
  maxContextWindow = AGY_PRE_CHECKPOINT_CONTEXT_CAP,
): number {
  const lower = modelId.toLowerCase();
  let raw = 131_072;
  if (lower.startsWith('gemini-')) raw = 1_048_576;
  else if (lower.startsWith('claude-')) raw = 200_000;
  return clampEffectiveContextWindow(raw, maxContextWindow);
}

function chooseDefaultEffort(
  familyId: string,
  efforts: ReadonlyMap<AgyEffortSlug, AcpAvailableModel>,
): AgyEffortSlug {
  if (familyId.includes('hydrogen') && efforts.has('high')) return 'high';
  if (efforts.has('medium')) return 'medium';
  return efforts.keys().next().value!;
}

/**
 * Group raw ACP `availableModels` into clean DSH model families with `reasoningEfforts`
 * while preserving standalone models (`gemini-pro-orchestrator`, single-effort models, etc.).
 */
export function buildCatalogEntries(
  rawModels: readonly AcpAvailableModel[],
  observedContextWindows?: ReadonlyMap<string, number>,
  maxContextWindow = AGY_PRE_CHECKPOINT_CONTEXT_CAP,
): CatalogModelEntry[] {
  interface DraftGroup {
    first: AcpAvailableModel;
    base?: AcpAvailableModel;
    efforts: Map<AgyEffortSlug, AcpAvailableModel>;
    aliases?: AcpAvailableModel[];
  }

  const groups = new Map<string, DraftGroup>();
  for (const raw of rawModels) {
    if (!raw.modelId) continue;
    const match = EFFORT_SUFFIX_RE.exec(raw.modelId) ?? BRACKET_EFFORT_RE.exec(raw.modelId);
    const familyId = match?.[1] ?? raw.modelId;
    let group = groups.get(familyId);
    if (!group) {
      group = { first: raw, efforts: new Map() };
      groups.set(familyId, group);
    }
    if (!match) {
      group.base ??= raw;
      continue;
    }
    const effort = match[2]!.toLowerCase() as AgyEffortSlug;
    const previous = group.efforts.get(effort);
    if (!previous) {
      group.efforts.set(effort, raw);
    } else if (previous.modelId !== raw.modelId) {
      const preferRaw = raw.modelId.endsWith(']');
      (group.aliases ??= []).push(preferRaw ? previous : raw);
      if (preferRaw) group.efforts.set(effort, raw);
    }
  }

  const entries = new Map<string, CatalogModelEntry>();
  function addStandalone(raw: AcpAvailableModel): void {
    if (entries.has(raw.modelId)) return;
    const size = observedContextWindows?.get(raw.modelId) ?? defaultContextWindowForModel(raw.modelId, 0);
    entries.set(raw.modelId, {
      id: raw.modelId,
      name: raw.name || raw.modelId,
      description: raw.description,
      effortToRawModelId: new Map(),
      standaloneRawModelId: raw.modelId,
      contextWindow: clampEffectiveContextWindow(size, maxContextWindow),
    });
  }
  for (const [familyId, group] of groups) {
    if (group.efforts.size === 0 || (group.efforts.size === 1 && !group.base && !group.aliases)) {
      addStandalone(group.first);
      continue;
    }
    const efforts = new Map<AgyEffortSlug, string>();
    for (const slug of EFFORT_ORDER) {
      const raw = group.efforts.get(slug);
      if (raw) efforts.set(slug, raw.modelId);
    }
    const defaultEffort = group.base ? undefined : chooseDefaultEffort(familyId, group.efforts);
    const defaultRawId = defaultEffort ? efforts.get(defaultEffort)! : familyId;
    const size = observedContextWindows?.get(defaultRawId) ??
      observedContextWindows?.get(familyId) ?? defaultContextWindowForModel(familyId, 0);
    entries.set(familyId, {
      id: familyId,
      name: group.base?.name || group.first.name?.replace(PAREN_EFFORT_NAME_RE, '').trim() || familyId,
      description: group.base?.description ?? group.first.description,
      standaloneRawModelId: group.base?.modelId,
      effortToRawModelId: efforts,
      defaultEffort,
      contextWindow: clampEffectiveContextWindow(size, maxContextWindow),
    });
    for (const alias of group.aliases ?? []) addStandalone(alias);
  }

  return [...entries.values()];
}

function tierBadge(tier?: AcpSubscriptionTier): LlmModelBadge | undefined {
  if (!tier?.name) return undefined;
  const lower = tier.name.toLowerCase();
  if (lower.includes('ultra')) return { text: 'Ultra', tone: 'success' };
  if (lower.includes('pro')) return { text: 'Pro', tone: 'info' };
  return { text: tier.name, tone: 'neutral' };
}

export interface AgyModelCatalogOptions {
  cacheDir?: string;
  /** Cache file name inside `cacheDir`; one catalog per ACP backend keeps model lists apart. */
  cacheFile?: string;
  getMaxContextWindow?: () => number;
  /** Injectable model-list projection (the agent driver's `listModels`). */
  listModels?: (
    rawModels: readonly AcpAvailableModel[],
    observedContextWindows?: ReadonlyMap<string, number>,
    maxContextWindow?: number,
  ) => readonly CatalogModelEntry[];
}

/**
 * In-memory and disk-backed catalog of models discovered from official `agy acp`.
 */
export class AgyModelCatalog {
  #snapshot?: CatalogSnapshot;
  #live = false;
  #image = false;
  readonly #contextWindows = new Map<string, number>();
  readonly #cacheFilePath?: string;
  readonly #getMaxContextWindow: () => number;
  readonly #listModels: NonNullable<AgyModelCatalogOptions['listModels']>;

  constructor(opts?: string | AgyModelCatalogOptions) {
    const cacheDir = typeof opts === 'string' ? opts : opts?.cacheDir;
    this.#getMaxContextWindow =
      (typeof opts === 'object' && opts?.getMaxContextWindow) ||
      (() => AGY_PRE_CHECKPOINT_CONTEXT_CAP);
    this.#listModels =
      (typeof opts === 'object' && opts?.listModels) ||
      ((rawModels, observedContextWindows, maxContextWindow) =>
        buildCatalogEntries(rawModels, observedContextWindows, maxContextWindow));
    const baseDir = cacheDir ?? path.join(os.homedir(), '.dsh', 'cache');
    const cacheFile =
      (typeof opts === 'object' && opts?.cacheFile) || 'dsh-agy-bridge-catalog.json';
    this.#cacheFilePath = path.join(baseDir, cacheFile);
    this.#loadFromDisk();
  }

  get snapshot(): CatalogSnapshot | undefined {
    return this.#snapshot;
  }

  get hasLiveModels(): boolean {
    return this.#live && !!this.#snapshot?.entries.length;
  }

  get tier(): AcpSubscriptionTier | undefined {
    return this.#snapshot?.tier;
  }

  /**
   * First advertised model family. Used by auxiliary calls (search, image
   * understanding) when the user did not configure `defaultModel`. Never
   * hardcodes a model id: if `agy acp` advertises nothing, the caller reports
   * a clear "run agy login" error instead.
   */
  defaultModelId(): string | undefined {
    return this.#snapshot?.entries[0]?.id;
  }

  recordContextWindow(modelId: string, size: number): void {
    if (!Number.isFinite(size) || size <= 0) return;
    if (this.#contextWindows.get(modelId) === size) return;
    if (!this.#snapshot?.rawModels.some(model => model.modelId === modelId)) return;
    this.#contextWindows.set(modelId, size);
    this.#snapshot = {
      ...this.#snapshot,
      entries: [...this.#listModels(this.#snapshot.rawModels, this.#contextWindows, this.#getMaxContextWindow())],
    };
  }

  update(rawModels: readonly AcpAvailableModel[], tier?: AcpSubscriptionTier, image = false): CatalogSnapshot {
    if (!rawModels.length) tier = undefined;
    if (this.#live && this.#snapshot && image === this.#image &&
        isDeepStrictEqual(tier, this.#snapshot.tier) && isDeepStrictEqual(rawModels, this.#snapshot.rawModels)) {
      return this.#snapshot;
    }
    const ids = new Set(rawModels.map(model => model.modelId));
    for (const id of this.#contextWindows.keys()) {
      if (!ids.has(id)) this.#contextWindows.delete(id);
    }
    const entries = [...this.#listModels(
      rawModels,
      this.#contextWindows,
      this.#getMaxContextWindow(),
    )];
    const next: CatalogSnapshot = {
      updatedAt: Date.now(),
      tier,
      rawModels: [...rawModels],
      entries,
    };
    this.#image = image;
    this.#snapshot = next;
    this.#live = true;
    this.#saveToDisk(next);
    return next;
  }

  toLlmModelInfos(provider: string): LlmModelInfo[] {
    if (!this.#snapshot) return [];
    const badge = tierBadge(this.#snapshot.tier);
    return this.#snapshot.entries.map((entry) => ({
      provider,
      id: entry.id,
      name: entry.name,
      ...(entry.description ? { description: entry.description } : {}),
      inputModalities: this.#image ? ['text', 'image'] : ['text'],
      ...(badge ? { badge } : {}),
    }));
  }

  /**
   * Map a DSH `(model, reasoningEffort)` pair to the exact ACP `modelId` accepted by `agy`.
   * Accepts both grouped family IDs (`gemini-4-carbon` + `high`) and raw IDs (`gemini-4-carbon-high`).
   */
  resolveRawModelId(model: string, reasoningEffort?: string): string {
    const entries = this.#snapshot?.entries ?? [];
    const family = entries.find((e) => e.id === model);
    if (family) {
      if (family.effortToRawModelId.size > 0) {
        if (reasoningEffort) {
          const matched = family.effortToRawModelId.get(reasoningEffort.toLowerCase() as AgyEffortSlug);
          if (matched) return matched;
        }
        if (family.standaloneRawModelId) return family.standaloneRawModelId;
        const fallbackEffort = family.defaultEffort ?? 'medium';
        return (
          family.effortToRawModelId.get(fallbackEffort) ??
          family.effortToRawModelId.values().next().value!
        );
      }
      return family.standaloneRawModelId ?? family.id;
    }

    // Check if caller passed a raw ID directly or if a single-variant model matches base prefix
    const rawMatch = this.#snapshot?.rawModels.find((m) => m.modelId === model);
    if (rawMatch) return rawMatch.modelId;

    // Fallback synthesis when catalog hasn't been populated yet or unlisted model requested
    if (reasoningEffort && !EFFORT_SUFFIX_RE.test(model)) {
      const candidate = `${model}-${reasoningEffort.toLowerCase()}`;
      if (!this.#snapshot || this.#snapshot.rawModels.some((m) => m.modelId === candidate)) {
        return candidate;
      }
    }
    return model;
  }

  toResolvedModelInfo(provider: string, model: string): LlmResolvedModelInfo {
    const maxWin = this.#getMaxContextWindow();
    const entries = this.#snapshot?.entries ?? [];
    const family = entries.find((e) => e.id === model);
    if (family) {
      const efforts = [...family.effortToRawModelId.keys()].map((slug) => ({
        id: ReasoningEffortId(slug),
        name: EFFORT_LABELS[slug].name,
        description: EFFORT_LABELS[slug].description,
      }));
      const defaultRawId =
        (family.defaultEffort ? family.effortToRawModelId.get(family.defaultEffort) : undefined) ??
        family.standaloneRawModelId ??
        family.id;
      const rawWindow =
        this.#contextWindows.get(defaultRawId) ??
        this.#contextWindows.get(family.id) ??
        defaultContextWindowForModel(family.id, 0);
      const contextWindow = clampEffectiveContextWindow(rawWindow, maxWin);
      return {
        provider,
        id: family.id,
        name: family.name,
        ...(family.description ? { description: family.description } : {}),
        inputModalities: this.#image ? ['text', 'image'] : ['text'],
        systemPromptUpdate: 'in-history' as const,
        context: { contextWindow },
        ...(efforts.length > 0
          ? {
              reasoning: {
                efforts,
                ...(family.defaultEffort
                  ? { defaultEffort: ReasoningEffortId(family.defaultEffort) }
                  : {}),
              },
            }
          : {}),
      };
    }

    // Raw model ID passed directly (e.g. `gemini-4-carbon-medium` in subagent config)
    const raw = this.#snapshot?.rawModels.find((m) => m.modelId === model);
    const rawWindow = this.#contextWindows.get(model) ?? defaultContextWindowForModel(model, 0);
    const contextWindow = clampEffectiveContextWindow(rawWindow, maxWin);
    return {
      provider,
      id: model,
      name: raw?.name ?? model,
      ...(raw?.description ? { description: raw.description } : {}),
      inputModalities: this.#image ? ['text', 'image'] : ['text'],
      systemPromptUpdate: 'in-history' as const,
      context: { contextWindow },
    };
  }

  #loadFromDisk(): void {
    if (!this.#cacheFilePath) return;
    try {
      if (!fs.existsSync(this.#cacheFilePath)) return;
      const parsed = JSON.parse(fs.readFileSync(this.#cacheFilePath, 'utf8')) as {
        updatedAt?: number;
        tier?: AcpSubscriptionTier;
        rawModels?: AcpAvailableModel[];
        image?: boolean;
      };
      if (!Array.isArray(parsed.rawModels) || parsed.rawModels.length === 0) return;
      this.#image = parsed.image === true;
      this.#snapshot = {
        updatedAt: parsed.updatedAt ?? Date.now(),
        tier: parsed.tier,
        rawModels: parsed.rawModels,
        entries: [...this.#listModels(
          parsed.rawModels,
          this.#contextWindows,
          this.#getMaxContextWindow(),
        )],
      };
    } catch {
      // Ignore corrupt cache files
    }
  }

  #saveToDisk(snapshot: CatalogSnapshot): void {
    if (!this.#cacheFilePath) return;
    try {
      const dir = path.dirname(this.#cacheFilePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${this.#cacheFilePath}.${process.pid}.tmp`;
      fs.writeFileSync(
        tmpPath,
        JSON.stringify(
          {
            updatedAt: snapshot.updatedAt,
            tier: snapshot.tier,
            rawModels: snapshot.rawModels,
            image: this.#image,
          },
          null,
          2,
        ),
        'utf8',
      );
      fs.renameSync(tmpPath, this.#cacheFilePath);
    } catch {
      // Cache persistence is advisory; ignore write errors
    }
  }
}
