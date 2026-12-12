import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' });
const file = 'package.json';

function version(text: string): string {
  const { version } = JSON.parse(text);
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Expected package version X.Y.Z');
  return version;
}

function bump() {
  if (!git('diff', '--cached', '--name-only', '-z')) return;
  if (['MERGE_HEAD', 'rebase-merge', 'rebase-apply'].some(name => existsSync(git('rev-parse', '--git-path', name).trim()))) return;
  if (basename(process.env.GIT_INDEX_FILE ?? '').startsWith('next-index-')) {
    throw new Error('Stage the batch with git add and commit without path arguments to keep the version in sync.');
  }
  const base = version(git('show', 'HEAD:' + file));
  const staged = git('show', ':' + file);
  if (version(staged) !== base) return;
  const current = readFileSync(file, 'utf8');
  if (version(current) !== base) throw new Error('Stage the explicit package version before committing.');
  const next = base.replace(/\d+$/, patch => String(BigInt(patch) + 1n));
  const update = (text: string) => {
    const changed = text.replace(/("version"\s*:\s*")\d+\.\d+\.\d+"/, (_, prefix) => prefix + next + '"');
    if (version(changed) !== next) throw new Error('Cannot locate the package version');
    return changed;
  };
  const working = update(current);
  const hash = execFileSync('git', ['hash-object', '-w', '--stdin'], { input: update(staged), encoding: 'utf8' }).trim();
  git('update-index', '--cacheinfo', '100644,' + hash + ',' + file);
  writeFileSync(file, working);
  console.log('Plugin version ' + base + ' -> ' + next);
}

bump();
