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

const parts = [await bundleSessionsClient()];
const assembled = parts.join('\n\n') + '\n';
await writeFile(join(root, 'client.js'), assembled);

console.log(
  `build-client: wrote client.js (${(Buffer.byteLength(assembled) / 1024).toFixed(1)} KiB, ${parts.length} module(s))`,
);