import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SESSION_MANAGER_SERVICES, mountSessionManager } from '../dist/session-manager.js';

function fakeContext() {
  const calls = { inject: [], warnings: [] };
  const ctx = {
    inject(services, callback) {
      calls.inject.push({ services, callback });
      return undefined;
    },
    logger: { warn: (message) => calls.warnings.push(message) },
  };
  return { ctx, calls };
}

test('session manager services match the upstream inject list', () => {
  assert.deepEqual([...SESSION_MANAGER_SERVICES], [
    'webServer',
    'workspaceRegistry',
    'sessionPersistence',
    'sessionQuery',
    'storageDomain',
  ]);
});

test('mounts the loaded module inside the injected scope', async () => {
  const { ctx, calls } = fakeContext();
  let appliedWith;
  mountSessionManager(ctx, async () => ({ apply: (scope) => { appliedWith = scope; } }));
  assert.equal(calls.inject.length, 1);
  assert.deepEqual(calls.inject[0].services, [...SESSION_MANAGER_SERVICES]);
  const scope = { marker: 'scope' };
  calls.inject[0].callback(scope);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(appliedWith, scope);
  assert.deepEqual(calls.warnings, []);
});

test('a throwing apply is logged and never escapes', async () => {
  const { ctx, calls } = fakeContext();
  mountSessionManager(ctx, async () => ({ apply: () => { throw new Error('boom'); } }));
  calls.inject[0].callback({});
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.warnings.length, 1);
  assert.match(calls.warnings[0], /failed to mount the bundled session manager: Error: boom/);
});

test('a failed module load is logged and never escapes', async () => {
  const { ctx, calls } = fakeContext();
  mountSessionManager(ctx, async () => { throw new Error('missing'); });
  calls.inject[0].callback({});
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls.warnings.length, 1);
  assert.match(calls.warnings[0], /failed to load the bundled session manager: Error: missing/);
});