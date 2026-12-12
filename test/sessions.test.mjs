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
test('move and purge preserve other sessions, unknown files, busy logs and failed moves', async t => {
  const { mkdir, mkdtemp, rm, writeFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const { deriveSessionDir } = await import('../dist/sessions/handle-era-paths.js');
  const { moveSessionToCwd, purgeSessionArtifacts } = await import('../dist/sessions/handle-era-ops.js');
  await mkdir('.tmp', { recursive: true });
  const dir = await mkdtemp(join(process.cwd(), '.tmp', 'session-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = join(dir, 'sessions');
  const sid = 'session-abc';
  const header = { id: sid, cwd: '/source' };
  const canonical = '/target';
  const source = deriveSessionDir(root, header.cwd, sid);
  const target = deriveSessionDir(root, canonical, sid);
  const log = join(source, 'session.v4.jsonl');
  await mkdir(source, { recursive: true });
  await mkdir(target, { recursive: true });
  await writeFile(log, 'original');
  const sp = { root, open: async () => { throw new Error('already owned'); } };
  const move = () => moveSessionToCwd({ sp, sid, header, canonical });
  await assert.rejects(purgeSessionArtifacts(sp, 'other', header), /mismatch/);
  await assert.rejects(purgeSessionArtifacts(sp, sid, header), { status: 409 });
  await assert.rejects(move(), { status: 409 });
  sp.open = async () => ({ close() {} });
  for (const names of [['notes'], ['session-notes.jsonl'], ['session.v3.jsonl', 'notes.bak']]) {
    for (const name of names) await writeFile(join(target, name), 'keep');
    await assert.rejects(move(), { code: 'DSM_SESSION_DUP_LOG' });
    for (const name of names) {
      const extra = join(target, name);
      assert.equal(await readFile(extra, 'utf8'), 'keep');
      await rm(extra);
    }
  }
  sp.create = async () => { throw new Error('write failed'); };
  await assert.rejects(move(), /write failed/);
  assert.equal(await readFile(log, 'utf8'), 'original');
  await purgeSessionArtifacts(sp, sid, header);
  await assert.rejects(readFile(log), { code: 'ENOENT' });
});
