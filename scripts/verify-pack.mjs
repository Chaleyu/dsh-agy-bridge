#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import process from 'node:process';

const file = process.argv[2] || '/tmp/acp-bridge-pack.json';
const parsed = JSON.parse(await readFile(file, 'utf8'));
const pack = Array.isArray(parsed) ? parsed[0] : parsed;
if (!pack || !Array.isArray(pack.files)) {
  throw new Error('npm pack JSON has no files array');
}
const paths = new Set(pack.files.map((item) => item.path));
const required = [
  'package.json',
  'LICENSE',
  'THIRD-PARTY-NOTICES.md',
  'README.md',
  'cordis.patch.yml',
  'dist/index.js',
  'dist/index.d.ts',
  'dist/core.js',
  'dist/core.d.ts',
  'dist/acp-transport.js',
  'dist/model-discovery.js',
  'dist/worker-pool.js',
  'dist/session-runtime.js',
  'dist/turn-queue.js',
  'dist/turn-usage.js',
  'dist/sessions/index.js',
  'dist/session-manager.js',
  'dist/ui/zui-host.js',
  'client.js',
];
const missing = required.filter((item) => !paths.has(item));
const forbidden = [...paths].filter((item) =>
  /(^|\/)node_modules\//.test(item) ||
  /(^|\/)\.DS_Store$/.test(item) ||
  /\.tsbuildinfo$/.test(item)
);
if (missing.length > 0 || forbidden.length > 0) {
  if (missing.length > 0) console.error('Missing required package files: ' + missing.join(', '));
  if (forbidden.length > 0) console.error('Forbidden package files: ' + forbidden.join(', '));
  process.exit(1);
}
console.log('package check OK: ' + pack.name + '@' + pack.version + ', ' + pack.entryCount + ' entries');
