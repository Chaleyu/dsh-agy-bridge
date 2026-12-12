const REFRESH_MS = 300_000;
const RETRY_MS = 15_000;
export class ModelDiscovery {
    catalog;
    agent;
    events;
    probe;
    #pending;
    #timer;
    #nextProbe = 0;
    #retryMs = RETRY_MS;
    #failure;
    #disposed = false;
    #revision = 0;
    constructor(catalog, agent, events, probe) {
        this.catalog = catalog;
        this.agent = agent;
        this.events = events;
        this.probe = probe;
    }
    publish = (models, tier, image) => {
        if (this.#disposed)
            return;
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
        }
        else {
            this.#failed(new Error(this.agent + ' returned no models'));
        }
        if (previous?.tier?.name !== next.tier?.name)
            this.events.onTierUpdated?.(next.tier?.name);
        if (previous !== next && (next.entries.length || previous?.entries.length))
            this.events.onCatalogLoaded?.();
    };
    #failed(error) {
        this.#failure = error instanceof Error ? error : new Error(String(error));
        this.#schedule(this.#retryMs);
        this.#retryMs = Math.min(this.#retryMs * 2, REFRESH_MS);
        this.events.onCatalogError?.(this.#failure.message);
    }
    #schedule(delay) {
        clearTimeout(this.#timer);
        this.#nextProbe = Date.now() + delay;
        this.#timer = setTimeout(() => {
            this.#nextProbe = 0;
            void this.refresh();
        }, delay);
        this.#timer.unref?.();
    }
    async refresh() {
        if (this.#disposed || Date.now() < this.#nextProbe)
            return;
        if (this.#pending)
            return this.#pending;
        const revision = this.#revision;
        this.#pending = this.probe((models, tier, image) => {
            if (this.#revision === revision)
                this.publish(models, tier, image);
        }).catch((error) => {
            if (!this.#disposed && this.#revision === revision)
                this.#failed(error);
        }).finally(() => { this.#pending = undefined; });
        return this.#pending;
    }
    async ensure() {
        await this.refresh();
        if (this.#disposed)
            throw new Error('ACP discovery disposed');
        if (this.#failure && !this.catalog.hasLiveModels)
            throw this.#failure;
    }
    dispose() {
        this.#disposed = true;
        clearTimeout(this.#timer);
    }
}
//# sourceMappingURL=model-discovery.js.map