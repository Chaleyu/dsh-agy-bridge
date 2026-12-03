import assert from 'node:assert/strict';
import test from 'node:test';
import { Semaphore } from '../dist/concurrency.js';
import { resolveBridgeConfig, normalizeEffort, DEFAULT_POOL_SIZE } from '../dist/config.js';
import {
  buildImageAgentPrompt,
  normalizeAspectRatio,
  parseImageReply,
  sniffImage,
} from '../dist/tools/agy-image.js';
import { stripDelegationGuide, wrapDelegationGuide } from '../dist/guide-marker.js';

test('semaphore enforces the global limit and drains in order', async () => {
  const semaphore = new Semaphore(2);
  const events = [];
  const releaseA = await semaphore.acquire();
  const releaseB = await semaphore.acquire();
  assert.deepEqual(semaphore.stats, { limit: 2, inUse: 2, queued: 0 });
  const third = semaphore.acquire().then((release) => {
    events.push('third');
    return release;
  });
  await Promise.resolve();
  assert.equal(events.length, 0);
  releaseA();
  const releaseC = await third;
  assert.deepEqual(events, ['third']);
  assert.equal(semaphore.stats.inUse, 2);
  releaseB();
  releaseC();
  assert.equal(semaphore.stats.inUse, 0);
});

test('semaphore rejects a queued waiter on abort', async () => {
  const semaphore = new Semaphore(1);
  const release = await semaphore.acquire();
  const controller = new AbortController();
  const pending = semaphore.acquire(controller.signal);
  controller.abort(new Error('stop'));
  await assert.rejects(pending, /stop/);
  release();
  assert.equal(semaphore.stats.inUse, 0);
});

test('poolSize resolves to the documented default and stays bounded', () => {
  assert.equal(resolveBridgeConfig({}).poolSize, DEFAULT_POOL_SIZE);
  assert.equal(resolveBridgeConfig({ poolSize: 0 }).poolSize, 1);
  assert.equal(resolveBridgeConfig({ poolSize: 99 }).poolSize, 8);
  assert.equal(normalizeEffort('XHIGH'), 'xhigh');
  assert.equal(normalizeEffort('bogus'), 'medium');
});

test('search override and delegation guide default to on, proxy to direct', () => {
  const cfg = resolveBridgeConfig({});
  assert.equal(cfg.searchOverride, true);
  assert.equal(cfg.delegationGuide, true);
  assert.equal(cfg.readImageAgy, true);
  assert.equal(cfg.registerSubagentTools, true);
  assert.equal(cfg.agyImageTool, true);
  assert.equal(cfg.proxy, undefined);
});

test('image prompt carries verbatim arguments and machine-readable reply lines', () => {
  const prompt = buildImageAgentPrompt({ prompt: 'a red fox', name: 'fox', aspectRatio: '16:9' });
  assert.match(prompt, /"a red fox"/);
  assert.match(prompt, /IMAGE_PATH=/);
  assert.equal(normalizeAspectRatio('16x9'), '16:9');
  assert.equal(normalizeAspectRatio('7:5'), null);
  assert.deepEqual(parseImageReply('IMAGE_PATH=/tmp/a.png'), { path: '/tmp/a.png' });
});

test('delegation guide is wrapped and stripped without touching other prompt text', () => {
  const wrapped = `Persona line\n\n${wrapDelegationGuide('Tool use policy:\n- delegate')}\n\nTail line`;
  assert.equal(stripDelegationGuide(wrapped), 'Persona line\n\nTail line');
  assert.equal(stripDelegationGuide('no guide here'), 'no guide here');
});

test('image sniffing identifies PNG dimensions', () => {
  const png = Buffer.alloc(32);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
  png.writeUInt32BE(1920, 16);
  png.writeUInt32BE(1080, 20);
  const info = sniffImage(png);
  assert.equal(info?.mime, 'image/png');
  assert.equal(info?.width, 1920);
  assert.equal(info?.height, 1080);
});
