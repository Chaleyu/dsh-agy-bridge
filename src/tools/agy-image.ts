import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { copyFile, mkdir, open, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { basename, dirname, extname, isAbsolute, join, resolve as resolvePath } from 'node:path';
import type { Context } from '@deepseek-ai/cordis';
import { defineTool } from '@deepseek-ai/dsh-tools';
import type { AgyAcpAdapter } from '../adapter.js';
import type { AgentDriver } from '../driver.js';
import type { Semaphore } from '../concurrency.js';
import type { ResolvedBridgeConfig } from '../types.js';

export const SUPPORTED_ASPECT_RATIOS = [
  '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4',
  '9:16', '16:9', '21:9', '1:8', '8:1', '1:4', '4:1',
] as const;

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif'] as const;
const HEADER_BYTES = 512 * 1024;

export function normalizeAspectRatio(value: string | undefined): string | null {
  const raw = value?.trim();
  if (!raw) return null;
  const match = /^(\d{1,2})\s*[:x/×-]\s*(\d{1,2})$/.exec(raw);
  if (!match) return null;
  const canonical = `${match[1]}:${match[2]}`;
  return (SUPPORTED_ASPECT_RATIOS as readonly string[]).includes(canonical) ? canonical : null;
}

export function normalizeImageName(value: string | undefined, now: number): string {
  const fallback = `agy-image-${now}`;
  const raw = (value ?? '').trim();
  if (!raw) return fallback;
  const ascii = raw
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 80);
  return ascii || fallback;
}

export function buildImageAgentPrompt(spec: {
  prompt: string;
  name: string;
  aspectRatio?: string;
  imagePaths?: readonly string[];
}): string {
  const out = [
    'Call the `generate_image` tool exactly once to create the image described below.',
    '',
    'Pass these arguments VERBATIM. Do not rewrite, translate, shorten, beautify or "improve" the Prompt:',
    `- Prompt: ${JSON.stringify(spec.prompt)}`,
    `- ImageName: ${JSON.stringify(spec.name)}`,
  ];
  if (spec.aspectRatio) out.push(`- AspectRatio: ${JSON.stringify(spec.aspectRatio)}`);
  if (spec.imagePaths && spec.imagePaths.length > 0) {
    out.push(`- ImagePaths: ${JSON.stringify(spec.imagePaths)}`);
  }
  out.push(
    '',
    'Use the tool yourself. If your instructions require delegating to the built-in image-generator subagent, hand it these exact arguments unchanged.',
    'Do not use any other tool. Do not edit files. Do not ask follow-up questions.',
    'When the tool returns, reply with exactly one line:',
    'IMAGE_PATH=<absolute path of the generated image>',
    'If the tool fails, reply with exactly one line:',
    'IMAGE_ERROR=<the error message>',
  );
  return out.join('\n');
}

export function parseImageReply(text: string): { path?: string; error?: string } {
  const out: { path?: string; error?: string } = {};
  const path = /IMAGE_PATH\s*=\s*(.+)/i.exec(text);
  if (path?.[1]) {
    const value = path[1].trim().replace(/^`|`$/g, '');
    if (value) out.path = value;
  }
  const error = /IMAGE_ERROR\s*=\s*(.+)/i.exec(text);
  if (error?.[1]?.trim()) out.error = error[1].trim();
  return out;
}

const IMAGE_PATH_RE = /(?:file:\/\/\/?)?(?:~\/|\/|[A-Za-z]:[\\/])[^\s"'<>|]+?\.(?:png|jpe?g|webp|gif|bmp)\b/gi;

export function extractImagePaths(text: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const match of text.matchAll(IMAGE_PATH_RE)) {
    let value = match[0].trim();
    if (value.startsWith('file://')) {
      value = value.slice(7);
      if (/^\/[A-Za-z]:/.test(value)) value = value.slice(1);
    }
    if (value.startsWith('~/')) value = join(homedir(), value.slice(2));
    if (!isAbsolute(value) || seen.has(value)) continue;
    seen.add(value);
    found.push(value);
  }
  return found;
}

export interface ImageInfo { mime: string; ext: string; width: number; height: number }

