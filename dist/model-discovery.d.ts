import type { AgyModelCatalog } from './catalog.js';
import type { AcpAvailableModel, AcpSubscriptionTier } from './types.js';
export interface CatalogEvents {
    onCatalogError?: (error: string | undefined) => void;
    onCatalogLoaded?: () => void;
    onTierUpdated?: (tierName: string | undefined) => void;
}
export declare class ModelDiscovery {
    #private;
    private readonly catalog;
    private readonly agent;
    private readonly events;
    private readonly probe;
    constructor(catalog: AgyModelCatalog, agent: string, events: CatalogEvents, probe: (publish: ModelDiscovery['publish']) => Promise<void>);
    readonly publish: (models: AcpAvailableModel[], tier: AcpSubscriptionTier | undefined, image: boolean) => void;
    refresh(): Promise<void>;
    ensure(): Promise<void>;
    dispose(): void;
}
