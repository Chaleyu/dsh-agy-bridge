import type { AgyModelCatalog } from './catalog.js';
import type { AcpAvailableModel, AcpSubscriptionTier } from './types.js';

const REFRESH_MS = 300_000;
const RETRY_MS = 15_000;

export interface CatalogEvents {
  onCatalogError?: (error: string | undefined) => void;
  onCatalogLoaded?: () => void;
  onTierUpdated?: (tierName: string | undefined) => void;
}

export class ModelDiscovery {
  #pending?: Promise<void>;
  #timer?: NodeJS.Timeout;
  #nextProbe = 0;
  #retryMs = RETRY_MS;
  #failure?: Error;
  #disposed = false;
  #revision = 0;

  constructor(
    private readonly catalog: AgyModelCatalog,
    private readonly agent: string,
    private readonly events: CatalogEvents,
    private readonly probe: (publish: ModelDiscovery['publish']) => Promise<void>,
  ) {}

  readonly publish = (models: AcpAvailableModel[], tier: AcpSubscriptionTier | undefined, image: boolean): void => {
    if (this.#disposed) return;
    const previous = this.catalog.snapshot;
    const next = this.catalog.update(models, tier, image);
    this.#revision++;
    if (next.entries.length) {
      this.#retryMs = RETRY_MS;
      this.#schedule(REFRESH_MS);
      if (this.#failure) {
        this.#failure = undefined;
        this.events.onCatalogError?.(undefined);
      }
    } else {
      this.#failed(new Error(this.agent + ' returned no models'));
    }
    if (previous?.tier?.name !== next.tier?.name) this.events.onTierUpdated?.(next.tier?.name);
    if (previous !== next && (next.entries.length || previous?.entries.length)) this.events.onCatalogLoaded?.();
  };

  #failed(error: unknown): void {
    this.#failure = error instanceof Error ? error : new Error(String(error));
    this.#schedule(this.#retryMs);
    this.#retryMs = Math.min(this.#retryMs * 2, REFRESH_MS);
    this.events.onCatalogError?.(this.#failure.message);
  }

  #schedule(delay: number): void {
    clearTimeout(this.#timer);
    this.#nextProbe = Date.now() + delay;
    this.#timer = setTimeout(() => {
      this.#nextProbe = 0;
      void this.refresh();
    }, delay);
    this.#timer.unref?.();
  }

  async refresh(): Promise<void> {
    if (this.#disposed || Date.now() < this.#nextProbe) return;
    if (this.#pending) return this.#pending;
    const revision = this.#revision;
    this.#pending = this.probe((models, tier, image) => {
      if (this.#revision === revision) this.publish(models, tier, image);
    }).catch((error: unknown) => {
      if (!this.#disposed && this.#revision === revision) this.#failed(error);
    }).finally(() => { this.#pending = undefined; });
    return this.#pending;
  }

  async ensure(): Promise<void> {
    await this.refresh();
    if (this.#disposed) throw new Error('ACP discovery disposed');
    if (this.#failure && !this.catalog.hasLiveModels) throw this.#failure;
  }

  dispose(): void {
    this.#disposed = true;
    clearTimeout(this.#timer);
  }
}
