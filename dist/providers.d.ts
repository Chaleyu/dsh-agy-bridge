import type { Context } from '@deepseek-ai/cordis';
import { AgyAcpAdapter } from './adapter.js';
import type { Semaphore } from './concurrency.js';
import type { AgentDriver } from './driver.js';
import type { ImageBytesLoader } from './session-sync.js';
import type { ResolvedBridgeConfig } from './types.js';
/** Own one route, its settings directory entry, and the ACP process behind it. */
export declare function registerAcpProvider(ctx: Context, opts: {
    driver: AgentDriver;
    getConfig: () => ResolvedBridgeConfig;
    limiter: Semaphore;
    loadImage?: ImageBytesLoader;
    cacheFile?: string;
}): AgyAcpAdapter;
