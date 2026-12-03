#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import process from 'node:process';

const manifest = JSON.parse(await readFile('upstreams.json', 'utf8'));
if (manifest.schemaVersion !== 1) throw new Error('upstreams.json schemaVersion must be 1');
const entries = Object.entries(manifest.upstreams || {});
if (entries.length === 0) throw new Error('upstreams.json has no upstreams');
const sha = /^[0-9a-f]{40}$/;
const problems = [];
function validatePatterns(name, field, value, required) {
  if (!Array.isArray(value)) {
    if (required) problems.push(name + ': triage.' + field + ' must be an array');
    return;
  }
  if (required && value.length === 0) problems.push(name + ': triage.' + field + ' must not be empty');
  for (const pattern of value) {
    if (typeof pattern !== 'string' || pattern.trim().length === 0) {
      problems.push(name + ': triage.' + field + ' contains a non-string or empty pattern');
    }
  }
}
for (const [name, entry] of entries) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(entry.repo || '')) problems.push(name + ': invalid repo');
  if (typeof entry.ref !== 'string' || entry.ref.length === 0) problems.push(name + ': missing ref');
  if (!sha.test(entry.commit || '')) problems.push(name + ': commit must be a 40-char lowercase SHA');
  if (!sha.test(entry.checked || '')) problems.push(name + ': checked must be a 40-char lowercase SHA');
  if (typeof entry.license !== 'string' || entry.license.length === 0) problems.push(name + ': missing license');
  if (!Array.isArray(entry.areas) || entry.areas.length === 0) problems.push(name + ': missing areas');
  if (typeof entry.mapping !== 'string' || entry.mapping.length === 0) problems.push(name + ': missing mapping');
  if (!entry.triage || typeof entry.triage !== 'object' || Array.isArray(entry.triage)) {
    problems.push(name + ': missing triage object');
  } else {
    validatePatterns(name, 'include', entry.triage.include, true);
    validatePatterns(name, 'exclude', entry.triage.exclude, false);
  }
}
if (problems.length > 0) {
  console.error('upstreams.json validation failed:');
  for (const problem of problems) console.error('- ' + problem);
  process.exit(1);
}
console.log('upstreams.json OK: ' + entries.length + ' upstreams');
