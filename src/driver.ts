import type { HarnessError, RequestMessage, ToolSchema } from '@deepseek-ai/dsh-llm';
import type { AcpAgentCapabilitiesSummary } from './acp-client.js';
import type { AcpAvailableModel, CatalogModelEntry } from './types.js';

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
  readonly id: string;
  readonly clientInfo: { name: string; version: string };
  readonly tempDirPrefix: string;

  discoverBinary(explicitPath?: string, env?: NodeJS.ProcessEnv): string;
  sanitizeEnv(baseEnv?: NodeJS.ProcessEnv, proxy?: string): NodeJS.ProcessEnv;
  classifyInBandError(chunkText: string): HarnessError | undefined;
  isInterruptedNotice(chunkText: string): boolean;
  checkStateDirectory(homeDir?: string): { stateDir: string; writable: boolean };
  probeVersion(binaryPath: string, timeoutMs?: number): Promise<string | undefined>;
  supportsSessionPerProcess(binaryPath: string): Promise<boolean>;

  acpArgv(extraArgs?: readonly string[]): readonly string[];
  sessionProcessArgs(enabled: boolean): readonly string[];

  listModels(
    rawModels: readonly AcpAvailableModel[],
    observedContextWindows?: ReadonlyMap<string, number>,
    maxContextWindow?: number,
  ): readonly CatalogModelEntry[];
  capabilities(caps: AcpAgentCapabilitiesSummary): AgentCapabilities;
}
