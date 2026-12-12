import type { AcpSessionState } from './acp-models.js';
import type { AcpPromptPart, AcpPromptResponse, AcpSubscriptionTier } from './types.js';

type Dict = Record<string, unknown>;
type Id = string | number;
type Failure = { code?: number; message: string };
export type Frame =
  | { method: string; params: Dict; id?: Id }
  | { id: Id; result: unknown; error?: never }
  | { id: Id; error: Failure; result?: never };

type SessionParams = { cwd: string; mcpServers: readonly unknown[] };
export interface RpcParams {
  initialize: { protocolVersion: number; clientInfo: { name: string; version: string }; clientCapabilities: Dict };
  'session/new': SessionParams;
  'session/load': SessionParams & { sessionId: string };
  'session/set_config_option': { sessionId: string; configId: string; value: string };
  'session/set_model': { sessionId: string; modelId: string };
  'session/close': { sessionId: string };
  'session/prompt': { sessionId: string; prompt: readonly AcpPromptPart[] };
}

export interface RpcMethodMap {
  initialize: { protocolVersion?: number; agentCapabilities?: Dict };
  'session/new': AcpSessionState & { sessionId: string; _meta?: { antigravity?: { tier?: AcpSubscriptionTier } } };
  'session/load': AcpSessionState | null;
  'session/set_config_option': AcpSessionState | null;
  'session/set_model': Dict | null;
  'session/close': Dict | null;
  'session/prompt': AcpPromptResponse;
}

export function record(value: unknown): value is Dict {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function objectOrEmpty(value: unknown): Dict {
  return record(value) ? value : {};
}

export function parseFrame(line: string): Frame {
  const value: unknown = JSON.parse(line);
  if (!record(value) || (value.jsonrpc !== undefined && value.jsonrpc !== '2.0')) throw new Error('Invalid JSON-RPC envelope');
  const { id, method, params, error, result } = value;
  if (id !== undefined && typeof id !== 'string' && !(typeof id === 'number' && Number.isSafeInteger(id))) throw new Error('Invalid RPC id');
  if ('method' in value) {
    if (typeof method !== 'string' || !method || 'result' in value || 'error' in value) throw new Error('Invalid RPC request');
    if (params != null && !record(params)) throw new Error('Invalid ACP parameters');
    return { id, method, params: params ?? {} };
  }
  if (id === undefined || ('result' in value) === ('error' in value)) throw new Error('Invalid RPC response');
  if ('result' in value) return { id, result };
  if (!record(error) || typeof error.message !== 'string' || (error.code !== undefined && typeof error.code !== 'number')) throw new Error('Invalid RPC error');
  return { id, error: { message: error.message, code: error.code } };
}

const optionalText = (value: unknown) => value == null || typeof value === 'string';
const choice = (item: unknown) => record(item) && typeof item.value === 'string' && typeof item.name === 'string' && optionalText(item.description);

function choiceOrGroup(item: unknown) {
  return record(item) && 'options' in item ? Array.isArray(item.options) && item.options.every(choice) : choice(item);
}

export function validOptions(options: unknown): options is NonNullable<AcpSessionState['configOptions']> {
  return Array.isArray(options) && options.every((o: unknown) =>
    record(o) && typeof o.id === 'string' && typeof o.type === 'string' && optionalText(o.category) &&
    (o.type !== 'select' || (optionalText(o.currentValue) && (o.options == null ||
      (Array.isArray(o.options) && o.options.every(choiceOrGroup))))));
}

function sessionState(value: Dict) {
  const { models, configOptions } = value;
  if (configOptions != null && !validOptions(configOptions)) return false;
  if (models == null) return true;
  return record(models) && optionalText(models.currentModelId) && (models.availableModels == null ||
    (Array.isArray(models.availableModels) && models.availableModels.every((m: unknown) =>
      record(m) && typeof m.modelId === 'string' && typeof m.name === 'string' && optionalText(m.description))));
}

export function validResult<K extends keyof RpcMethodMap>(method: K, value: unknown): value is RpcMethodMap[K] {
  if (method === 'session/set_model' || method === 'session/close') return value === null || record(value);
  if (value === null) return method === 'session/load' || method === 'session/set_config_option';
  if (!record(value)) return false;
  if (method === 'initialize') return (value.protocolVersion === undefined || typeof value.protocolVersion === 'number') &&
    (value.agentCapabilities == null || record(value.agentCapabilities));
  if (method === 'session/prompt') {
    const usage = value.usage;
    return optionalText(value.stopReason) && (usage == null || (record(usage) &&
      ['inputTokens', 'outputTokens', 'cachedReadTokens', 'cachedWriteTokens', 'thoughtTokens', 'totalTokens']
        .every(key => usage[key] == null || Number.isFinite(usage[key]))));
  }
  if (method === 'session/new') {
    if (typeof value.sessionId !== 'string' || !value.sessionId) return false;
    const tier = objectOrEmpty(objectOrEmpty(value._meta).antigravity).tier;
    if (tier != null && !(record(tier) && [tier.id, tier.name, tier.upgradeUri].every(optionalText))) return false;
  }
  return sessionState(value);
}

export function lineReader(consume: (line: string) => void, limit = 32 * 1024 * 1024) {
  let pending: Buffer | undefined;
  let length = 0;
  return (chunk: Buffer) => {
    let start = 0;
    while (start < chunk.length) {
      const newline = chunk.indexOf(10, start);
      const end = newline < 0 ? chunk.length : newline;
      const size = length + end - start;
      if (size > limit) throw new Error(`ACP frame exceeded ${limit} bytes limit`);
      if (newline < 0 || pending) {
        if (!pending || size > pending.length) {
          const next = Buffer.allocUnsafe(Math.min(limit, Math.max(size, (pending?.length ?? 2048) * 2)));
          pending?.copy(next, 0, 0, length);
          pending = next;
        }
        chunk.copy(pending, length, start, end);
        length = size;
      }
      if (newline < 0) return;
      const line = (pending ? pending.toString('utf8', 0, length) : chunk.toString('utf8', start, end)).trim();
      pending = undefined;
      length = 0;
      if (line) consume(line);
      start = end + 1;
    }
  };
}
