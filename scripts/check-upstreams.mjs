#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { classifyCompare, renderCandidatePatch } from './triage-upstreams.mjs';

const args = parseArgs(process.argv.slice(2));
const manifestPath = path.resolve(args.manifest || 'upstreams.json');
const outputDir = path.resolve(args['output-dir'] || '.github/upstream-sync');
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const apiBase = (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/$/, '');
const headers = {
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'dsh-acp-bridge-upstream-watch',
};
if (token) headers.Authorization = 'Bearer ' + token;

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const raw = argv[i];
    if (!raw.startsWith('--')) throw new Error('Unexpected argument: ' + raw);
    const eq = raw.indexOf('=');
    if (eq !== -1) {
      out[raw.slice(2, eq)] = raw.slice(eq + 1);
    } else {
      const key = raw.slice(2);
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) throw new Error('Missing value for --' + key);
      out[key] = value;
      i += 1;
    }
  }
  return out;
}

async function github(endpoint) {
  const response = await fetch(apiBase + endpoint, { headers });
  if (!response.ok) {
    const body = await response.text();
    throw new Error('GitHub API ' + response.status + ' for ' + endpoint + ': ' + body.slice(0, 500));
  }
  return response.json();
}

function oneLine(value, max) {
  return String(value || '').replace(/[ \t\r\n]+/g, ' ').trim().slice(0, max);
}

function renderFileList(lines, files) {
  if (files.length === 0) {
    lines.push('_None._');
    return;
  }
  for (const file of files.slice(0, 50)) {
    lines.push('- ' + file.status + ' ' + file.filename + ' (+' + file.additions + '/-' + file.deletions + ')');
  }
  if (files.length > 50) lines.push('- ... ' + (files.length - 50) + ' more files');
}

function renderReport(changed, fingerprint, patchName) {
  const lines = [];
  lines.push('# Upstream sync review');
  lines.push('');
  lines.push('Fingerprint: ' + fingerprint);
  lines.push('');
  lines.push('This PR is a draft review vehicle and the **only** merge vehicle for this sync. It records detected upstream commits; it does not auto-merge or auto-port code.');
  lines.push('');
  lines.push('> **Do not merge this PR until the port commit is included.** Merging a triage-only commit first advances the baseline without the ported code.');
  lines.push('');
  lines.push('| Upstream | Baseline | Latest | Compare | Relevant | Review | Excluded |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- |');
  for (const item of changed) {
    const triage = item.triage;
    lines.push('| ' + item.name + ' | ' + item.baseline.slice(0, 7) + ' | ' + item.head.sha.slice(0, 7) + ' | ' + item.compare.status + ' | ' + triage.relevant.length + ' | ' + triage.review.length + ' | ' + triage.excluded.length + ' |');
  }
  lines.push('');
  for (const item of changed) {
    const repoUrl = 'https://github.com/' + item.entry.repo;
    const commits = item.compare.commits || [];
    lines.push('## ' + item.name);
    lines.push('');
    lines.push('- Repository: [' + item.entry.repo + '](' + repoUrl + ')');
    lines.push('- Baseline (last ported): [' + item.baseline.slice(0, 7) + '](' + repoUrl + '/commit/' + item.baseline + ')');
    lines.push('- Detected head: [' + item.head.sha.slice(0, 7) + '](' + repoUrl + '/commit/' + item.head.sha + ')');
    lines.push('- Compare: ' + item.compare.html_url);
    lines.push('- Status: ' + item.compare.status + ' (ahead ' + item.compare.ahead_by + ', behind ' + item.compare.behind_by + ')');
    lines.push('- License: ' + item.entry.license);
    lines.push('- Local mapping: ' + item.entry.mapping);
    lines.push('- Local areas: ' + (item.entry.areas || []).join(', '));
    lines.push('- Candidate patch: ' + (patchName ? '[' + patchName + '](./' + patchName + ') (upstream paths; do not apply directly)' : '_none (no textual diff for relevant files)_'));
    lines.push('');
    lines.push('### Commits (' + commits.length + ')');
    if (commits.length === 0) {
      lines.push('_No commit list returned by the compare API._');
    } else {
      for (const commit of commits.slice(0, 50)) {
        lines.push('- [' + commit.sha.slice(0, 7) + '](' + repoUrl + '/commit/' + commit.sha + ') ' + (commit.commit && commit.commit.committer ? commit.commit.committer.date : '') + ' - ' + oneLine(commit.commit && commit.commit.message, 160));
      }
      if (commits.length > 50) lines.push('- ... ' + (commits.length - 50) + ' more commits');
    }
    lines.push('');
    const triage = item.triage;
    lines.push('### Relevant candidates (' + triage.relevant.length + ')');
    lines.push('');
    renderFileList(lines, triage.relevant);
    lines.push('');
    lines.push('### Needs semantic review (' + triage.review.length + ')');
    lines.push('');
    renderFileList(lines, triage.review);
    lines.push('');
    lines.push('<details><summary>Excluded by triage mapping (' + triage.excluded.length + ')</summary>');
    lines.push('');
    renderFileList(lines, triage.excluded);
    lines.push('');
    lines.push('</details>');
    lines.push('');
  }
  lines.push('## How to finish this sync');
  lines.push('');
  lines.push('Triage uses triage.include/triage.exclude from upstreams.json. Include wins over exclude; unmatched files are marked review.');
  lines.push('');
  lines.push('1. Start with Relevant candidates and the candidate patch. The patch uses upstream paths and is not directly applyable.');
  lines.push('2. Port relevant changes into **this same PR branch**; for Needs semantic review, compare the local mapping before editing. Excluded files are intentionally out of scope (TOS/account/OAuth boundaries). Do not merge the triage-only commit first.');
  lines.push('3. Run node scripts/security-audit.mjs, pnpm typecheck, pnpm test, and pnpm build; commit the rebuilt dist/.');
  lines.push('4. In this same PR branch, after porting, set commit **and** checked to the detected head in upstreams.json, and set checkedAt. This is the only step that advances the baseline.');
  lines.push('5. Update THIRD-PARTY-NOTICES.md if any upstream license or copyright changed.');
  lines.push('6. Have the repository owner review in DSH code review, then mark this draft PR ready and merge this single PR once. Never merge triage and port as two separate PRs. This workflow never merges or publishes.');
  lines.push('');
  return lines.join('\n') + '\n';
}

