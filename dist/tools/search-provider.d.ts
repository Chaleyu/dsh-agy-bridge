import type { WebSearchProvider, WebSearchRequest, WebSearchResult } from '@deepseek-ai/dsh-web';
import type { AgyAcpAdapter } from '../adapter.js';
/** Registered web-search provider id. */
export declare const AGY_SEARCH_PROVIDER_ID = "agy";
/**
 * AGY deep-search provider. Every search is one auxiliary ACP turn executed
 * through `AgyWorkerPool`, so it shares the global `poolSize` limit and the
 * official `agy acp --stdio` transport (no private Google API is ever called).
 */
export declare class AgySearchProvider implements WebSearchProvider {
    private readonly getAdapter;
    readonly id = "agy";
    readonly title = "Antigravity (AGY deep search)";
    constructor(getAdapter: () => AgyAcpAdapter);
    /** Cheap local check only: the official `agy` binary exists. */
    available(): boolean;
    search(request: WebSearchRequest, signal?: AbortSignal): Promise<WebSearchResult>;
}
