import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { resolveBridgeConfig } from '../dist/config.js';

const clientUrl = new URL('../client.js', import.meta.url);
const hostUrl = new URL('../dist/sessions/index.js', import.meta.url);

function permissiveRequire() {
  const target = () => undefined;
  return new Proxy(target, {
    get: (_t, key) => (key === '__esModule' ? true : target),
    apply: () => undefined,
  });
}

test('bundled session manager keeps its upstream identity on disk', async () => {
  const code = await readFile(hostUrl, 'utf8');
  assert.ok(code.includes("export const name = 'dsh-sessions-manager'"), 'name export missing');
  assert.ok(code.includes('export function apply(ctx)'), 'apply export missing');
  assert.ok(code.includes('export const inject = ['), 'inject export missing');
});

test('bundled session-manager host half imports cleanly', async () => {
  const module = await import(hostUrl.href);
  assert.equal(module.name, 'dsh-sessions-manager');
  assert.equal(typeof module.apply, 'function');
  assert.deepEqual([...module.inject].sort(), [
    'sessionPersistence',
    'sessionQuery',
    'storageDomain',
    'webServer',
    'workspaceRegistry',
  ]);
});

test('client.js embeds the session manager client inside the package module', async () => {
  const code = await readFile(clientUrl, 'utf8');
  const loaded = [];
  const window = {
    __ModuleLoader__: {
      load: (entry) => {
        loaded.push(entry.id);
        try {
          entry.factory(permissiveRequire);
        } catch {
          // React render helpers are not exercised in this stub; registration
          // happens before the factory body runs.
        }
      },
    },
  };
  new Function('window', code)(window);
  // The bundle registers one module for the package; the session manager half
  // rides inside it (see test/ui.test.mjs for the mount assertions).
  assert.deepEqual(loaded, ['dsh-acp-bridge']);
  assert.ok(code.includes('archived-sessions'), 'archived session routes are bundled');
  assert.ok(code.includes('session-manager'), 'settings section id is bundled');
});

test('sessionsEnabled defaults on and can be switched off', () => {
  assert.equal(resolveBridgeConfig({}).sessionsEnabled, true);
  assert.equal(resolveBridgeConfig({ sessionsEnabled: false }).sessionsEnabled, false);
});