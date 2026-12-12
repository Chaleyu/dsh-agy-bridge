import { agyHistory } from './agy-history.js';
import { buildCatalogEntries } from '../catalog.js';
import {
  checkAgyStateDirectory,
  createSanitizedAgyEnv,
  probeAgyVersion,
  resolveAgyBinary,
  supportsProcessPerSession,
} from '../binary.js';
import {
  classifyInBandAgyApiError,
  isInBandStreamInterruptedNotice,
} from '../acp-client.js';
import type { AgentDriver } from '../driver.js';
import manifest from '../../package.json' with { type: 'json' };

/**
 * The official Antigravity CLI (`agy`) driver. Every method delegates to the
 * existing binary/ACP/catalog modules so the driver seam changes no behavior;
 * those modules stay the single implementation of the agy specifics.
 */
export const agyDriver: AgentDriver = {
  id: 'agy',
  history: agyHistory,
  clientInfo: { name: manifest.name, version: manifest.version },
  tempDirPrefix: 'dsh-acp-bridge-',

  discoverBinary: resolveAgyBinary,
  sanitizeEnv: createSanitizedAgyEnv,
  classifyInBandError: classifyInBandAgyApiError,
  isInterruptedNotice: isInBandStreamInterruptedNotice,
  checkStateDirectory: checkAgyStateDirectory,
  probeVersion: probeAgyVersion,
  supportsSessionPerProcess: supportsProcessPerSession,

  acpArgv: (extraArgs = []) => ['acp', '--stdio', ...extraArgs],
  sessionProcessArgs: (enabled) => (enabled ? ['--process-per-session'] : []),
  listModels: (rawModels, observedContextWindows, maxContextWindow) =>
    buildCatalogEntries(rawModels, observedContextWindows, maxContextWindow),
  capabilities: (caps) => ({
    protocolVersion: caps.protocolVersion,
    image: caps.image,
    loadSession: caps.loadSession,
    systemPromptAppend: caps.systemPromptAppend,
  }),
};
