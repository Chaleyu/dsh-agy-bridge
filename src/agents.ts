// Local ACP agent discovery.
//
// The bridge itself is an ACP client for the AGY CLI. DSH can host more than one
// ACP-speaking agent, so the settings surface lists what the machine actually
// has instead of pretending agy is the only option. Detection stays shallow on
// purpose: resolve the binary on PATH, ask `--version`, and label whether the
// binary speaks ACP by itself or needs an adapter. No ACP handshake is attempted
// here; starting a session belongs to the provider that owns the agent.
import { execFile } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

export type AgentStatus = 'ready' | 'adapter' | 'missing';

export interface DetectedAgent {
  id: string;
  name: string;
  status: AgentStatus;
  binary: string | null;
  path: string | null;
  version: string | null;
  note: string | null;
  /** Provider route the Host half mounts for this agent, when it can speak ACP. */
  provider?: string;
}

export interface Candidate {
  id: string;
  name: string;
  /** Binary names tried in order; the first one found wins. */
  binaries: string[];
  /** Binary names that speak ACP on their own. */
  native: string[];
  /** argv that puts the native binary into ACP stdio mode (default none). */
  acpArgv?: string[];
  note: string;
}

export const CANDIDATES: Candidate[] = [
  {
    id: 'agy',
    name: 'Antigravity (agy)',
    binaries: ['agy'],
    native: ['agy'],
    acpArgv: ['acp', '--stdio'],
    note: 'dsh-acp-bridge 自带的 ACP 底座。',
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    binaries: ['gemini'],
    native: ['gemini'],
    acpArgv: ['--experimental-acp'],
    note: 'Gemini CLI 以 --experimental-acp 启动时自带 ACP 服务端。',
  },
  {
    id: 'claude',
    name: 'Claude Code',
    binaries: ['claude-code-acp', 'claude-agent-acp', 'claude'],
    native: ['claude-code-acp', 'claude-agent-acp'],
    note: '原版 claude 是交互式 CLI；接入 ACP 需要 claude-code-acp 适配器。',
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    binaries: ['codex-acp', 'codex'],
    native: ['codex-acp'],
    note: '原版 codex 不是 ACP 服务端；本插件挂载的是 @agentclientprotocol/codex-acp 适配器。',
  },
  {
    id: 'opencode',
    name: 'opencode',
    binaries: ['opencode'],
    native: ['opencode'],
    acpArgv: ['acp'],
    note: 'opencode acp 启动 ACP 服务端。',
  },
  {
    id: 'cursor-agent',
    name: 'Cursor Agent',
    binaries: ['cursor-agent'],
    native: [],
    note: 'Cursor Agent 目前没有稳定的 ACP 入口。',
  },
];

const EXTRA_DIRS = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  join(homedir(), '.local', 'bin'),
  join(homedir(), '.npm-global', 'bin'),
  join(homedir(), '.bun', 'bin'),
];

const VERSION_TIMEOUT_MS = 1500;
const CACHE_TTL_MS = 300_000;
const MAX_TEXT = 120;

function pathDirs(): string[] {
  const fromEnv = String(process.env.PATH ?? '')
    .split(delimiter)
    .filter((dir) => dir.length > 0);
  return [...new Set([...fromEnv, ...EXTRA_DIRS])];
}

function resolveBinary(name: string): string | null {
  for (const dir of pathDirs()) {
    const candidate = join(dir, name);
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      /* keep looking */
    }
  }
  return null;
}

function firstLine(text: string): string | null {
  const line = String(text ?? '')
    .split(/\r?\n/)
    .map((part) => part.trim())
    .find((part) => part.length > 0);
  return line ? line.slice(0, MAX_TEXT) : null;
}

function probeVersion(binary: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(binary, ['--version'], { timeout: VERSION_TIMEOUT_MS, killSignal: 'SIGKILL' }, (error, stdout, stderr) => {
      if (error && !stdout && !stderr) {
        resolve(null);
        return;
      }
      resolve(firstLine(String(stdout || stderr || '')));
    });
  });
}