function u16be(b: Buffer, o: number): number { return b.readUInt16BE(o); }
function u16le(b: Buffer, o: number): number { return b.readUInt16LE(o); }
function u24le(b: Buffer, o: number): number { return b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16); }
function u32be(b: Buffer, o: number): number { return b.readUInt32BE(o); }

export function sniffImage(buf: Buffer): ImageInfo | null {
  if (buf.length >= 24 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: 'image/png', ext: '.png', width: u32be(buf, 16), height: u32be(buf, 20) };
  }
  if (buf.length >= 10 && (buf.subarray(0, 6).toString('ascii') === 'GIF87a' || buf.subarray(0, 6).toString('ascii') === 'GIF89a')) {
    return { mime: 'image/gif', ext: '.gif', width: u16le(buf, 6), height: u16le(buf, 8) };
  }
  if (buf.length >= 30 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    const chunk = buf.subarray(12, 16).toString('ascii');
    if (chunk === 'VP8X') return { mime: 'image/webp', ext: '.webp', width: u24le(buf, 24) + 1, height: u24le(buf, 27) + 1 };
    if (chunk === 'VP8L' && buf.length >= 25 && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      return { mime: 'image/webp', ext: '.webp', width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      return { mime: 'image/webp', ext: '.webp', width: u16le(buf, 26) & 0x3fff, height: u16le(buf, 28) & 0x3fff };
    }
  }
  if (buf.length >= 26 && buf[0] === 0x42 && buf[1] === 0x4d) {
    return { mime: 'image/bmp', ext: '.bmp', width: buf.readInt32LE(18), height: Math.abs(buf.readInt32LE(22)) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1]!;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const len = u16be(buf, i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { mime: 'image/jpeg', ext: '.jpg', width: u16be(buf, i + 7), height: u16be(buf, i + 5) };
      }
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return null;
}

export async function readImageInfo(path: string): Promise<ImageInfo | null> {
  const fh = await open(path, 'r');
  try {
    const buf = Buffer.alloc(HEADER_BYTES);
    const { bytesRead } = await fh.read(buf, 0, HEADER_BYTES, 0);
    return sniffImage(buf.subarray(0, bytesRead));
  } finally {
    await fh.close();
  }
}

function ratioValue(ratio: string): number {
  const [w, h] = ratio.split(':').map(Number);
  return (w ?? 1) / (h ?? 1);
}

export function aspectMatches(width: number, height: number, requested: string | undefined): boolean {
  if (!requested || width <= 0 || height <= 0) return true;
  const want = ratioValue(requested);
  const got = width / height;
  return Math.abs(got - want) / want <= 0.03;
}

export function simplifyRatio(width: number, height: number): string {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(width, height);
  return divisor <= 0 ? `${width}:${height}` : `${width / divisor}:${height / divisor}`;
}

export interface ValidatedImage extends ImageInfo { path: string; bytes: number }

export async function validateArtifact(
  path: string,
  maxBytes: number,
  requestedRatio: string | undefined,
): Promise<{ ok: true; image: ValidatedImage } | { ok: false; code: string; error: string }> {
  let info;
  try { info = await stat(path); }
  catch { return { ok: false, code: 'IMAGE_NOT_FOUND', error: `artifact does not exist: ${path}` }; }
  if (!info.isFile()) return { ok: false, code: 'IMAGE_INVALID', error: `artifact is not a regular file: ${path}` };
  if (info.size === 0) return { ok: false, code: 'IMAGE_INVALID', error: `artifact is empty: ${path}` };
  if (info.size > maxBytes) return { ok: false, code: 'IMAGE_INVALID', error: `artifact is larger than ${maxBytes} bytes: ${info.size}` };
  const sniffed = await readImageInfo(path);
  if (sniffed === null) return { ok: false, code: 'IMAGE_INVALID', error: `artifact is not a supported image: ${path}` };
  if (sniffed.width <= 0 || sniffed.height <= 0) {
    return { ok: false, code: 'IMAGE_INVALID', error: `could not read image dimensions: ${path}` };
  }
  if (!aspectMatches(sniffed.width, sniffed.height, requestedRatio)) {
    return { ok: false, code: 'IMAGE_ASPECT_MISMATCH', error: `expected ${requestedRatio}, got ${sniffed.width}x${sniffed.height}` };
  }
  return { ok: true, image: { ...sniffed, path, bytes: info.size } };
}

export async function copyArtifact(source: string, outPath: string): Promise<string> {
  const absoluteSource = resolvePath(source);
  const absoluteTarget = isAbsolute(outPath) ? outPath : resolvePath(outPath);
  let target = absoluteTarget;
  try {
    const info = await stat(absoluteTarget);
    if (info.isDirectory()) target = join(absoluteTarget, basename(source));
  } catch { /* treat as a file target */ }
  if (resolvePath(target) === absoluteSource) return absoluteSource;
  await mkdir(dirname(target), { recursive: true });
  await copyFile(source, target);
  return target;
}

interface CliRunResult {
  text: string;
  conversationId?: string;
  toolErrors: string[];
  toolOutputs: string[];
  durationMs: number;
}

function agyEffortArgs(model: string | undefined, effort: string | undefined): string[] {
  if (!effort) return [];
  const id = model ?? '';
  if (!/^gemini-/i.test(id) || /-(low|medium|high|xhigh)$/i.test(id)) return [];
  return ['--effort', effort];
}

function runAgyImageCli(opts: {
  agyPath: string;
  driver: AgentDriver;
  prompt: string;
  model?: string;
  effort?: string;
  proxy?: string;
  timeoutMs: number;
  signal?: AbortSignal;
  /** Directories that hold reference images; exposed to the official CLI. */
  addDirs?: readonly string[];
}): Promise<CliRunResult> {
  return new Promise<CliRunResult>((resolve, reject) => {
    if (opts.signal?.aborted) {
      reject(opts.signal.reason instanceof Error ? opts.signal.reason : new Error('agy_image aborted'));
      return;
    }
    const startedAt = Date.now();
    const args = [
      '-p', opts.prompt,
      '--output-format', 'stream-json',
      '--print-timeout', `${Math.max(1, Math.ceil(opts.timeoutMs / 60_000))}m`,
      ...(opts.model ? ['--model', opts.model] : []),
      ...agyEffortArgs(opts.model, opts.effort),
      ...(opts.addDirs ?? []).flatMap((dir) => ['--add-dir', dir]),
      '--dangerously-skip-permissions',
    ];
    const proc = spawn(opts.agyPath, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      env: opts.driver.sanitizeEnv(process.env, opts.proxy),
    });
    let settled = false;
    let conversationId: string | undefined;
    let resultText = '';
    const deltas: string[] = [];
    const toolErrors: string[] = [];
    const toolOutputs: string[] = [];
    let stderrTail = '';
    let timer: NodeJS.Timeout | undefined;

    const fail = (error: Error): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      try { proc.kill('SIGTERM'); } catch { /* already exited */ }
      reject(error);
    };

    const onAbort = () => fail(opts.signal?.reason instanceof Error ? opts.signal.reason : new Error('agy_image aborted'));
    opts.signal?.addEventListener('abort', onAbort, { once: true });

    timer = setTimeout(() => fail(new Error(`agy_image timed out after ${opts.timeoutMs}ms`)), opts.timeoutMs);
    timer.unref?.();

    proc.stderr?.setEncoding('utf8');
    proc.stderr?.on('data', (chunk: string) => { stderrTail = (stderrTail + chunk).slice(-4000); });
    proc.on('error', (error) => fail(new Error(`failed to spawn agy: ${error.message}`)));
    proc.on('close', (code, signal) => {
      if (settled) return;
      if (resultText === '' && deltas.length === 0) {
        const detail = stderrTail.trim() ? ` — stderr: ${stderrTail.trim().slice(-400)}` : '';
        fail(new Error(`agy exited (code=${String(code)}, signal=${String(signal)}) without producing a result${detail}`));
        return;
      }
      settled = true;
      if (timer) clearTimeout(timer);
      resolve({
        text: resultText || deltas.join(''),
        ...(conversationId ? { conversationId } : {}),
        toolErrors,
        toolOutputs,
        durationMs: Date.now() - startedAt,
      });
    });

    if (!proc.stdout) { fail(new Error('agy process has no stdout')); return; }
    proc.stdout.setEncoding('utf8');
    const rl = createInterface({ input: proc.stdout, crlfDelay: Infinity });
    rl.on('line', (line) => {
      if (settled) return;
      const trimmed = line.trim();
      if (!trimmed.startsWith('{')) return;
      let event: Record<string, unknown>;
      try { event = JSON.parse(trimmed) as Record<string, unknown>; } catch { return; }
      const kind = event.event;
      if (kind === 'init') {
        const init = event.init as { conversation_id?: unknown } | undefined;
        const id = init?.conversation_id ?? event.conversation_id;
        if (typeof id === 'string' && id) conversationId = id;
        return;
      }
      if (kind === 'step_update') {
        const step = event.step_update as Record<string, unknown> | undefined;
        if (!step) return;
        if (typeof step.text_delta === 'string') deltas.push(step.text_delta);
        const info = step.tool_info as Record<string, unknown> | undefined;
        if (info) {
          if (typeof info.output === 'string') toolOutputs.push(info.output);
          else if (info.output !== undefined) toolOutputs.push(JSON.stringify(info.output));
          if (typeof info.error === 'string' && info.error) toolErrors.push(info.error);
        }
        return;
      }
      if (kind === 'result') {
        const result = event.result as { status?: unknown; response?: unknown; error?: unknown } | undefined;
        if (typeof result?.response === 'string') resultText = result.response;
        if (typeof result?.error === 'string' && result.error) toolErrors.push(result.error);
        if (result?.status === 'ERROR' && resultText === '' && toolErrors.length === 0) {
          fail(new Error('agy reported an image generation error'));
        }
      }
    });
    rl.on('close', () => {
      if (!settled) {
        // Process closing is handled by the 'close' event above; keep the line reader quiet.
      }
    });
  });
}

