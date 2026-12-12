import { AcpWorkerClient } from './acp-client.js';
import type { AgentDriver } from './driver.js';
import type { AcpAvailableModel, ResolvedBridgeConfig } from './types.js';
/** Owns one ACP transport, including its initialization and crash replacement. */
export declare class SharedTransport {
    #private;
    private readonly onConfigModels?;
    constructor(driver?: AgentDriver, onConfigModels?: ((models: AcpAvailableModel[], image: boolean) => void) | undefined);
    get(cfg: ResolvedBridgeConfig): Promise<AcpWorkerClient>;
    createSession(client: AcpWorkerClient, cfg: ResolvedBridgeConfig, opts: Parameters<AcpWorkerClient['createSession']>[0]): Promise<{
        client: AcpWorkerClient;
        created: Awaited<ReturnType<AcpWorkerClient['createSession']>>;
    }>;
    dispose(): Promise<void>;
}
