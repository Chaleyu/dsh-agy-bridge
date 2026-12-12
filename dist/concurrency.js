/** Stop one caller waiting without cancelling shared work for other sessions. */
export async function waitWithSignal(pending, signal) {
    if (!signal)
        return pending;
    signal.throwIfAborted();
    let onAbort;
    try {
        return await Promise.race([pending, new Promise((_, reject) => {
                onAbort = () => reject(signal.reason);
                signal.addEventListener('abort', onAbort, { once: true });
            })]);
    }
    finally {
        signal.removeEventListener('abort', onAbort);
    }
}
function abortReason(signal) {
    return signal.reason instanceof Error ? signal.reason : new Error('Request aborted while waiting for an ACP slot');
}
export class Semaphore {
    #limit;
    #inUse = 0;
    #queue = [];
    constructor(limit) {
        this.#limit = Semaphore.normalize(limit);
    }
    static normalize(limit) {
        if (!Number.isFinite(limit))
            return 1;
        return Math.max(1, Math.min(64, Math.round(limit)));
    }
    get limit() {
        return this.#limit;
    }
    get stats() {
        return { limit: this.#limit, inUse: this.#inUse, queued: this.#queue.length };
    }
    /** Change the limit; queued callers are admitted immediately when capacity grows. */
    setLimit(limit) {
        const next = Semaphore.normalize(limit);
        if (next === this.#limit)
            return;
        this.#limit = next;
        this.#drain();
    }
    /**
     * Wait for one slot. The returned release function is idempotent.
     * Rejects with the signal's reason when aborted while queued.
     */
    async acquire(signal) {
        if (signal?.aborted)
            throw abortReason(signal);
        if (this.#inUse < this.#limit) {
            this.#inUse += 1;
            return this.#makeRelease();
        }
        return new Promise((resolve, reject) => {
            const waiter = { resolve, reject, ...(signal ? { signal } : {}) };
            if (signal) {
                waiter.onAbort = () => {
                    const index = this.#queue.indexOf(waiter);
                    if (index >= 0)
                        this.#queue.splice(index, 1);
                    reject(abortReason(signal));
                };
                signal.addEventListener('abort', waiter.onAbort, { once: true });
            }
            this.#queue.push(waiter);
        });
    }
    async withSlot(signal, task) {
        const release = await this.acquire(signal);
        try {
            return await task();
        }
        finally {
            release();
        }
    }
    #makeRelease() {
        let released = false;
        return () => {
            if (released)
                return;
            released = true;
            this.#inUse = Math.max(0, this.#inUse - 1);
            this.#drain();
        };
    }
    #drain() {
        while (this.#inUse < this.#limit && this.#queue.length > 0) {
            const waiter = this.#queue.shift();
            if (waiter.onAbort && waiter.signal) {
                waiter.signal.removeEventListener('abort', waiter.onAbort);
            }
            if (waiter.signal?.aborted) {
                waiter.reject(abortReason(waiter.signal));
                continue;
            }
            this.#inUse += 1;
            waiter.resolve(this.#makeRelease());
        }
    }
}
//# sourceMappingURL=concurrency.js.map