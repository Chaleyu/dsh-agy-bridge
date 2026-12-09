// Stdio-only ACP peer for exercising the adapter without network or credentials.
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
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
const options = [{
  id: 'model-picker', category: 'model', type: 'select', currentValue: 'small',
  options: [{ group: 'local', name: 'Local', options: [
    { value: 'small', name: 'Small' }, { value: 'large', name: 'Large' },
  ] }],
}];
const state = fixed ? {} : agy
  ? { models: { currentModelId: 'small', availableModels: [{ modelId: 'small', name: 'Small' }] } }
  : { configOptions: options };

for await (const line of createInterface({ input: process.stdin })) {
  const { id, method, params } = JSON.parse(line);
  appendFileSync('fixture-rpc.jsonl', JSON.stringify({ method, params }) + '\n');
  if (id === undefined) continue;
  let result;
  switch (method) {
    case 'initialize':
      result = { protocolVersion: 1, agentCapabilities: { loadSession: !fixed } };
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
      result = { sessionId: 'fixture-' + ++nextId, ...state };
      break;
    case 'session/load':
      result = state;
      break;
    case 'session/set_config_option':
      if (fixed || params.configId !== 'model-picker') throw new Error('unexpected model control');
      result = state;
      break;
    case 'session/prompt':
      send({ method: 'session/update', params: {
        sessionId: params.sessionId,
        update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: 'fixture reply' } },
      } });
      result = { stopReason: 'end_turn' };
      break;
    case 'session/close':
      result = {};
      break;
    default:
      send({ id, error: { code: -32601, message: 'unsupported: ' + method } });
      continue;
  }
  send({ id, result });
}
