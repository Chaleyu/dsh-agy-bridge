import { AcpWorkerClient } from './acp-client.js';
import { agyDriver } from './drivers/agy.js';
function isStaleWorkerSpawnError(err) {
    const message = err instanceof Error ? err.message : String(err);
    return (/starting worker/i.test(message) &&
        /fork\/exec/i.test(message) &&
        /no such file or directory|ENOENT/i.test(message));
}
/** Owns one ACP transport, including its initialization and crash replacement. */
export class SharedTransport {
    onConfigModels;
    #driver;
    #client;
    #opening;
    #closed = false;
    constructor(driver = agyDriver, onConfigModels) {
        this.onConfigModels = onConfigModels;
        this.#driver = driver;
    }
    async get(cfg) {
        if (this.#closed)
            throw new Error('ACP transport disposed');
        if (this.#opening)
            return this.#opening;
        if (this.#client?.alive)
            return this.#client;
        this.#opening = this.#open(cfg).finally(() => { this.#opening = undefined; });
        return this.#opening;
    }
    async #open(cfg) {
        await this.#client?.dispose();
        const agyPath = this.#driver.discoverBinary(cfg.agyPath);
        const perSession = await this.#driver.supportsSessionPerProcess(agyPath);
        if (this.#closed)
            throw new Error('ACP transport disposed');
        const client = new AcpWorkerClient({
            agyPath,
            driver: this.#driver,
            onConfigModels: (models) => {
                if (!this.#closed && client === this.#client) {
                    this.onConfigModels?.(models, client.capabilities?.image === true);
                }
            },
            cwd: cfg.workingDirectory,
            startupTimeoutMs: cfg.startupTimeoutMs,
            extraArgs: this.#driver.sessionProcessArgs(perSession),
            ...(cfg.proxy ? { proxy: cfg.proxy } : {}),
        });
        this.#client = client;
        try {
            await client.start();
            return client;
        }
        catch (error) {
            await client.dispose();
            throw error;
        }
    }
    async createSession(client, cfg, opts) {
        try {
            return { client, created: await client.createSession(opts) };
        }
        catch (err) {
            if (!isStaleWorkerSpawnError(err))
                throw err;
            await this.#recycle(client);
            const fresh = await this.get(cfg);
            return { client: fresh, created: await fresh.createSession(opts) };
        }
    }
    async #recycle(stale) {
        if (this.#closed)
            return;
        if (this.#client === stale)
            this.#client = undefined;
        await stale.dispose();
        await this.#opening?.catch(() => { });
    }
    async dispose() {
        this.#closed = true;
        await this.#client?.dispose();
        await this.#opening?.catch(() => { });
    }
}
//# sourceMappingURL=acp-transport.js.map