export interface AgyImageRequest {
  prompt: string;
  name?: string;
  aspectRatio?: string;
  imagePaths?: readonly string[];
  outPath?: string;
  model?: string;
  effort?: string;
}

export interface AgyImageResult {
  ok: boolean;
  path: string;
  prompt: string;
  sourcePath?: string;
  mime: string;
  width: number;
  height: number;
  aspectRatio: string;
  bytes: number;
  name: string;
  model: string;
  effort: string;
  durationMs: number;
  conversationId?: string;
  error?: string;
  code?: string;
}

export interface AgyImageDeps {
  getConfig: () => ResolvedBridgeConfig;
  adapter: () => AgyAcpAdapter;
  driver?: AgentDriver;
  limiter: Semaphore;
  log?: (message: string) => void;
}

async function candidateArtifacts(result: CliRunResult, since: number): Promise<string[]> {
  const ordered: string[] = [];
  const seen = new Set<string>();
  const push = (path: string): void => {
    const absolute = isAbsolute(path) ? path : resolvePath(path);
    if (seen.has(absolute)) return;
    seen.add(absolute);
    ordered.push(absolute);
  };
  const reply = parseImageReply(result.text);
  if (reply.path) push(reply.path);
  for (const path of extractImagePaths(result.text)) push(path);
  for (const output of result.toolOutputs) {
    for (const path of extractImagePaths(output)) push(path);
  }
  if (result.conversationId) {
    const dir = join(homedir(), '.gemini', 'antigravity-cli', 'brain', result.conversationId);
    if (existsSync(dir)) {
      try {
        const entries = await readdir(dir, { withFileTypes: true });
        const fresh: { path: string; mtime: number }[] = [];
        for (const entry of entries) {
          if (!entry.isFile()) continue;
          if (!(IMAGE_EXTENSIONS as readonly string[]).includes(extname(entry.name).toLowerCase())) continue;
          const absolute = join(dir, entry.name);
          const info = await stat(absolute);
          if (info.mtimeMs < since - 2_000) continue;
          fresh.push({ path: absolute, mtime: info.mtimeMs });
        }
        fresh.sort((a, b) => b.mtime - a.mtime);
        for (const file of fresh) push(file.path);
      } catch { /* unreadable brain dir is non-fatal */ }
    }
  }
  return ordered;
}