async function setOutput(key, value) {
  const file = process.env.GITHUB_OUTPUT;
  if (!file) return;
  const safe = String(value).replace(/\r?\n/g, ' ');
  await appendFile(file, key + '=' + safe + '\n');
}

async function main() {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.schemaVersion !== 1) throw new Error('Unsupported upstreams.json schemaVersion');
  const entries = Object.entries(manifest.upstreams || {});
  if (entries.length === 0) throw new Error('upstreams.json has no upstreams');
  const changed = [];
  for (const [name, entry] of entries) {
    if (entry.watch === false) {
      console.log('pinned ' + name + ' ' + String(entry.checked || entry.commit).slice(0, 7));
      continue;
    }
    if (!entry.repo || !entry.ref || !entry.commit) throw new Error('Invalid upstream entry: ' + name);
    const head = await github('/repos/' + entry.repo + '/commits/' + encodeURIComponent(entry.ref));
    const baseline = entry.checked || entry.commit;
    if (head.sha === baseline) {
      console.log('up-to-date ' + name + ' ' + head.sha.slice(0, 7));
      continue;
    }
    const compare = await github('/repos/' + entry.repo + '/compare/' + baseline + '...' + head.sha);
    changed.push({ name, entry, head, baseline, compare });
    console.log('changed ' + name + ' ' + baseline.slice(0, 7) + ' -> ' + head.sha.slice(0, 7));
  }
  if (changed.length === 0) {
    await setOutput('changed', 'false');
    console.log('No upstream changes.');
    return;
  }
  const fingerprint = createHash('sha256').update(JSON.stringify(changed.map((item) => [item.name, item.head.sha]).sort())).digest('hex').slice(0, 12);
  const triaged = changed.map((item) => ({ ...item, triage: classifyCompare(item.compare, item.entry.triage) }));
  const patch = renderCandidatePatch(triaged);
  const patchName = patch ? fingerprint + '.patch' : '';
  const reportPath = path.join(outputDir, fingerprint + '.md');
  const report = renderReport(triaged, fingerprint, patchName);
  await mkdir(outputDir, { recursive: true });
  await writeFile(reportPath, report);
  if (patch) await writeFile(path.join(outputDir, patchName), patch);
  console.log('upstreams.json left unchanged; the port commit in this PR must advance commit/checked after review.');
  const relativeReport = path.relative(process.cwd(), reportPath).split(path.sep).join('/');
  const relativePatch = patchName ? path.relative(process.cwd(), path.join(outputDir, patchName)).split(path.sep).join('/') : '';
  await setOutput('changed', 'true');
  await setOutput('fingerprint', fingerprint);
  await setOutput('branch', 'chore/upstream-sync-' + fingerprint);
  await setOutput('report_path', relativeReport);
  await setOutput('patch_path', relativePatch);
  await setOutput('title', 'chore: upstream sync review ' + fingerprint);
  await setOutput('changed_repos', changed.map((item) => item.name).join(','));
  console.log('Wrote ' + relativeReport + (relativePatch ? ' and ' + relativePatch : ' (no candidate patch)'));
  console.log('Fingerprint: ' + fingerprint);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
