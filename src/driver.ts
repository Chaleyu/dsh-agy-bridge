import type { HarnessError, RequestMessage, ToolSchema } from '@deepseek-ai/dsh-llm';
import type { AcpAgentCapabilitiesSummary } from './acp-client.js';
import type { AcpAvailableModel, CatalogModelEntry } from './types.js';

/** Capability summary negotiated by an ACP `initialize` handshake. */
export interface AgentCapabilities {
  protocolVersion: number;
  image: boolean;
  loadSession: boolean;
  systemPromptAppend: boolean;
}

export interface HistoryInput {
  historyMessages: readonly RequestMessage[];
  explicitSystem?: string;
  tools?: readonly ToolSchema[];
  bridgeToolNames?: readonly string[] | boolean;
}

export interface HistoryStore {
  repair(sessionId: string): Promise<boolean>;
  prepare(sessionId: string, history: HistoryInput): (() => Promise<void>) | undefined;
}

export interface AgentDriver {
  readonly history?: HistoryStore;
  /** Stable driver id, e.g. `agy`. */
  readonly id: string;
  /** ACP `clientInfo` sent during `initialize`. */
  readonly clientInfo: { name: string; version: string };
  /** Prefix of the temporary cwd used when no working directory is configured. */
  readonly tempDirPrefix: string;

  discoverBinary(explicitPath?: string, env?: NodeJS.ProcessEnv): string;
  sanitizeEnv(baseEnv?: NodeJS.ProcessEnv, proxy?: string): NodeJS.ProcessEnv;
  classifyInBandError(chunkText: string): HarnessError | undefined;
  isInterruptedNotice(chunkText: string): boolean;
  checkStateDirectory(homeDir?: string): { stateDir: string; writable: boolean };
  probeVersion(binaryPath: string, timeoutMs?: number): Promise<string | undefined>;
  supportsSessionPerProcess(binaryPath: string): Promise<boolean>;

  /** Full argv for the persistent ACP stdio process. */
  acpArgv(extraArgs?: readonly string[]): readonly string[];
  /** Extra argv that opts into one worker process per ACP session. */
  sessionProcessArgs(enabled: boolean): readonly string[];

  /** Group raw ACP `availableModels` into DSH model families. */
  listModels(
    rawModels: readonly AcpAvailableModel[],
    observedContextWindows?: ReadonlyMap<string, number>,
    maxContextWindow?: number,
  ): readonly CatalogModelEntry[];
  /** Normalize an ACP capability handshake for doctor output and callers. */
  capabilities(caps: AcpAgentCapabilitiesSummary): AgentCapabilities;
}