export async function generateAgyImage(
  deps: AgyImageDeps,
  request: AgyImageRequest,
  signal?: AbortSignal,
): Promise<AgyImageResult> {
  const cfg = deps.getConfig();
  const startedAt = Date.now();
  const prompt = request.prompt.trim();
  const name = normalizeImageName(request.name, startedAt);
  const adapter = deps.adapter();
  const driver = deps.driver ?? adapter.driver;
  const effort = request.effort?.trim() || cfg.imageEffort || cfg.defaultEffort;
  const base: AgyImageResult = {
    ok: false, path: '', mime: '', width: 0, height: 0,
    aspectRatio: request.aspectRatio ?? '', bytes: 0, name, prompt, model: '', effort,
    durationMs: 0,
  };

  if (!prompt) return { ...base, code: 'EMPTY_PROMPT', error: 'prompt is required' };
  try {
    await adapter.pool.ensureCatalogLoaded();
  } catch (error) {
    return { ...base, code: 'AGY_ERROR', error: error instanceof Error ? error.message : String(error) };
  }
  const family = request.model?.trim() || cfg.imageModel || adapter.defaultModelId();
  const model = family ? adapter.catalog.resolveRawModelId(family, effort) : '';
  base.model = model;
  if (!model) {
    return { ...base, code: 'NO_MODEL', error: 'no Antigravity model is available; run `agy login` first' };
  }
  let aspectRatio: string | undefined;
  if (request.aspectRatio?.trim()) {
    const normalized = normalizeAspectRatio(request.aspectRatio);
    if (normalized === null) {
      return {
        ...base,
        code: 'BAD_PARAMS',
        error: `unsupported aspect ratio "${request.aspectRatio}"; supported: ${SUPPORTED_ASPECT_RATIOS.join(', ')}`,
      };
    }
    aspectRatio = normalized;
  }
  const refs: string[] = [];
  for (const raw of request.imagePaths ?? []) {
    const absolute = isAbsolute(raw) ? raw : resolvePath(raw);
    if (!existsSync(absolute)) return { ...base, code: 'BAD_PARAMS', error: `reference image not found: ${raw}` };
    refs.push(absolute);
  }

  let agyPath: string;
  try { agyPath = driver.discoverBinary(cfg.agyPath); }
  catch (error) {
    return { ...base, code: 'AGY_NOT_INSTALLED', error: error instanceof Error ? error.message : String(error) };
  }

  const bridgePrompt = buildImageAgentPrompt({
    prompt, name, ...(aspectRatio ? { aspectRatio } : {}), ...(refs.length > 0 ? { imagePaths: refs } : {}),
  });
  deps.log?.(`agy_image: model=${model} effort=${effort} ratio=${aspectRatio ?? 'auto'} refs=${refs.length}`);

  deps.limiter.setLimit(cfg.poolSize);
  let release: () => void;
  try { release = await deps.limiter.acquire(signal); }
  catch (error) {
    return { ...base, code: 'ABORTED', error: error instanceof Error ? error.message : String(error) };
  }
  let cli: CliRunResult;
  try {
    cli = await runAgyImageCli({
      agyPath,
      driver,
      prompt: bridgePrompt,
      model,
      effort,
      ...(cfg.proxy ? { proxy: cfg.proxy } : {}),
      timeoutMs: cfg.imageTimeoutMs,
      ...(signal ? { signal } : {}),
      ...(refs.length > 0
        ? { addDirs: [...new Set(refs.map((ref) => dirname(ref)))] }
        : {}),
    });
  } catch (error) {
    release();
    return { ...base, code: 'AGY_ERROR', error: error instanceof Error ? error.message : String(error) };
  }
  release();

  const reply = parseImageReply(cli.text);
  if (reply.error) return { ...base, code: 'IMAGE_TOOL_ERROR', error: reply.error, durationMs: cli.durationMs };
  const candidates = await candidateArtifacts(cli, startedAt);
  let validated: ValidatedImage | undefined;
  let firstError: { code: string; error: string } | undefined;
  for (const candidate of candidates) {
    const result = await validateArtifact(candidate, cfg.imageMaxBytes, aspectRatio);
    if (result.ok) { validated = result.image; break; }
    if (!firstError && result.code !== 'IMAGE_NOT_FOUND') firstError = { code: result.code, error: result.error };
  }
  if (!validated) {
    return {
      ...base,
      code: firstError?.code ?? 'IMAGE_NOT_FOUND',
      error: firstError?.error ?? 'the agent finished but no generated image was found (did it call generate_image?)',
      durationMs: cli.durationMs,
      ...(cli.conversationId ? { conversationId: cli.conversationId } : {}),
    };
  }

  let finalPath = validated.path;
  if (request.outPath?.trim()) {
    try { finalPath = await copyArtifact(validated.path, request.outPath.trim()); }
    catch (error) {
      return { ...base, code: 'HOST_UNAVAILABLE', error: `failed to copy image: ${String(error)}`, durationMs: cli.durationMs };
    }
  } else if (cfg.imageOutputDir) {
    try { finalPath = await copyArtifact(validated.path, cfg.imageOutputDir); } catch { /* keep artifact path */ }
  }

  return {
    ok: true,
    path: finalPath,
    ...(finalPath === validated.path ? {} : { sourcePath: validated.path }),
    mime: validated.mime,
    width: validated.width,
    height: validated.height,
    aspectRatio: aspectRatio ?? simplifyRatio(validated.width, validated.height),
    bytes: validated.bytes,
    name,
    prompt,
    model,
    effort,
    durationMs: cli.durationMs,
    ...(cli.conversationId ? { conversationId: cli.conversationId } : {}),
  };
}

