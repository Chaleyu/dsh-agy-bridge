import assert from 'node:assert/strict';
import test from 'node:test';

import { mountClientBundle } from './helpers/client-harness.mjs';

const root = new URL('..', import.meta.url);

test('vendored zui host half keeps its identity', async () => {
  const host = await import('../dist/ui/zui-host.js');
  assert.deepEqual([...host.inject], ['connection', 'credentials']);
  assert.equal(typeof host.apply, 'function');
  assert.equal(typeof host.Config, 'object');
});

test('quota keeps all windows and distinguishes unknown, exhausted, stale and empty results', async () => {
  const { window } = await mountClientBundle(new URL('client.js', root), { inspectZui: true });
  const { parseQuota, QuotaPanel } = window.inspectZui;
  const limits = [null, '', 0, 99.9, '100'].map(percentage => ({ type: 'TOKENS_LIMIT', unit: 6, percentage }));
  limits.push({ type: 'EXTRA', percentage: 30 });
  const snap = parseQuota({ ok: true, quota: { limits } });
  assert.deepEqual(snap.windows.map(w => w.usedPct), [null, null, 0, 99.9, 100, 30]);
  const render = (snap, error) => JSON.stringify(QuotaPanel({ quota: { snap, error }, lang: 'en', t: key => key }));
  assert.match(render(snap, 'offline'), /quota.staleSince/);
  assert.match(render(snap), /quota.exhausted/);
  assert.match(render(parseQuota({ ok: true, quota: null })), /quota.empty/);
  assert.match(render(null, 'offline'), /quota.failed/);
  assert.equal(parseQuota({ ok: false, configured: false }).kind, 'unconfigured');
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

test('client.js registers the package id, not the bundled upstream ids', async () => {
  const bundle = await mountClientBundle(new URL('client.js', root));
  assert.deepEqual(bundle.registrations.map((entry) => entry.id), ['dsh-acp-bridge']);
  assert.deepEqual([...bundle.module.inject], ['slots']);
  assert.equal(typeof bundle.module.apply, 'function');
  // configForms is bound lazily inside apply; no part may fork on it, or the
  // boot-time churn of that service disposes the whole settings section.
  assert.ok(!bundle.injectCalls.some((services) => services.includes('slots') && services.includes('configForms')));
  assert.ok(bundle.injectCalls.some((services) => services.length === 1 && services[0] === 'configForms'));
});

test('missing configForms still mounts the settings section', async () => {
  const bundle = await mountClientBundle(new URL('client.js', root), { missingServices: ['configForms'] });
  assert.deepEqual(bundle.failures, []);
  assert.ok(bundle.registered.some((entry) => entry.name === 'conversation.input.model'));
  assert.ok(bundle.registered.some((entry) => entry.name === 'settings.section'));
  assert.ok(bundle.registered.some((entry) => entry.name === 'settings.section.icon'));
  assert.ok(bundle.window.__DSH_ACP_BRIDGE_UI__.some((panel) => panel.id === 'session-manager'));
});

test('the outer factory mounts every bundled half behind one settings section', async () => {
  const bundle = await mountClientBundle(new URL('client.js', root));
  const names = bundle.registered.map((entry) => entry.name);
  const ids = bundle.registered.map((entry) => entry.id);
  const keys = bundle.registered.map((entry) => entry.key);
  // Only the merged surface claims a settings row; sessions and islands hand
  // their panels over through the registry instead.
  assert.equal(names.filter((name) => name === 'settings.section').length, 1, 'one merged settings section');
  assert.equal(ids.filter((id) => id === 'acp-bridge').length, 2, 'section and its icon');
  assert.equal(names.filter((name) => name === 'settings.section.icon').length, 1, 'one settings icon');
  assert.ok(!ids.includes('session-manager'), 'sessions no longer claims a settings row');
  assert.ok(!ids.includes('islands-ui'), 'islands no longer claims a settings row');
  // zui: todo dock takeover, subagent cards, model and permission seats
  assert.ok(ids.includes('todo'), 'zui todo capsule takes over the dock');
  assert.equal(keys.filter((key) => key !== null).length, 3, 'subagent, subagent_fork and turn-trigger keys');
  assert.ok(names.includes('conversation.input.model'), 'model seat is registered');
  assert.ok(names.includes('conversation.input.permission'), 'permission seat is registered');
  assert.deepEqual(bundle.failures, []);
  // The bridge tab binds to the loader entry id the bundle patch inserts, not
  // to the historical `agy-bridge` settings namespace.
  assert.deepEqual(bundle.configNamespaces, ['acp-bridge']);
  // The model menu projects foreign option rows instead of drawing its own team
  // row, so no remote-backed fallback global is installed any more.
  assert.equal(bundle.window.__DSH_ACP_BRIDGE_TEAM_TOGGLE__, undefined);
  assert.deepEqual(bundle.teamCalls, []);
  // The GLM quota card left the composer ring and mounts through shell.overlay.
  const overlay = bundle.registered.filter((entry) => entry.name === 'shell.overlay');
  assert.deepEqual(overlay.map((entry) => entry.id), ['acp-bridge-sidebar-quota']);
  const panels = bundle.window.__DSH_ACP_BRIDGE_UI__;
  assert.deepEqual(panels.map((entry) => entry.id), ['session-manager', 'islands-ui']);
  for (const entry of panels) assert.equal(typeof entry.Component, 'function');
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

test('the native picker preference leaves the host model picker alone', async () => {
  const bundle = await mountClientBundle(new URL('client.js', root), {
    storage: { 'acp-bridge:model-picker': 'native' },
  });
  const live = bundle.registered.filter((entry) => entry.live);
  assert.ok(!live.some((entry) => entry.name === 'conversation.input.model'), 'seat yields to the host picker');
  assert.ok(live.some((entry) => entry.name === 'conversation.input.permission'), 'other seats stay mounted');
  assert.equal(bundle.window.__DSH_ACP_BRIDGE_SKIN__?.getEnabled?.(), true);
});

test('flipping the picker preference withdraws and re-registers the seat', async () => {
  const bundle = await mountClientBundle(new URL('client.js', root));
  const liveSeats = () => bundle.registered.filter((entry) => entry.name === 'conversation.input.model' && entry.live);
  assert.equal(liveSeats().length, 1);
  bundle.window.localStorage.setItem('acp-bridge:model-picker', 'native');
  bundle.window.dispatchEvent({ type: 'acp-bridge:model-picker' });
  assert.equal(liveSeats().length, 0);
  bundle.window.localStorage.setItem('acp-bridge:model-picker', 'panel');
  bundle.window.dispatchEvent({ type: 'acp-bridge:model-picker' });
  assert.equal(liveSeats().length, 1);
});

test('model search matches provider and model IDs or names without changing the catalog', async () => {
  const { window } = await mountClientBundle(new URL('client.js', root), { inspectZui: true });
  const { orderProviders, makeT } = window.inspectZui;
  const groups = [
    { id: 'a', name: 'Claude', models: [{ id: 'fast', name: 'Small' }, { id: 'slow', name: 'Large' }] },
    { id: 'codex-acp', name: 'Codex', models: [{ id: 'other', name: 'Small' }] },
  ];
  const search = query => orderProviders(groups, query, group => group.name);
  assert.deepEqual(search(' SMALL ').map(g => g.models.length), [1, 1]);
  assert.equal(search('fast')[0].models[0].name, 'Small');
  assert.equal(search('claude')[0].models.length, 2);
  assert.equal(search('codex-acp')[0].id, 'codex-acp');
  assert.deepEqual(search('absent'), []);
  assert.deepEqual(search(''), groups);
  assert.equal(makeT(null, 'fr')('model.search'), 'Search providers or models');
});

test('the host directory owns model changes for supported continuable children only', async () => {
  const selections = [];
  for (const supported of [true, false]) {
    const bundle = await mountClientBundle(new URL('client.js', root), {
      sessions: { subagentAddress: id => id === 'parent' ? undefined : { mode: id } },
      subagents: supported ? { selectModelByUser: assert.fail } : {},
      modelDirectories: { directoryFor: id => ({ store: {}, select: value => selections.push([id, value]) }) },
    });
    const seat = bundle.registered.find(entry => entry.name === 'conversation.input.model');
    for (const id of ['parent', 'continuable', 'one-shot', 'unknown']) {
      const props = seat.inject(id);
      assert.equal(props.available, id === 'parent' || (supported && id === 'continuable'));
      await props.select('model');
    }
  }
  assert.deepEqual(selections, [['parent', 'model'], ['continuable', 'model'], ['parent', 'model']]);
});
