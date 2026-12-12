import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';

const args = process.argv.slice(2);
const fixed = args.includes('--fixed');
const agy = args.includes('acp');
const staleWorkerFlag = args.find((a) => a === '--stale-worker' || a.startsWith('--stale-worker='));
const staleWorkerAt = staleWorkerFlag ? Number(staleWorkerFlag.split('=')[1] ?? 1) : 0;
if (args.includes('--version') || args.includes('--help')) {
  console.log('fixture 1.0');
  process.exit(0);
}
let nextId = 0;
type Bridge = { url: string; headers: { name: string; value: string }[] };
type Params = { sessionId: string; mcpServers: Bridge[]; modelId: string; configId: string; value: string };
const bridges = new Map<string, Bridge>();
const send = (message: object) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
const options = [{
  id: 'model-picker', category: 'model', type: 'select', currentValue: 'small',
  options: [{ group: 'local', name: 'Local', options: [
    { value: 'small', name: 'Small' }, { value: 'large', name: 'Large' },
  ] }],
}];
const mixed = args.includes('--mixed');
const dynamic = args.includes('--dynamic');
const changed = [{ ...options[0], id: 'replacement', currentValue: 'small', options: [
  { value: 'small', name: 'Small' }, { value: 'new', name: 'New' },
] }];
const state = mixed ? {
  models: { currentModelId: 'small', availableModels: [
    { modelId: 'small', name: 'Small' }, { modelId: 'legacy', name: 'Legacy' },
  ] },
  configOptions: options,
} : args.includes('--empty') ? { configOptions: [{ ...options[0], currentValue: undefined, options: [] }] }
  : fixed ? {} : agy
  ? { models: { currentModelId: 'small', availableModels: [{ modelId: 'small', name: 'Small' }] } }
  : { configOptions: options };

async function prompt(id: number, params: Params) {
  if (args.includes('--hold')) await delay(300);
  const bridge = bridges.get(params.sessionId);
  if (bridge) {
    const headers = Object.fromEntries(bridge.headers.map(h => [h.name, h.value]));
    for (let step = 0; step < 3; step++) {
      const result = await fetch(bridge.url, {
        method: 'POST', headers,
        body: JSON.stringify({ jsonrpc: '2.0', id: step, method: 'tools/call', params: { name: 'lookup' } }),
      });
      const response = await result.json();
      if (response.error?.code === -32800) return;
      if (response.result?.content[0].text !== 'ok') throw new Error('missing tool result');
    }
  }
  if (dynamic) {
    send({ method: 'session/update', params: {
      sessionId: params.sessionId,
      update: { sessionUpdate: 'config_option_update', configOptions: changed },
    } });
  }
  send({ method: 'session/update', params: {
    sessionId: params.sessionId,
    update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'fixture reply' } },
  } });
  send({ id, result: { stopReason: 'end_turn' } });
}

for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params }: { id?: number; method: string; params: Params } = JSON.parse(line);
  appendFileSync('fixture-rpc.jsonl', JSON.stringify({ method, params }) + '\n');
  if (id === undefined) continue;
  let result: object;
  switch (method) {
    case 'initialize':
      result = { protocolVersion: 1, agentCapabilities: {
        loadSession: !fixed, promptCapabilities: { image: args.includes('--image') },
      } };
      break;
    case 'session/new':
      if (staleWorkerAt > 0) {
        const seen = existsSync('stale-worker.count') ? Number(readFileSync('stale-worker.count', 'utf8')) : 0;
        writeFileSync('stale-worker.count', String(seen + 1));
        if (seen + 1 === staleWorkerAt) {
          send({ id, error: { code: -32603, message: 'Failed to start a Antigravity process for the session: starting worker: fork/exec /opt/homebrew/Caskroom/antigravity-cli/1.5.25,4542227695927296/antigravity: no such file or directory' } });
          continue;
        }
      }
      if (args.includes('--slow')) await delay(450);
      const fresh = args.includes('--rotate') && nextId > 0;
      const sessionId = 'fixture-' + ++nextId;
      result = { sessionId, ...state };
      if (params.mcpServers[0]) bridges.set(sessionId, params.mcpServers[0]);
      if (fresh) result = { ...result, configOptions: [{ ...changed[0], id: 'model-picker', currentValue: 'new',
        options: [{ value: 'new', name: 'New' }],
      }] };
      if (args.includes('--coalesced')) {
        const updates = [changed, [{ id: 'mode', type: 'select', category: 'mode', options: [] }]];
        const frames = [{ id, result }, ...updates.map(configOptions => ({
          method: 'session/update', params: {
            sessionId, update: { sessionUpdate: 'config_option_update', configOptions },
          },
        }))];
        process.stdout.write(frames.map(frame => JSON.stringify({ jsonrpc: '2.0', ...frame }) + '\n').join(''));
        continue;
      }
      break;
    case 'session/load':
      result = state;
      break;
    case 'session/set_model':
      if (!mixed || !state.models?.availableModels.some((model) => model.modelId === params.modelId)) {
        throw new Error('unexpected legacy model');
      }
      result = {};
      break;
    case 'session/set_config_option':
      const selector = dynamic && params.value === 'new' ? changed[0] : options[0];
      if (fixed || params.configId !== selector?.id) throw new Error('unexpected model control');
      result = { configOptions: [{ ...selector, currentValue: params.value }] };
      break;
    case 'session/prompt':
      if (args.includes('--crash-once') && !existsSync('crashed')) {
        writeFileSync('crashed', '1');
        process.exit(1);
      }
      void prompt(id, params);
      continue;
    case 'session/close':
      bridges.delete(params.sessionId);
      result = {};
      break;
    default:
      send({ id, error: { code: -32601, message: 'unsupported: ' + method } });
      continue;
  }
  send({ id, result });
  if (method === 'session/load' && dynamic) {
    setTimeout(() => send({ method: 'session/update', params: {
      sessionId: params.sessionId,
      update: { sessionUpdate: 'config_option_update', configOptions: changed },
    } }), 10);
  }
}
