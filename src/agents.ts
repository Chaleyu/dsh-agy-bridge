import { homedir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { isExecutableFile } from './binary.js';

export interface AcpCapableAgent {
  id: string;
  name: string;
  binary: string;
  path: string;
  acpArgv: string[];
}

const candidates = [
  { id: 'agy', name: 'Antigravity', binaries: ['agy'], acpArgv: ['acp', '--stdio'] },
  { id: 'gemini', name: 'Gemini CLI', binaries: ['gemini'], acpArgv: ['--experimental-acp'] },
  { id: 'claude', name: 'Claude Code', binaries: ['claude-code-acp', 'claude-agent-acp'], acpArgv: [] },
  { id: 'codex', name: 'Codex CLI', binaries: ['codex-acp'], acpArgv: [] },
  { id: 'opencode', name: 'opencode', binaries: ['opencode'], acpArgv: ['acp'] },
];

export function detectAcpCapableAgents(): AcpCapableAgent[] {
  const dirs = [...new Set([
    ...(process.env.PATH ?? '').split(delimiter).filter(Boolean),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    join(homedir(), '.local', 'bin'),
    join(homedir(), '.npm-global', 'bin'),
    join(homedir(), '.bun', 'bin'),
  ])];
  const found: AcpCapableAgent[] = [];
  for (const { id, name, binaries, acpArgv } of candidates) {
    for (const binary of binaries) {
      const dir = dirs.find(dir => isExecutableFile(resolve(dir, binary)));
      if (!dir) continue;
      found.push({ id, name, binary, path: resolve(dir, binary), acpArgv });
      break;
    }
  }
  return found;
}

interface AgentsMountContext {
  inject(services: string[], callback: (scope: any) => unknown): unknown;
}

export function mountAgents(ctx: AgentsMountContext, mounted: ReadonlyMap<string, string>): void {
  ctx.inject(['webServer'], (scope) => {
    return scope.webServer?.register({
      kind: 'exact',
      path: '/api/dsh-acp-bridge/agents',
      handler: (_req: unknown, res: { writeHead(status: number, headers: Record<string, string>): void; end(body: string): void }) => {
        const agents = candidates.flatMap(({ id, name }) => {
          const provider = mounted.get(id);
          return provider ? [{ id, name, provider }] : [];
        });
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(JSON.stringify({ ok: true, agents }));
      },
    });
  });
}
