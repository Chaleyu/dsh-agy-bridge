#!/usr/bin/env node
// Install a packed tarball into a local DSH profile and keep the bundle list in
// sync. The desktop app silently drops a plugin from `dsh.profile.bundles` when
// the entry is toggled off in the plugin manager, so the package stays in
// `dependencies` while the Host half never loads. This script makes that state
// impossible to leave behind.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [profileDir, tarball] = process.argv.slice(2);
if (!profileDir || !tarball) {
  console.error('usage: node scripts/install-local.mjs <profile-dir> <tarball>');
  process.exit(2);
}
const NAME = 'dsh-acp-bridge';
const target = join(profileDir, 'node_modules', NAME);
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
execFileSync('/usr/bin/tar', ['-xzf', tarball, '-C', target, '--strip-components=1']);

const pkgPath = join(profileDir, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
pkg.dependencies ??= {};
pkg.dependencies[NAME] = pkg.dependencies[NAME]?.startsWith('file:') ? pkg.dependencies[NAME] : pkg.dependencies[NAME];
pkg.dependencies[NAME] = 'file:' + tarball;
const bundles = pkg.dsh?.profile?.bundles;
if (!Array.isArray(bundles)) throw new Error('profile package.json has no dsh.profile.bundles');
const kept = bundles.filter((b) => b !== NAME);
const at = kept.indexOf('@xmanrui/dsh-im');
kept.splice(at >= 0 ? at : kept.length, 0, NAME);
pkg.dsh.profile.bundles = kept;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

const installed = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version;
const wired = existsSync(join(target, 'dist', 'index.js'));
console.log(`installed ${NAME}@${installed} dist=${wired ? 'ok' : 'MISSING'} bundles=${kept.length}`);
if (!wired) process.exit(1);
