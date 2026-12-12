import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { delimiter, join, resolve } from 'node:path';
import test from 'node:test';

test('only ACP-capable commands participate in discovery', async t => {
  const { detectAcpCapableAgents } = await import('../dist/agents.js');
  await mkdir('.tmp', { recursive: true });
  const dir = await mkdtemp('.tmp/agents-');
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(join(dir, 'codex-acp'));
  await mkdir(join(dir, 'bin'));
  const binary = join(dir, 'bin', 'codex-acp');
  await writeFile(binary, '', { mode: 0o755 });
  const previous = process.env.PATH;
  t.after(() => {
    if (previous === undefined) delete process.env.PATH;
    else process.env.PATH = previous;
  });
  process.env.PATH = [dir, join(dir, 'bin')].join(delimiter);
  const agents = detectAcpCapableAgents();
  assert.equal(agents.find(agent => agent.id === 'codex')?.path, resolve(binary));
  assert.equal(new Set(agents.map(agent => agent.id)).size, agents.length);
  for (const agent of agents) {
    assert.ok(['agy', 'gemini', 'claude-code-acp', 'claude-agent-acp', 'codex-acp', 'opencode'].includes(agent.binary));
    assert.ok(agent.path.endsWith(agent.binary));
  }
});

test('the settings route lists only mounted providers and honors custom route IDs', async () => {
  const { mountAgents } = await import('../dist/agents.js');
  type Route = {
    kind: string;
    path: string;
    handler(req: object, res: { writeHead(code: number): void; end(body: string): void }): void;
  };
  const routes: Route[] = [];
  let dispose!: () => void;
  const ctx: Parameters<typeof mountAgents>[0] = {
    inject: (services, callback) => {
      assert.deepEqual(services, ['webServer']);
      dispose = callback({ webServer: { register(route: Route) {
        assert.equal(routes.length, 0);
        routes.push(route);
        return () => routes.pop();
      } } }) as () => void;
    },
  };
  const mounted = new Map([['agy', 'custom-route'], ['codex', 'codex-acp']]);
  mountAgents(ctx, mounted);
  assert.equal(routes.length, 1);
  assert.ok(routes[0]);
  assert.equal(routes[0].kind, 'exact');
  assert.equal(routes[0].path, '/api/dsh-acp-bridge/agents');
  let status = 0;
  let body = '';
  await routes[0].handler(
    { url: '/api/dsh-acp-bridge/agents?force=1' },
    { writeHead: (code) => { status = code; }, end: (value) => { body = value; } },
  );
  assert.equal(status, 200);
  const payload = JSON.parse(body);
  assert.equal(payload.ok, true);
  assert.deepEqual(payload.agents, [
    { id: 'agy', name: 'Antigravity', provider: 'custom-route' },
    { id: 'codex', name: 'Codex CLI', provider: 'codex-acp' },
  ]);
  mounted.clear();
  await routes[0].handler({}, { writeHead() {}, end: value => { body = value; } });
  assert.deepEqual(JSON.parse(body).agents, []);
  dispose();
  assert.equal(routes.length, 0);
  mountAgents(ctx, mounted);
  assert.equal(routes.length, 1);
  dispose();
});

test('a deployment without webServer simply never serves the route', async () => {
  const { mountAgents } = await import('../dist/agents.js');
  const ctx: Parameters<typeof mountAgents>[0] = { inject: (_services, callback) => callback({ webServer: undefined }) };
  assert.doesNotThrow(() => mountAgents(ctx, new Map()));
});
