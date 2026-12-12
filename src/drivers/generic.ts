import { execFile } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { HarnessError } from '@deepseek-ai/dsh-llm';
import type { AcpCapableAgent } from '../agents.js';
import { buildCatalogEntries } from '../catalog.js';
import type { AgentDriver } from '../driver.js';

/**
 * A driver for any local ACP-speaking agent that is not agy.
 *
 * The only vendor-specific bits are the argv that starts the ACP stdio server
 * and the binary that owns its credentials; catalog grouping and capability
 * mapping are shared with every other driver.
 */
export interface GenericAcpSpec {
  /** Discovery id, also the provider id prefix (`<id>-acp`). */
  id: string;
  displayName: string;
  /** Absolute path resolved during discovery. */
  binaryPath: string;
  /** argv that puts the binary into ACP stdio mode. */
  argv: readonly string[];
  /** Directory that holds the agent's credentials, used by doctor. */
  stateDir?: string;
  pluginVersion: string;
}

export function createGenericAcpDriver(spec: GenericAcpSpec): AgentDriver {
  const stateDir = spec.stateDir ?? join(homedir(), '.' + spec.id);
  return {
    id: spec.id,
    clientInfo: { name: 'dsh-acp-bridge', version: spec.pluginVersion },
    tempDirPrefix: 'dsh-acp-bridge-' + spec.id + '-',

    discoverBinary: (explicitPath?: string): string => {
      if (explicitPath && explicitPath.trim().length > 0) return explicitPath.trim();
      try {
        accessSync(spec.binaryPath, constants.X_OK);
        return spec.binaryPath;
      } catch {
        throw new Error(spec.displayName + ' (' + spec.id + ') is not executable at ' + spec.binaryPath);
      }
    },
    sanitizeEnv: (baseEnv?: NodeJS.ProcessEnv, proxy?: string): NodeJS.ProcessEnv => {
      const env: NodeJS.ProcessEnv = { ...(baseEnv ?? process.env) };
      if (proxy && proxy.trim().length > 0) {
        env.HTTPS_PROXY = proxy;
        env.HTTP_PROXY = proxy;
      }
      return env;
    },
    // Third-party ACP servers report failures as ACP errors, not agy banners.
    classifyInBandError: (_chunkText: string): HarnessError | undefined => undefined,
    isInterruptedNotice: (): boolean => false,
    checkStateDirectory: (): { stateDir: string; writable: boolean } => {
      try {
        accessSync(stateDir, constants.W_OK);
        return { stateDir, writable: true };
      } catch {
        return { stateDir, writable: false };
      }
    },
    probeVersion: (binaryPath: string, timeoutMs = 4000): Promise<string | undefined> =>
      new Promise((resolve) => {
        execFile(binaryPath, ['--version'], { timeout: timeoutMs, killSignal: 'SIGKILL' }, (error, stdout, stderr) => {
          if (error && !stdout && !stderr) {
            resolve(undefined);
            return;
          }
          const line = String(stdout || stderr || '')
            .split(/\r?\n/)
            .map((part) => part.trim())
            .find((part) => part.length > 0);
          resolve(line);
        });
      }),
    supportsSessionPerProcess: async (): Promise<boolean> => false,
    acpArgv: (extraArgs = []) => [...spec.argv, ...extraArgs],
    sessionProcessArgs: (): readonly string[] => [],
    listModels: (rawModels, observedContextWindows, maxContextWindow) =>
      buildCatalogEntries(rawModels, observedContextWindows, maxContextWindow),
    capabilities: (caps) => ({
      protocolVersion: caps.protocolVersion,
      image: caps.image,
      loadSession: caps.loadSession,
      systemPromptAppend: caps.systemPromptAppend,
    }),
  };
}

export function driverForAgent(agent: AcpCapableAgent, pluginVersion: string): AgentDriver {
  return createGenericAcpDriver({
    id: agent.id, displayName: agent.name, binaryPath: agent.path, argv: agent.acpArgv, pluginVersion,
  });
}
