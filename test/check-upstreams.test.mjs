import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import test from 'node:test';

const execFileAsync = promisify(execFile);
const root = path.resolve(import.meta.dirname, '..');
const baseline = 'a'.repeat(40);
const head = 'b'.repeat(40);

test('triage never advances checked; the port commit must do it', async () => {
  const requests = [];
  const server = createServer((req, res) => {
    requests.push(req.url);
    const url = new URL(req.url, 'http://127.0.0.1');
    res.setHeader('content-type', 'application/json');
    if (url.pathname === '/repos/example/demo/commits/main') {
      res.end(JSON.stringify({ sha: head }));
      return;
    }
    if (url.pathname.startsWith('/repos/example/demo/compare/')) {
      res.end(JSON.stringify({
        status: 'ahead',
        ahead_by: 1,
        behind_by: 0,
        html_url: 'https://example.test/compare',
        commits: [{ sha: head, commit: { committer: { date: '2026-01-02T00:00:00Z' }, message: 'demo change' } }],
        files: [{ filename: 'src/a.ts', status: 'modified', additions: 1, deletions: 1, patch: '@@ -1 +1 @@\n-old\n+new' }],
      }));
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ message: 'not found' }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const apiBase = 'http://127.0.0.1:' + address.port;
  const tmp = await mkdtemp(path.join(tmpdir(), 'agy-check-'));
  try {
    const manifestPath = path.join(tmp, 'upstreams.json');
    const outputDir = path.join(tmp, 'out');
    const manifest = {
      schemaVersion: 1,
      updatedAt: '2026-01-01T00:00:00.000Z',
      upstreams: {
        demo: {
          repo: 'example/demo',
          ref: 'main',
          commit: baseline,
          checked: baseline,
          checkedAt: '2026-01-01T00:00:00.000Z',
          license: 'MIT',
          mapping: 'docs/MERGE-PLAN.md',
          areas: ['demo'],
          triage: { include: ['src/**'], exclude: ['src/secret/**'] },
        },
      },
    };
    const original = JSON.stringify(manifest, null, 2) + '\n';
    await writeFile(manifestPath, original);
    const result = await execFileAsync(process.execPath, [
      path.join(root, 'scripts/check-upstreams.mjs'),
      '--manifest',
      manifestPath,
      '--output-dir',
      outputDir,
    ], {
      cwd: root,
      env: { ...process.env, GITHUB_API_URL: apiBase, GITHUB_TOKEN: 'test' },
    });
    assert.match(result.stdout, /upstreams\.json left unchanged/);
    assert.equal(await readFile(manifestPath, 'utf8'), original);
    const reports = (await readdir(outputDir)).filter((name) => name.endsWith('.md'));
    assert.equal(reports.length, 1);
    const report = await readFile(path.join(outputDir, reports[0]), 'utf8');
    assert.match(report, /Do not merge this PR until the port commit is included/);
    assert.match(report, /Port relevant changes into \*\*this same PR branch\*\*/);
    assert.match(report, /set commit \*\*and\*\* checked/);
    assert.doesNotMatch(report, /Generated:/);
    const second = await execFileAsync(process.execPath, [
      path.join(root, 'scripts/check-upstreams.mjs'),
      '--manifest',
      manifestPath,
      '--output-dir',
      outputDir,
    ], {
      cwd: root,
      env: { ...process.env, GITHUB_API_URL: apiBase, GITHUB_TOKEN: 'test' },
    });
    assert.match(second.stdout, /upstreams\.json left unchanged/);
    assert.equal(await readFile(path.join(outputDir, reports[0]), 'utf8'), report);
    assert.ok(requests.some((url) => url && url.includes('/compare/')));
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await rm(tmp, { recursive: true, force: true });
  }
});