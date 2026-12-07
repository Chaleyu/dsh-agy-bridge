import { AgyAcpAdapter } from './adapter.js';
import { AgyModelCatalog } from './catalog.js';
/** Own one route, its settings directory entry, and the ACP process behind it. */
export function registerAcpProvider(ctx, opts) {
    const initial = opts.getConfig();
    const id = initial.providerId;
    const catalog = new AgyModelCatalog({
        cacheDir: initial.cacheDir,
        cacheFile: opts.cacheFile,
        getMaxContextWindow: () => opts.getConfig().maxContextWindow,
        listModels: opts.driver.listModels.bind(opts.driver),
    });
    let disposed = false;
    let lastError;
    let route;
    const entry = () => ({
        provider: id,
        displayName: adapter.providerInfo(id).name,
        settingsNs: 'acp-bridge',
        settingsPath: [],
        declared: false,
        nativeAuth: { env: [], oauth: true },
        ...(lastError ? { error: lastError } : {}),
    });
    const adapter = new AgyAcpAdapter({
        ...opts,
        catalog,
        catalogDeadlineMs: 250,
        onCatalogError: (error) => {
            // Directory.replace emits llm/adapters-updated even for identical entries.
            // A model-list read must not invalidate the very menu that requested it.
            if (disposed || error === lastError)
                return;
            lastError = error;
            directory.replace([entry()]);
        },
        onCatalogLoaded: () => {
            if (!disposed)
                ctx.emit('llm/models-updated', id);
        },
        onTierUpdated: () => {
            if (disposed || entry().displayName === lastDisplayName)
                return;
            lastDisplayName = entry().displayName;
            route?.replace([id]);
            directory.replace([entry()]);
        },
    });
    let lastDisplayName = entry().displayName;
    const directory = ctx.llm.registerConfigurableProviders([entry()]);
    try {
        route = ctx.llm.registerAdapter([id], adapter);
    }
    catch (error) {
        directory();
        throw error;
    }
    ctx.effect(() => () => {
        disposed = true;
        void adapter.dispose().catch((error) => ctx.logger.warn('ACP shutdown failed', id, error));
    });
    return adapter;
}
//# sourceMappingURL=providers.js.map