import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('..', import.meta.url);
const read = (name) => readFile(new URL(name, root), 'utf8');

async function loadClient(file) {
  const code = await readFile(file, 'utf8');
  const loaded = [];
  const permissionless = new Proxy(function () {}, {
    get: () => permissionless,
    apply: () => permissionless,
  });
  const window = {
    __ModuleLoader__: {
      load: (module) => {
        loaded.push(module.id);
      },
    },
  };
  const sandbox = { window, require: () => permissionless, console, document: undefined };
  const run = new Function('window', 'require', 'console', 'document', code);
  run(sandbox.window, sandbox.require, sandbox.console, sandbox.document);
  return loaded;
}

test('vendored zui host half keeps its identity', async () => {
  const source = await read('src/ui/zui-host.js');
  assert.ok(source.includes("const ROUTE_PATH = '/api/dsh-zui/quota';"), 'route path is pinned');
  assert.ok(source.includes("export const inject = ['connection', 'credentials'];"), 'services are pinned');
  const host = await import('../dist/ui/zui-host.js');
  assert.deepEqual([...host.inject], ['connection', 'credentials']);
  assert.equal(typeof host.apply, 'function');
  assert.equal(typeof host.Config, 'object');
});

test('quota route registers as a buffered GET behind the connection service', async () => {
  const { apply } = await import('../dist/ui/zui-host.js');
  const registered = [];
  const ctx = {
    get: (name) =>
      name === 'connection'
        ? { fetch: { register: (spec) => { registered.push(spec); return () => {}; } } }
        : { resolve: async () => ({ value: 'key' }) },
  };
  const disposer = apply(ctx, {});
  assert.equal(registered.length, 1);
  assert.equal(registered[0].path, '/api/dsh-zui/quota');
  assert.deepEqual(registered[0].methods, ['GET']);
  assert.equal(registered[0].requestBody, 'buffered');
  assert.equal(typeof registered[0].fetch, 'function');
  assert.equal(typeof disposer, 'function');
});

test('quota route stays dormant without the connection service', async () => {
  const { apply } = await import('../dist/ui/zui-host.js');
  const warnings = [];
  const original = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const disposer = apply({ get: () => undefined }, {});
    assert.equal(typeof disposer, 'function');
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /connection service is unavailable; GET \/api\/dsh-zui\/quota is not served/);
  } finally {
    console.warn = original;
  }
});

test('mountZui waits for the same two services as the upstream plugin', async () => {
  const { mountZui } = await import('../dist/zui.js');
  const calls = [];
  const scope = {
    get: (name) =>
      name === 'connection'
        ? { fetch: { register: (spec) => { calls.push(spec); return () => {}; } } }
        : { resolve: async () => ({ value: 'key' }) },
  };
  let services;
  mountZui(
    { inject: (deps, callback) => { services = deps; callback(scope); } },
    { endpoint: 'https://example.test', minIntervalSec: 45 },
  );
  assert.deepEqual(services, ['connection', 'credentials']);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/api/dsh-zui/quota');
});

test('one client.js file registers all three bundled halves in order', async () => {
  const loaded = await loadClient(new URL('client.js', root));
  assert.deepEqual(loaded, ['dsh-sessions-manager', 'dsh-zui', 'dsh-islands-ui']);
});

test('uiEnabled defaults on and the quota overrides stay optional', async () => {
  const { resolveBridgeConfig } = await import('../dist/config.js');
  const defaults = resolveBridgeConfig({});
  assert.equal(defaults.uiEnabled, true);
  assert.deepEqual(defaults.quota, {
    endpoint: undefined,
    apiKeyRef: undefined,
    apiKey: undefined,
    minIntervalSec: undefined,
  });
  assert.equal(resolveBridgeConfig({ uiEnabled: false }).uiEnabled, false);
  assert.equal(
    resolveBridgeConfig({ quotaEndpoint: ' https://example.test/ ' }).quota.endpoint,
    'https://example.test/',
  );
  assert.equal(resolveBridgeConfig({ quotaMinIntervalSec: 90 }).quota.minIntervalSec, 90);
  assert.equal(resolveBridgeConfig({ quotaMinIntervalSec: 0 }).quota.minIntervalSec, undefined);
});