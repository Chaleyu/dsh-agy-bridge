import type { Context } from '@deepseek-ai/cordis';
import { AgySearchProvider } from './search-provider.js';
/**
 * Register the `agy_web_search` deep-search tool. It always uses
 * `AgySearchProvider` → `AgyAcpAdapter.runText` → `AgyWorkerPool`, so every
 * query is subject to the global `poolSize` semaphore.
 */
export declare function registerAgySearchTool(ctx: Context, provider: AgySearchProvider): (() => void) | undefined;
