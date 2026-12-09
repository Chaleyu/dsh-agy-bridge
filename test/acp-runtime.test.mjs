import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Context } from '@deepseek-ai/cordis';
import { LlmRuntime } from '@deepseek-ai/dsh-llm';
import { AgyAcpAdapter, Semaphore, resolveBridgeConfig } from '../dist/core.js';
import { createGenericAcpDriver } from '../dist/drivers/generic.js';
import { registerAcpProvider } from '../dist/providers.js';

const server = fileURLToPath(new URL('./helpers/acp-agent.mjs', import.meta.url));
async function setup(t, args = []) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-runtime-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const config = resolveBridgeConfig({
    cacheDir: dir, workingDirectory: dir, providerId: 'fixture', providerName: 'Fixture',
    poolSize: 1, startupTimeoutMs: 2000, requestTimeoutMs: 5000,
  });
  const driver = createGenericAcpDriver({
    id: 'fixture', displayName: 'Fixture', binaryPath: process.execPath,
    argv: [server, ...args], pluginVersion: 'test',
  });
  return {
    opts: { getConfig: () => config, driver, limiter: new Semaphore(1) },
    calls: async () => (await readFile(join(dir, 'fixture-rpc.jsonl'), 'utf8')).trim().split('\n').map(JSON.parse),
  };
}

const user = (text) => ({ role: 'user', content: [{ type: 'text', text }] });
const assistant = (text, replayState) => ({
  id: 'answer', role: 'assistant', content: [{ type: 'text', text }],
  source: { kind: 'model', provider: 'fixture', model: 'large', replayState },
});
async function turn(adapter, model, messages) {
  const stream = adapter.stream({ provider: 'fixture', model, messages, sessionId: 'chat' });
  const chunks = await Array.fromAsync(stream);
  assert.equal(chunks.filter((c) => c.type === 'text-delta').map((c) => c.text).join(''), 'fixture reply');
  assert.equal(chunks.at(-1).type, 'finish');
  return chunks.at(-1).replayState;
}

test('a late catalog updates the DSH menu once and subsequent reads leave the registry quiet', async (t) => {
  const { opts, calls } = await setup(t, ['--slow']);
  const ctx = new Context();
  const llm = ctx.plugin(LlmRuntime);
  t.after(() => llm.dispose());
  let topologyChanges = 0;
  ctx.on('llm/adapters-updated', () => { topologyChanges++; });
  const loaded = Promise.withResolvers();
  let publications = 0;
  ctx.on('llm/models-updated', (provider) => { publications++; loaded.resolve(provider); });
  const provider = ctx.plugin({ inject: ['llm'], apply(scope) { registerAcpProvider(scope, opts); } });
  t.after(() => provider.dispose());
  await new Promise((resolve) => setImmediate(resolve));
  const registered = topologyChanges;
  assert.ok(registered > 0);
  const results = await Promise.all([ctx.llm.listModels('fixture'), ctx.llm.listModels('fixture')]);
  assert.deepEqual(results, [[], []]);
  assert.equal(await loaded.promise, 'fixture');
  for (let i = 0; i < 5; i++) {
    assert.deepEqual((await ctx.llm.listModels('fixture')).map((m) => m.id), ['small', 'large']);
  }
  assert.equal(topologyChanges, registered);
  assert.equal(publications, 1);
  assert.equal((await calls()).filter((rpc) => rpc.method === 'session/new').length, 1);
});

test('a generic backend replays cold history in order, then continues the same warm session', async (t) => {
  const { opts, calls } = await setup(t);
  const adapter = new AgyAcpAdapter(opts);
  t.after(() => adapter.dispose());
  const history = [user('first question'), assistant('first answer'), user('next question')];
  const replay = await turn(adapter, 'large', history);
  await turn(adapter, 'large', [...history, assistant('fixture reply', replay), user('last question')]);
  const rpc = await calls();
  const prompts = rpc.filter((c) => c.method === 'session/prompt').map((c) => c.params);
  assert.equal(prompts[0].sessionId, prompts[1].sessionId);
  assert.match(prompts[0].prompt.map((p) => p.text).join('\n'), /first question[\s\S]*first answer[\s\S]*next question/);
  assert.equal(prompts[1].prompt.map((p) => p.text).join('\n'), 'last question');
  assert.deepEqual(rpc.filter((c) => c.method === 'session/set_config_option').map((c) => c.params.value), ['large']);
  assert.ok(rpc.filter((c) => c.method === 'session/new').every((c) => !c.params._meta && c.params.mcpServers.length === 0));
});

test('an ACP peer without model controls can stream on its default route', async (t) => {
  const { opts, calls } = await setup(t, ['--fixed']);
  const adapter = new AgyAcpAdapter(opts);
  t.after(() => adapter.dispose());
  assert.deepEqual((await adapter.listModels('fixture')).map((m) => m.id), ['default']);
  await turn(adapter, 'default', [user('test')]);
  assert.ok(!(await calls()).some((c) => c.method.startsWith('session/set_')));
});

test('a stale worker spawn recycles the master and retries once', async (t) => {
  const { opts, calls } = await setup(t, ['--stale-worker']);
  const adapter = new AgyAcpAdapter(opts);
  t.after(() => adapter.dispose());
  await turn(adapter, 'large', [user('hello')]);
  assert.equal((await calls()).filter((c) => c.method === 'initialize').length, 2);
});

test('a stale worker hit on the turn path swaps the master and keeps streaming', async (t) => {
  const { opts, calls } = await setup(t, ['--stale-worker=2']);
  const adapter = new AgyAcpAdapter(opts);
  t.after(() => adapter.dispose());
  await turn(adapter, 'large', [user('hello')]);
  const rpc = await calls();
  assert.equal(rpc.filter((c) => c.method === 'initialize').length, 2);
  assert.equal(rpc.filter((c) => c.method === 'session/new').length, 3);
});
