#!/usr/bin/env node
// Copies the bundled host half of the archived-session manager from
// src/sessions/**/*.js into dist/sessions/**. tsc only emits TypeScript, so
// the vendored plain-JS tree needs an explicit copy step.
import { cp, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const source = join(root, 'src', 'sessions');
const target = join(root, 'dist', 'sessions');

await rm(target, { recursive: true, force: true });
await cp(source, target, { recursive: true });
// The browser half is bundled separately by scripts/build-client.mjs.
await rm(join(target, 'client'), { recursive: true, force: true });

console.log(`build-sessions: copied ${source} -> ${target}`);