#!/usr/bin/env node
// Copies the vendored plain-JS host halves (zui) into dist, which tsc does not
// emit because they are not TypeScript sources.
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(root, 'src', 'ui');
const target = join(root, 'dist', 'ui');

await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
await cp(source, target, { recursive: true });

console.log('build-ui: copied src/ui -> dist/ui');
