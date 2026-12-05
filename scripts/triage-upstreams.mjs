const MAX_PATCH_CHARS = 512_000;

function escapeRegexChar(char) {
  return '\\^$.|+()[]{}'.includes(char) ? '\\' + char : char;
}

export function globToRegExp(pattern) {
  if (typeof pattern !== 'string' || pattern.length === 0) {
    throw new Error('Glob pattern must be a non-empty string');
  }
  let source = '^';
  for (let i = 0; i < pattern.length; i += 1) {
    const char = pattern[i];
    if (char === '*') {
      if (pattern[i + 1] === '*') {
        i += 1;
        if (pattern[i + 1] === '/') {
          i += 1;
          source += '(?:.*/)?';
        } else {
          source += '.*';
        }
      } else {
        source += '[^/]*';
      }
    } else if (char === '?') {
      source += '[^/]';
    } else {
      source += escapeRegexChar(char);
    }
  }
  source += '$';
  return new RegExp(source);
}

export function compileTriage(triage) {
  const include = Array.isArray(triage?.include) ? triage.include : [];
  const exclude = Array.isArray(triage?.exclude) ? triage.exclude : [];
  return {
    include: include.map((pattern) => globToRegExp(pattern)),
    exclude: exclude.map((pattern) => globToRegExp(pattern)),
  };
}

export function classifyFile(filename, compiled) {
  const normalized = String(filename).replaceAll('\\', '/');
  if (compiled.include.some((pattern) => pattern.test(normalized))) return 'relevant';
  if (compiled.exclude.some((pattern) => pattern.test(normalized))) return 'excluded';
  return 'review';
}

export function classifyCompare(compare, triage) {
  const compiled = compileTriage(triage);
  const groups = { relevant: [], review: [], excluded: [] };
  for (const file of Array.isArray(compare?.files) ? compare.files : []) {
    const filename = typeof file?.filename === 'string' ? file.filename : '';
    if (!filename) continue;
    groups[classifyFile(filename, compiled)].push(file);
  }
  for (const files of Object.values(groups)) {
    files.sort((left, right) => left.filename.localeCompare(right.filename));
  }
  return groups;
}

function patchHeader(file) {
  const previous = file.previous_filename || file.filename;
  const lines = ['diff --git a/' + previous + ' b/' + file.filename];
  if (file.status === 'added') {
    lines.push('--- /dev/null', '+++ b/' + file.filename);
  } else if (file.status === 'removed') {
    lines.push('--- a/' + file.filename, '+++ /dev/null');
  } else if (file.status === 'renamed') {
    lines.push('--- a/' + previous, '+++ b/' + file.filename);
  } else {
    lines.push('--- a/' + file.filename, '+++ b/' + file.filename);
  }
  return lines;
}

export function renderCandidatePatch(items) {
  const lines = [
    '# Candidate patch: upstream paths, NOT directly applyable to dsh-acp-bridge.',
    '# Generated from files classified as relevant by upstreams.json triage.',
    '# Port the hunks manually; excluded upstream code is not included.',
    '',
  ];
  let included = 0;
  for (const item of Array.isArray(items) ? items : []) {
    const files = (item?.triage?.relevant || []).filter((file) => typeof file.patch === 'string' && file.patch.length > 0);
    if (files.length === 0) continue;
    lines.push('# ===== upstream: ' + item.name + ' =====');
    for (const file of files) {
      lines.push(...patchHeader(file));
      lines.push(file.patch.endsWith('\n') ? file.patch : file.patch + '\n');
      included += 1;
    }
  }
  if (included === 0) return '';
  const text = lines.join('\n');
  if (text.length <= MAX_PATCH_CHARS) return text;
  return text.slice(0, MAX_PATCH_CHARS) + '\n# ... candidate patch truncated; review the upstream compare links ...\n';
}
