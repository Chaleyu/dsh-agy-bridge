import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm';
import { type AcpAgentCapabilitiesSummary } from './acp-client.js';
import { SharedTransport } from './acp-transport.js';
import type { AgentDriver } from './driver.js';
import type { AgyModelCatalog } from './catalog.js';
import { type LoopbackMcpBridge } from './mcp-bridge.js';
import { type ImageBytesLoader } from './session-sync.js';
import type { AcpAvailableModel, AcpSubscriptionTier, AcpPromptPart, ResolvedBridgeConfig } from './types.js';
/** Session-local stream, bridge and replay state. */
export declare class SessionRuntime {
    #private;
    readonly id: string;
    constructor(opts: {
        id: string;
        transport?: SharedTransport;
        onIdle?: () => boolean | void;
        onModels?: (models: AcpAvailableModel[], tier: AcpSubscriptionTier | undefined, image: boolean) => void;
        getConfig: () => ResolvedBridgeConfig;
        mcpBridge: LoopbackMcpBridge;
        catalog: AgyModelCatalog;
        loadImage?: ImageBytesLoader;
        driver?: AgentDriver;
    });
    get busy(): boolean;
    get hasPendingToolTurn(): boolean;
    get lastUsedAt(): number;
    get boundKey(): string | undefined;
    setBoundKey(key: string | undefined): void;
    get activeAcpSessionId(): string | undefined;
    probeCatalog(): Promise<AcpAgentCapabilitiesSummary>;
    streamTurn(options: GenerateOptions<string>): AsyncGenerator<StreamChunk>;
    /**
     * Run one auxiliary text/vision turn (search, image understanding) on a
     * fresh ACP session over the same warm transport. The caller (AgyWorkerPool)
     * owns the global concurrency slot, so this never bypasses the queue.
     */
    runAuxTurn(opts: {
        parts: readonly AcpPromptPart[];
        model?: string;
        reasoningEffort?: string;
        signal?: AbortSignal;
        timeoutMs?: number;
        builtinTools?: readonly string[];
        allowedBuiltinTools?: readonly string[];
    }): Promise<string>;
    dispose(): Promise<void>;
}
