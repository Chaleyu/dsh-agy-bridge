export declare const ZUI_SERVICES: readonly ["connection", "credentials"];
export interface ZuiQuotaConfig {
    endpoint?: string;
    apiKeyRef?: string;
    apiKey?: string;
    minIntervalSec?: number;
}
export interface ZuiMountContext {
    inject(services: string[], callback: (scope: unknown) => unknown): unknown;
}
/**
 * Declares the two services the quota route reads, exactly as the upstream
 * plugin does, and applies the vendored handler inside that scope so the
 * returned disposer is owned by the injected plugin.
 */
export declare function mountZui(ctx: ZuiMountContext, config: ZuiQuotaConfig): void;
