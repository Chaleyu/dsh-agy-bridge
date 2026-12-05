// Mounts the vendored GLM quota route (host half of dsh-zui) when the profile
// exposes the services it needs. The browser half lives in client.js.
import { apply as applyQuotaRoute } from './ui/zui-host.js';
export const ZUI_SERVICES = ['connection', 'credentials'];
/**
 * Declares the two services the quota route reads, exactly as the upstream
 * plugin does, and applies the vendored handler inside that scope so the
 * returned disposer is owned by the injected plugin.
 */
export function mountZui(ctx, config) {
    const settings = {};
    if (config.endpoint)
        settings.endpoint = config.endpoint;
    if (config.apiKeyRef)
        settings.apiKeyRef = config.apiKeyRef;
    if (config.apiKey)
        settings.apiKey = config.apiKey;
    if (typeof config.minIntervalSec === 'number')
        settings.minIntervalSec = config.minIntervalSec;
    ctx.inject([...ZUI_SERVICES], (scope) => applyQuotaRoute(scope, settings));
}
//# sourceMappingURL=zui.js.map