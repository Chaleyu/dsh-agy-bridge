import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyCompare,
  classifyFile,
  globToRegExp,
  renderCandidatePatch,
} from '../scripts/triage-upstreams.mjs';

test('glob matching supports ** and single-star segments', () => {
  const source = globToRegExp('src/**');
  assert.equal(source.test('src/a.ts'), true);
  assert.equal(source.test('src/tools/a.ts'), true);
  assert.equal(source.test('lib/a.ts'), false);
  const markdown = globToRegExp('**/*.md');
  assert.equal(markdown.test('README.md'), true);
  assert.equal(markdown.test('docs/guide/a.md'), true);
  assert.equal(markdown.test('docs/guide/a.txt'), false);
});

test('include wins over exclude and unmatched files need review', () => {
  const triage = {
    include: ['src/host/image.ts'],
    exclude: ['src/host/**', 'src/provider/**'],
  };
  const compiled = {
    include: triage.include.map(globToRegExp),
    exclude: triage.exclude.map(globToRegExp),
  };
  assert.equal(classifyFile('src/host/image.ts', compiled), 'relevant');
  assert.equal(classifyFile('src/host/other.ts', compiled), 'excluded');
  assert.equal(classifyFile('src/feature.ts', compiled), 'review');
});

test('classifyCompare groups and sorts upstream files', () => {
  const groups = classifyCompare(
    {
      files: [
        { filename: 'src/z.ts' },
        { filename: 'src/host/image.ts' },
        { filename: 'src/provider/oauth.ts' },
        { filename: 'src/a.ts' },
      ],
    },
    { include: ['src/host/image.ts'], exclude: ['src/provider/**'] },
  );
  assert.deepEqual(groups.relevant.map((file) => file.filename), ['src/host/image.ts']);
  assert.deepEqual(groups.excluded.map((file) => file.filename), ['src/provider/oauth.ts']);
  assert.deepEqual(groups.review.map((file) => file.filename), ['src/a.ts', 'src/z.ts']);
});

test('candidate patch only includes relevant files and is clearly not applyable', () => {
  const patch = renderCandidatePatch([
    {
      name: 'dsh-agy-link',
      triage: {
        relevant: [
          {
            filename: 'src/host/media-route.ts',
            status: 'modified',
            additions: 1,
            deletions: 1,
            patch: '@@ -1 +1 @@\n-old\n+new',
          },
        ],
        review: [],
        excluded: [
          { filename: 'src/provider/oauth.ts', status: 'added', additions: 1, deletions: 0, patch: '@@ -0,0 +1 @@' },
        ],
      },
    },
  ]);
  assert.match(patch, /NOT directly applyable/);
  assert.match(patch, /diff --git a\/src\/host\/media-route\.ts b\/src\/host\/media-route\.ts/);
  assert.match(patch, /@@ -1 \+1 @@/);
  assert.doesNotMatch(patch, /oauth/);
  assert.ok(patch.endsWith('\n'));
  assert.equal(renderCandidatePatch([]), '');
});