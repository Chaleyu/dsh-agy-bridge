import assert from 'node:assert/strict';
import test from 'node:test';

const STATUSES = new Set(['ready', 'adapter', 'missing']);

test('detectAgents reports a well-formed inventory', async () => {
  const { detectAgents } = await import('../dist/agents.js');
  const agents = await detectAgents(true);
  assert.ok(Array.isArray(agents) && agents.length > 0);
  const ids = new Set();
  for (const agent of agents) {
    assert.equal(typeof agent.id, 'string');
    assert.equal(typeof agent.name, 'string');
    assert.ok(STATUSES.has(agent.status), 'status is one of ready/adapter/missing');
    assert.ok(ids.size === 0 || !ids.has(agent.id), 'ids are unique');
    ids.add(agent.id);
    if (agent.status === 'missing') {
      assert.equal(agent.path, null);
      assert.equal(agent.binary, null);
    } else {
      assert.equal(typeof agent.path, 'string');
      assert.equal(typeof agent.binary, 'string');
    }
  }
  const agy = agents.find((agent) => agent.id === 'agy');
  assert.ok(agy, 'the bundled AGY backend is always listed');
  assert.notEqual(agy.status, 'adapter', 'agy speaks ACP natively');
});

test('the discovery route is optional and returns a json envelope', async () => {
  const { mountAgents } = await import('../dist/agents.js');
  const routes = [];
  const ctx = {
    inject: (services, callback) => {
      assert.deepEqual(services, ['webServer']);
      callback({ webServer: { register: (route) => { routes.push(route); return () => {}; } } });
    },
  };
  mountAgents(ctx);
  assert.equal(routes.length, 1);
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
  assert.ok(Array.isArray(payload.agents));
});

test('a deployment without webServer simply never serves the route', async () => {
  const { mountAgents } = await import('../dist/agents.js');
  const ctx = { inject: (_services, callback) => callback({ webServer: undefined }) };
  assert.doesNotThrow(() => mountAgents(ctx));
});
