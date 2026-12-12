import { apply as applyQuotaRoute, inject, type QuotaContext, type ZuiQuotaConfig } from './ui/zui-host.js';

export const ZUI_SERVICES = inject;
export type { ZuiQuotaConfig };

export interface ZuiMountContext {
  inject(services: string[], callback: (scope: QuotaContext) => unknown): unknown;
}

export function mountZui(ctx: ZuiMountContext, config: ZuiQuotaConfig): void {
  const settings: ZuiQuotaConfig = {};
  if (config.endpoint) settings.endpoint = config.endpoint;
  if (config.apiKeyRef) settings.apiKeyRef = config.apiKeyRef;
  if (config.apiKey) settings.apiKey = config.apiKey;
  if (typeof config.minIntervalSec === 'number') settings.minIntervalSec = config.minIntervalSec;
  ctx.inject([...ZUI_SERVICES], (scope) => applyQuotaRoute(scope, settings));
}