let cache: { at: number; agents: DetectedAgent[] } | null = null;

export async function detectAgents(force = false): Promise<DetectedAgent[]> {
  if (!force && cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.agents;
  const agents = await Promise.all(
    CANDIDATES.map(async (candidate): Promise<DetectedAgent> => {
      let binary: string | null = null;
      let path: string | null = null;
      for (const name of candidate.binaries) {
        const resolved = resolveBinary(name);
        if (resolved) {
          binary = name;
          path = resolved;
          break;
        }
      }
      if (!binary || !path) {
        return { id: candidate.id, name: candidate.name, status: 'missing', binary: null, path: null, version: null, note: candidate.note };
      }
      const version = await probeVersion(path);
      const native = candidate.native.includes(binary);
      return {
        id: candidate.id,
        name: candidate.name,
        status: native ? 'ready' : 'adapter',
        binary,
        path,
        version,
        note: candidate.note,
      };
    }),
  );
  cache = { at: Date.now(), agents };
  return agents;
}

interface WebServerLike {
  register(route: {
    kind: 'exact';
    path: string;
    handler: (req: unknown, res: { writeHead(status: number, headers: Record<string, string>): void; end(body: string): void }) => unknown;
  }): () => void;
}

export interface AgentsMountContext {
  // Cordis injects the activation scope as a Context; the callback only reads
  // one optional service, so the parameter stays loose on purpose.
  inject(services: string[], callback: (scope: any) => unknown): unknown;
}

/**
 * Resolve every candidate that can speak ACP right now, without spawning it.
 * Used by the Host half to mount one provider route per detected backend, so a
 * newly installed ACP agent only needs a restart, not a code change.
 */
export interface AcpCapableAgent {
  id: string;
  name: string;
  binary: string;
  path: string;
  acpArgv: string[];
}

export function detectAcpCapableAgents(): AcpCapableAgent[] {
  const found: AcpCapableAgent[] = [];
  for (const candidate of CANDIDATES) {
    if (candidate.native.length === 0) continue;
    const name = candidate.binaries.find(
      (binary) => candidate.native.includes(binary) && resolveBinary(binary) !== null,
    );
    if (!name) continue;
    const path = resolveBinary(name);
    if (!path) continue;
    found.push({
      id: candidate.id,
      name: candidate.name,
      binary: name,
      path,
      acpArgv: candidate.acpArgv ?? [],
    });
  }
  return found;
}

const ROUTE_PATH = '/api/dsh-acp-bridge/agents';

function json(res: { writeHead(status: number, headers: Record<string, string>): void; end(body: string): void }, value: unknown, status = 200): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

/**
 * Registers the discovery route. webServer is optional: a deployment without it
 * (a CLI-only host) simply never serves the list.
 */
export function mountAgents(ctx: AgentsMountContext, mounted: ReadonlyMap<string, string> = new Map()): void {
  try {
    ctx.inject(['webServer'], (scope) => {
      const webServer = scope?.webServer;
      if (!webServer || typeof webServer.register !== 'function') return;
      webServer.register({
        kind: 'exact',
        path: ROUTE_PATH,
        handler: async (req: { url?: string }, res: { writeHead(status: number, headers: Record<string, string>): void; end(body: string): void }) => {
          const url = typeof req?.url === 'string' ? req.url : '';
          const force = /[?&]force=1(&|$)/.test(url);
          try {
            const inventory = await detectAgents(force);
            const agents = inventory.map((agent) => ({ ...agent, provider: mounted.get(agent.id) }));
            json(res, { ok: true, agents, scannedAt: Date.now() });
          } catch (error) {
            json(res, { ok: false, agents: [], error: String((error as Error)?.message ?? error) }, 500);
          }
        },
      });
    });
  } catch (error) {
    // Never let optional discovery take the bridge down.
    console.warn('dsh-acp-bridge: agent discovery route unavailable', error);
  }
}
