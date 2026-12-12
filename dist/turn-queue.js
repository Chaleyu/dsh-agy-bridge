export class AsyncEventQueue {
    #items = [];
    #waiters = [];
    #closed = false;
    push(item) {
        if (this.#closed)
            return;
        const waiter = this.#waiters.shift();
        if (waiter) {
            waiter({ value: item, done: false });
        }
        else {
            this.#items.push(item);
        }
    }
    close() {
        if (this.#closed)
            return;
        this.#closed = true;
        this.#items.length = 0;
        while (this.#waiters.length > 0) {
            const waiter = this.#waiters.shift();
            waiter({ value: undefined, done: true });
        }
    }
    async next() {
        if (this.#items.length > 0) {
            return { value: this.#items.shift(), done: false };
        }
        if (this.#closed) {
            return { value: undefined, done: true };
        }
        return new Promise((resolve) => {
            this.#waiters.push(resolve);
        });
    }
}
//# sourceMappingURL=turn-queue.js.map