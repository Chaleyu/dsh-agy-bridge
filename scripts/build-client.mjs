#!/usr/bin/env node
// Builds the browser half of dsh-acp-bridge into a single client.js.
//
// DSH loads web clients through `window.__ModuleLoader__.load({ id, factory })`,
// and one file may call load() more than once. Each bundled feature therefore
// emits its own load() call in the same file, keeping its own id so slot ids,
// localStorage keys and route paths stay byte-compatible with the upstream
// plugins this bundle absorbs.
import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

function wrap(id, code) {
  return [
    `window.__ModuleLoader__.load({ id: '${id}', factory: (require) => { var module = { exports: {} }; var exports = module.exports;`,
    code,
    'return module.exports; } });',
  ].join('\n');
}

async function bundleSessionsClient() {
  const result = await build({
    entryPoints: [join(root, 'src', 'sessions', 'client', 'index.jsx')],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'browser',
    target: 'es2022',
    jsx: 'automatic',
    legalComments: 'none',
    external: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      'react-dom/client',
      '@deepseek-ai/dsh-client-ui-primitives',
    ],
  });
  const code = result.outputFiles[0].text;
  return wrap('dsh-sessions-manager', code);
}

// The zui client ships as upstream bytes: it is already a hand-written
// single-file load() call, so vendoring it verbatim keeps its behaviour and
// makes upstream diffs reviewable.
async function vendorZuiClient() {
  const text = await readFile(join(root, 'vendor', 'zui', 'client.js'), 'utf8');
  if (!text.includes("const PLUGIN_ID = 'dsh-zui';")) {
    throw new Error('vendor/zui/client.js does not register dsh-zui');
  }
  return text.trimEnd();
}

// Same treatment for the Islands skin: upstream bytes, its own load() call.
async function vendorIslandsClient() {
  const text = await readFile(join(root, 'vendor', 'islands', 'client.js'), 'utf8');
  if (!text.includes("id: 'dsh-islands-ui'")) {
    throw new Error('vendor/islands/client.js does not register dsh-islands-ui');
  }
  return text.trimEnd();
}

const parts = [
  await bundleSessionsClient(),
  await vendorZuiClient(),
  await vendorIslandsClient(),
];
const assembled = parts.join('\n\n') + '\n';
await writeFile(join(root, 'client.js'), assembled);

console.log(
  `build-client: wrote client.js (${(Buffer.byteLength(assembled) / 1024).toFixed(1)} KiB, ${parts.length} module(s))`,
);