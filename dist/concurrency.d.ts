/**
 * One global counting semaphore shared by every local `agy` call.
 *
 * The limit is `poolSize` (default 2). The main ACP conversation, deep search,
 * subagents, image understanding and CLI image generation all acquire a slot,
 * so a single machine never runs more than `poolSize` Antigravity calls at once.
 * The limit is re-read on every acquire, so settings changes apply live.
 */
export interface SemaphoreStats {
    limit: number;
    inUse: number;
    queued: number;
}
/** Stop one caller waiting without cancelling shared work for other sessions. */
export declare function waitWithSignal<T>(pending: Promise<T>, signal?: AbortSignal): Promise<T>;
export declare class Semaphore {
    #private;
    constructor(limit: number);
    static normalize(limit: number): number;
    get limit(): number;
    get stats(): SemaphoreStats;
    /** Change the limit; queued callers are admitted immediately when capacity grows. */
    setLimit(limit: number): void;
    /**
     * Wait for one slot. The returned release function is idempotent.
     * Rejects with the signal's reason when aborted while queued.
     */
    acquire(signal?: AbortSignal): Promise<() => void>;
    withSlot<T>(signal: AbortSignal | undefined, task: () => Promise<T>): Promise<T>;
}