export function formatImageResult(res: AgyImageResult): string {
  const uri = pathToFileURL(res.path).href;
  const size = res.bytes >= 1024 * 1024
    ? `${(res.bytes / (1024 * 1024)).toFixed(2)} MB`
    : `${Math.round(res.bytes / 1024)} KB`;
  return [
    `![${res.name || 'agy-image'}](${uri})`,
    '',
    `- **Path**: \`${res.path}\``,
    `- **Info**: ${res.width}×${res.height} · ${res.aspectRatio} · ${res.mime} · ${size} · ${(res.durationMs / 1000).toFixed(1)}s · ${res.model}`,
  ].join('\n');
}

export function registerAgyImageTool(ctx: Context, deps: AgyImageDeps): (() => void) | undefined {
  try {
    return ctx.tools.register(
      defineTool({
        name: 'agy_image',
        description:
          'Generate or edit an image with the official Antigravity CLI `generate_image` tool. ' +
          'Returns markdown with the verified local image path and intrinsic metadata. ' +
          'Runs are counted against the plugin global poolSize limit.',
        parameters: {
          prompt: { type: 'string', required: true, description: 'Detailed image prompt, or the edit instruction when imagePaths is given.' },
          name: { type: 'string', description: 'Optional ASCII filename stem for the artifact.' },
          aspectRatio: {
            type: 'string',
            description: `Optional aspect ratio (${SUPPORTED_ASPECT_RATIOS.join(', ')}).`,
          },
          imagePaths: { type: 'string', description: 'Optional comma- or newline-separated local reference image paths for editing.' },
          outPath: { type: 'string', description: 'Optional output file path or directory to copy the generated image into.' },
          model: { type: 'string', description: 'Optional Antigravity model id that drives generate_image.' },
          effort: { type: 'string', description: 'Optional thinking level (low | medium | high | xhigh).' },
        },
        output: {
          schema: { type: 'string' },
          render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args, exec) {
          const refs = typeof args.imagePaths === 'string' && args.imagePaths.trim()
            ? args.imagePaths.split(/[\n,]+/).map((value) => value.trim()).filter(Boolean)
            : [];
          const result = await generateAgyImage(
            deps,
            {
              prompt: args.prompt,
              ...(args.name?.trim() ? { name: args.name.trim() } : {}),
              ...(args.aspectRatio?.trim() ? { aspectRatio: args.aspectRatio.trim() } : {}),
              ...(refs.length > 0 ? { imagePaths: refs } : {}),
              ...(args.outPath?.trim() ? { outPath: args.outPath.trim() } : {}),
              ...(args.model?.trim() ? { model: args.model.trim() } : {}),
              ...(args.effort?.trim() ? { effort: args.effort.trim() } : {}),
            },
            exec.signal,
          );
          if (!result.ok) {
            throw new Error(`agy_image failed (${result.code ?? 'AGY_ERROR'}): ${result.error ?? 'unknown error'}`);
          }
          return formatImageResult(result);
        },
      }),
    );
  } catch {
    return undefined;
  }
}
