#!/usr/bin/env node
// Install a packed tarball into a local DSH profile and leave the profile in a
// consistent state: package files extracted, dependency pinned to the tarball,
// the bundle present in dsh.profile.bundles, and pnpm-lock.yaml reconciled.
//
// Two failure modes this prevents:
//  1. The desktop app drops a plugin from `dsh.profile.bundles` when it is
//     toggled off, so the package sits in `dependencies` but never loads.
//  2. Hand-extracting node_modules without updating the lockfile leaves the
//     lock pinned to an old tarball; the plugin manager's pnpm operations then
//     fail on the tree/lock mismatch.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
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
pkg.dependencies[NAME] = 'file:' + tarball;
const bundles = pkg.dsh?.profile?.bundles;
if (!Array.isArray(bundles)) throw new Error('profile package.json has no dsh.profile.bundles');
const kept = bundles.filter((b) => b !== NAME);
const at = kept.indexOf('@xmanrui/dsh-im');
kept.splice(at >= 0 ? at : kept.length, 0, NAME);
pkg.dsh.profile.bundles = kept;
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

// Reconcile the lockfile so the plugin manager's pnpm operations stay happy.
const runtime = join(homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies');
const bundledNode = join(runtime, 'node', 'bin', 'node');
const bundledPnpm = join(runtime, 'pnpm', 'bin', 'pnpm.mjs');
const nodeBin = existsSync(bundledNode) ? bundledNode : process.execPath;
const pnpmArgs = ['install', '--lockfile-only', '--prefer-offline'];
let lockOk = false;
try {
  if (existsSync(bundledPnpm)) execFileSync(nodeBin, [bundledPnpm, ...pnpmArgs], { cwd: profileDir, stdio: 'inherit' });
  else execFileSync('pnpm', pnpmArgs, { cwd: profileDir, stdio: 'inherit' });
  lockOk = true;
} catch (error) {
  console.warn('warning: lockfile reconciliation failed: ' + String(error));
  console.warn('run `pnpm install --lockfile-only` in ' + profileDir + ' before using the plugin manager.');
}

const installed = JSON.parse(readFileSync(join(target, 'package.json'), 'utf8')).version;
const wired = existsSync(join(target, 'dist', 'index.js'));
console.log(`installed ${NAME}@${installed} dist=${wired ? 'ok' : 'MISSING'} bundles=${kept.length} lock=${lockOk ? 'ok' : 'STALE'}`);
if (!wired) process.exit(1);
