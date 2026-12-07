import { join } from 'node:path';
import { appendFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { AgyAcpAdapter } from './adapter.js';
import { AgyModelCatalog } from './catalog.js';
import { Config, DEFAULT_PROVIDER_NAME, resolveBridgeConfig } from './config.js';
import { Semaphore } from './concurrency.js';
import { detectAcpCapableAgents, mountAgents } from './agents.js';
import { mountSessionManager } from './session-manager.js';
import { mountZui } from './zui.js';
import { agyDriver } from './drivers/agy.js';
import { createGenericAcpDriver } from './drivers/generic.js';
import { registerAgyImageTool } from './tools/agy-image.js';
import { installDelegationGuide, installSessionModelTracker } from './tools/delegation-guide.js';
import { captureAttachments, installImageRelay, registerReadImageTool, } from './tools/image-understanding.js';
import { applySearchTakeover, providerSelectionEditor } from './tools/provider-selection.js';
import { AgySearchProvider } from './tools/search-provider.js';
import { registerAgySearchTool } from './tools/search-tool.js';
import { registerAgySubagentTool } from './tools/subagent-tool.js';
export const name = 'dsh-acp-bridge';
export const inject = ['llm', 'tools', 'web', 'subagents', 'systemPrompt'];
export { Config, AgyAcpAdapter, resolveBridgeConfig };
/**
 * Unified, TOS-safe Antigravity plugin:
 * - main conversation via the official `agy acp --stdio` hot-session pool;
 * - deep search, subagents, image understanding and CLI image generation;
 * - one global `poolSize` semaphore for every local `agy` call;
 * - anti-nesting guard when the main model is already Antigravity.
 */
export function apply(ctx, config = {}) {
    const settings = () => resolveBridgeConfig(config);
    const initial = settings();
    // The bundle patch's loader entry id is the settings namespace the client
    // pages bind to; the provider directory links into that same page.
    const settingsNs = 'acp-bridge';
    let lastError;
    let lastTierName;
    let adapterHandle;
    let disposed = false;
    const limiter = new Semaphore(initial.poolSize);
    const attachments = captureAttachments(ctx);
    const makeDirectoryEntry = (error) => {
        const current = settings();
        const displayName = lastTierName && current.providerName === DEFAULT_PROVIDER_NAME
            ? `Antigravity (${lastTierName})`
            : current.providerName;
        return {
            provider: initial.providerId,
            displayName,
            settingsNs,
            settingsPath: [],
            declared: false,
            nativeAuth: {
                env: [],
                oauth: true,
            },
            ...(error ? { error } : {}),
        };
    };
    const directoryHandle = ctx.llm.registerConfigurableProviders([makeDirectoryEntry()]);
    const loadImage = async (ref, signal) => {
        const store = attachments();
        if (!store?.readImage)
            return undefined;
        const stored = await store.readImage(ref, signal);
        return {
            base64: Buffer.from(stored.data).toString('base64'),
            mimeType: stored.ref.mediaType,
        };
    };
    const adapter = new AgyAcpAdapter({
        getConfig: settings,
        driver: agyDriver,
        limiter,
        loadImage,
        onCatalogError: (error) => {
            if (disposed)
                return;
            if (error !== lastError) {
                lastError = error;
                directoryHandle.replace([makeDirectoryEntry(error)]);
            }
        },
        onTierUpdated: (tierName) => {
            if (disposed)
                return;
            lastTierName = tierName;
            adapterHandle?.replace([initial.providerId]);
            directoryHandle.replace([makeDirectoryEntry(lastError)]);
        },
    });
    lastTierName = adapter.catalog.tier?.name;
    adapterHandle = ctx.llm.registerAdapter([initial.providerId], adapter);
    if (lastTierName)
        directoryHandle.replace([makeDirectoryEntry()]);
    // -------------------------------------------------------------------------
    // Extra ACP backends. Every detected ACP-capable binary (`codex-acp`,
    // `opencode`, `claude-code-acp`, …) gets its own provider route on the same
    // adapter, driver seam and global semaphore, so backends coexist instead of
    // competing for one slot. A backend that cannot start surfaces as a provider
    // error, never as a boot failure.
    // -------------------------------------------------------------------------
    const extraAdapters = [];
    const extraHandles = [];
    const extraDirectories = [];
    const requestedBackends = (initial.additionalAcpAgents ?? [])
        .map((id) => id.trim())
        .filter((id) => id.length > 0);
    const disabledBackends = requestedBackends.some((id) => id.toLowerCase() === 'none');
    // An empty list means "mount every ACP backend this machine has". Listing ids
    // narrows the set; `none` mounts only agy. Every backend stays independently
    // guarded, so one broken agent can never take the others down.
    const autoMount = requestedBackends.length === 0;
    const wantedAgents = new Set(requestedBackends.map((id) => id.toLowerCase()));
    // One backend per explicitly requested id. Mounting is guarded: a backend
    // that cannot start must fail on its own provider route, never during boot
    // or inside the model directory.
    const registerExtraBackend = (detected) => {
        const providerId = detected.id + '-acp';
        const providerName = detected.name + ' (ACP)';
        const driver = createGenericAcpDriver({
            id: detected.id,
            displayName: detected.name,
            binaryPath: detected.path,
            argv: detected.acpArgv,
            pluginVersion: '0.2.8',
        });
        const extraConfig = () => ({
            ...settings(),
            providerId,
            providerName,
            agyPath: detected.path,
            defaultModel: undefined,
        });
        // A private slot per backend: a hung handshake on one provider must not
        // starve agy's pool, and vice versa.
        const backendLimiter = new Semaphore(1);
        // One cache file per backend keeps model lists from bleeding across agents.
        const catalog = new AgyModelCatalog({
            cacheDir: initial.cacheDir,
            cacheFile: 'dsh-acp-bridge-catalog-' + detected.id + '.json',
            getMaxContextWindow: () => settings().maxContextWindow,
            listModels: driver.listModels.bind(driver),
        });
        const entry = (error) => ({
            provider: providerId,
            displayName: providerName,
            settingsNs,
            settingsPath: [],
            declared: false,
            nativeAuth: { env: [], oauth: true },
            ...(error ? { error } : {}),
        });
        const directory = ctx.llm.registerConfigurableProviders([entry()]);
        const extra = new AgyAcpAdapter({
            getConfig: extraConfig,
            driver,
            limiter: backendLimiter,
            catalog,
            catalogDeadlineMs: 8000,
            loadImage,
            onCatalogError: (error) => {
                if (disposed)
                    return;
                directory.replace([entry(error)]);
            },
        });
        extraDirectories.push(directory);
        extraAdapters.push(extra);
        extraHandles.push(ctx.llm.registerAdapter([providerId], extra));
        // Warm the catalog off the boot path, but only when there is no persisted
        // snapshot: spawning an ACP child at boot for a list we already have on
        // disk burns CPU and slows startup for no benefit.
        if (!catalog.snapshot) {
            setTimeout(() => {
                void extra.listModels(providerId).catch(() => { });
            }, 3000).unref?.();
        }
    };
    const mountedBackends = [agyDriver.id + '-acp'];
    const detectedAgents = detectAcpCapableAgents();
    for (const detected of detectedAgents) {
        if (detected.id === agyDriver.id)
            continue;
        if (disabledBackends)
            continue;
        if (!autoMount && !wantedAgents.has(detected.id))
            continue;
        try {
            registerExtraBackend(detected);
            mountedBackends.push(detected.id + '-acp');
        }
        catch (error) {
            ctx.logger?.warn?.('dsh-acp-bridge: skipped ACP backend ' + detected.id + ': ' + String(error));
        }
    }
    ctx.logger?.info?.('dsh-acp-bridge: ACP provider routes: ' + mountedBackends.join(', '));
    try {
        // Mirror the catalog's fallback so the boot diagnostic lands even when the
        // profile config omits cacheDir (the common case).
        const bootDir = initial.cacheDir ?? join(homedir(), '.dsh', 'cache');
        mkdirSync(bootDir, { recursive: true });
        appendFileSync(join(bootDir, 'dsh-acp-bridge-boot.log'), new Date().toISOString() + ' mounted=' + mountedBackends.join(',') + ' detected=' +
            detectedAgents.map((a) => a.id + ':' + a.path).join(',') + '\n');
    }
    catch {
        /* diagnostics are advisory */
    }
    // -------------------------------------------------------------------------
    // Tool layer: every entry point funnels back into the shared pool.
    // -------------------------------------------------------------------------
    const tracker = installSessionModelTracker(ctx, initial.providerId);
    const disposers = [];
    // -------------------------------------------------------------------------
    // Bundled session manager: the archived-session host routes plus the
    // "会话管理" settings section. Its host half needs the web-profile session
    // services, so it mounts through ctx.inject and simply never activates in
    // profiles that do not provide them (TUI, headless). The flag is read once:
    // turning it off takes effect on the next profile start.
    // -------------------------------------------------------------------------
    if (initial.sessionsEnabled) {
        try {
            mountSessionManager(ctx, () => import(new URL('./sessions/index.js', import.meta.url).href));
        }
        catch (error) {
            ctx.logger?.warn?.('dsh-acp-bridge: session manager unavailable: ' + String(error));
        }
    }
    // -------------------------------------------------------------------------
    // ZCode UI host half: the GLM Coding Plan quota route the browser half polls
    // (GET /api/dsh-zui/quota). Same optional-mount pattern: profiles without the
    // connection and credentials services simply never activate it.
    // -------------------------------------------------------------------------
    if (initial.uiEnabled) {
        try {
            mountZui(ctx, initial.quota);
        }
        catch (error) {
            ctx.logger?.warn?.('dsh-acp-bridge: zui half unavailable: ' + String(error));
        }
    }
    // -------------------------------------------------------------------------
    // Local ACP agent discovery (GET /api/dsh-acp-bridge/agents). The merged
    // settings surface lists what this machine can actually run; the route is
    // optional in the same way the others are.
    // -------------------------------------------------------------------------
    try {
        mountAgents(ctx);
    }
    catch (error) {
        ctx.logger?.warn?.('dsh-acp-bridge: agents half unavailable: ' + String(error));
    }
    // Deep search: agy_web_search is always available; searchOverride additionally
    // registers AGY as the global web-search provider and raises tool-web's budget.
    const searchProvider = new AgySearchProvider(() => adapter);
    const disposeSearchTool = registerAgySearchTool(ctx, searchProvider);
    if (disposeSearchTool)
        disposers.push(disposeSearchTool);
    let disposeSearchProvider;
    const mountSearchProvider = (enabled) => {
        if (enabled) {
            if (disposeSearchProvider !== undefined)
                return;
            try {
                disposeSearchProvider = ctx.web.registerSearchProvider(searchProvider);
            }
            catch (error) {
                ctx.logger?.warn?.(`dsh-acp-bridge: failed to register the global search provider: ${String(error)}`);
                disposeSearchProvider = undefined;
            }
            return;
        }
        try {
            disposeSearchProvider?.();
        }
        catch { /* already disposed */ }
        disposeSearchProvider = undefined;
    };
    const selectSearchProvider = async (enabled) => {
        try {
            const changed = await applySearchTakeover(providerSelectionEditor(ctx), enabled);
            if (changed.length > 0) {
                ctx.logger?.info?.(`dsh-acp-bridge: ${enabled ? 'took over' : 'restored'} global web search (rows: ${changed.join(', ')})`);
            }
        }
        catch (error) {
            ctx.logger?.warn?.(`dsh-acp-bridge: failed to update the global search selection: ${String(error)}`);
        }
    };
    const syncSearch = async () => {
        const override = settings().searchOverride;
        // Order matters: register the provider before pointing config at it; when
        // disabling, restore config before unregistering the provider.
        if (!override)
            await selectSearchProvider(false);
        mountSearchProvider(override);
        if (override)
            await selectSearchProvider(true);
    };
    mountSearchProvider(initial.searchOverride);
    // Delegation guide (suppressed for Antigravity main sessions).
    let disposeGuide;
    const syncGuide = () => {
        const enabled = settings().delegationGuide;
        if (enabled && disposeGuide === undefined) {
            disposeGuide = installDelegationGuide(ctx, tracker, initial.providerId);
        }
        else if (!enabled && disposeGuide !== undefined) {
            try {
                disposeGuide();
            }
            catch { /* already disposed */ }
            disposeGuide = undefined;
        }
    };
    syncGuide();
    // Dedicated Antigravity subagent (anti-nesting enforced inside execute()).
    let disposeSubagent;
    const syncSubagent = () => {
        const enabled = settings().registerSubagentTools;
        if (enabled && disposeSubagent === undefined) {
            disposeSubagent = registerAgySubagentTool(ctx, {
                providerId: initial.providerId,
                toolName: 'subagent_agy_ui',
                defaultModel: () => adapter.defaultModelId(),
                isAgySession: (sessionId) => tracker.isAgySession(sessionId),
            });
        }
        else if (!enabled && disposeSubagent !== undefined) {
            try {
                disposeSubagent();
            }
            catch { /* already disposed */ }
            disposeSubagent = undefined;
        }
    };
    syncSubagent();
    // Text-model image understanding: relay pasted images + read_image_agy tool.
    let disposeReadImage;
    let disposeImageRelay;
    const syncImageUnderstanding = () => {
        const enabled = settings().readImageAgy;
        if (enabled) {
            if (disposeImageRelay === undefined) {
                disposeImageRelay = installImageRelay(ctx, () => adapter, attachments, initial.providerId);
            }
            if (disposeReadImage === undefined) {
                disposeReadImage = registerReadImageTool(ctx, {
                    adapter: () => adapter,
                    attachments,
                });
            }
            return;
        }
        try {
            disposeReadImage?.();
        }
        catch { /* already disposed */ }
        try {
            disposeImageRelay?.();
        }
        catch { /* already disposed */ }
        disposeReadImage = undefined;
        disposeImageRelay = undefined;
    };
    syncImageUnderstanding();
    // Official CLI image generation, counted against the same semaphore.
    let disposeAgyImage;
    const syncAgyImage = () => {
        const enabled = settings().agyImageTool;
        if (enabled && disposeAgyImage === undefined) {
            disposeAgyImage = registerAgyImageTool(ctx, {
                getConfig: settings,
                adapter: () => adapter,
                driver: agyDriver,
                limiter,
                log: (message) => ctx.logger?.info?.(message),
            });
        }
        else if (!enabled && disposeAgyImage !== undefined) {
            try {
                disposeAgyImage();
            }
            catch { /* already disposed */ }
            disposeAgyImage = undefined;
        }
    };
    syncAgyImage();
    // -------------------------------------------------------------------------
    // Live settings: the schema fields are volatile, so every sync reads new values.
    // -------------------------------------------------------------------------
    const onSettingsUpdated = (ns) => {
        if (ns !== settingsNs)
            return;
        void syncSearch();
        syncGuide();
        syncSubagent();
        syncImageUnderstanding();
        syncAgyImage();
    };
    const offSettings = ctx.on('settings/document-updated', onSettingsUpdated);
    // Defer the config takeover until after the initial loader pass: configEditor
    // edits trigger a hot reload and would otherwise deadlock the apply phase.
    const bootTimer = setTimeout(() => {
        if (disposed)
            return;
        void (async () => {
            const loader = ctx.get('loader');
            await loader?.await?.();
            if (!disposed)
                await selectSearchProvider(settings().searchOverride);
        })();
    }, 0);
    bootTimer.unref?.();
    ctx.effect(() => () => {
        disposed = true;
        clearTimeout(bootTimer);
        try {
            offSettings();
        }
        catch { /* context already unwound */ }
        for (const dispose of disposers) {
            try {
                dispose();
            }
            catch { /* already disposed */ }
        }
        try {
            disposeSearchProvider?.();
        }
        catch { /* already disposed */ }
        try {
            disposeGuide?.();
        }
        catch { /* already disposed */ }
        try {
            disposeSubagent?.();
        }
        catch { /* already disposed */ }
        try {
            disposeReadImage?.();
        }
        catch { /* already disposed */ }
        try {
            disposeImageRelay?.();
        }
        catch { /* already disposed */ }
        try {
            disposeAgyImage?.();
        }
        catch { /* already disposed */ }
        for (const handle of extraHandles) {
            try {
                handle();
            }
            catch { /* already disposed */ }
        }
        tracker.dispose();
        void adapter.dispose().catch(() => { });
        for (const extra of extraAdapters)
            void extra.dispose().catch(() => { });
    });
}
export default {
    name,
    inject,
    Config,
    apply,
};
//# sourceMappingURL=index.js.map