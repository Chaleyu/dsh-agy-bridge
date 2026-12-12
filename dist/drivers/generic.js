import { execFile } from 'node:child_process';
import { accessSync, constants } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { findCodexCli } from '../binary.js';
import { buildCatalogEntries } from '../catalog.js';
export function createGenericAcpDriver(spec) {
    const stateDir = spec.stateDir ?? join(homedir(), '.' + spec.id);
    return {
        id: spec.id,
        clientInfo: { name: 'dsh-acp-bridge', version: spec.pluginVersion },
        tempDirPrefix: 'dsh-acp-bridge-' + spec.id + '-',
        discoverBinary: (explicitPath) => {
            if (explicitPath && explicitPath.trim().length > 0)
                return explicitPath.trim();
            try {
                accessSync(spec.binaryPath, constants.X_OK);
                return spec.binaryPath;
            }
            catch {
                throw new Error(spec.displayName + ' (' + spec.id + ') is not executable at ' + spec.binaryPath);
            }
        },
        sanitizeEnv: (baseEnv, proxy) => {
            const env = { ...(baseEnv ?? process.env) };
            if (spec.id === 'codex' && !env.CODEX_PATH) {
                const cli = findCodexCli(env.PATH ?? '');
                if (cli)
                    env.CODEX_PATH = cli;
            }
            if (proxy && proxy.trim().length > 0) {
                env.HTTPS_PROXY = proxy;
                env.HTTP_PROXY = proxy;
            }
            return env;
        },
        // Third-party ACP servers report failures as ACP errors, not agy banners.
        classifyInBandError: (_chunkText) => undefined,
        isInterruptedNotice: () => false,
        checkStateDirectory: () => {
            try {
                accessSync(stateDir, constants.W_OK);
                return { stateDir, writable: true };
            }
            catch {
                return { stateDir, writable: false };
            }
        },
        probeVersion: (binaryPath, timeoutMs = 4000) => new Promise((resolve) => {
            execFile(binaryPath, ['--version'], { timeout: timeoutMs, killSignal: 'SIGKILL' }, (error, stdout, stderr) => {
                if (error && !stdout && !stderr) {
                    resolve(undefined);
                    return;
                }
                const line = String(stdout || stderr || '')
                    .split(/\r?\n/)
                    .map((part) => part.trim())
                    .find((part) => part.length > 0);
                resolve(line);
            });
        }),
        supportsSessionPerProcess: async () => false,
        acpArgv: (extraArgs = []) => [...spec.argv, ...extraArgs],
        sessionProcessArgs: () => [],
        listModels: (rawModels, observedContextWindows, maxContextWindow) => {
            const entries = buildCatalogEntries(rawModels, observedContextWindows, maxContextWindow);
            if (spec.id === 'codex') {
                for (const entry of entries) {
                    if (/^gpt-\d/i.test(entry.id) && /^\d/.test(entry.name))
                        entry.name = 'GPT-' + entry.name;
                }
            }
            return entries;
        },
        capabilities: (caps) => ({
            protocolVersion: caps.protocolVersion,
            image: caps.image,
            loadSession: caps.loadSession,
            systemPromptAppend: caps.systemPromptAppend,
        }),
    };
}
export function driverForAgent(agent, pluginVersion) {
    return createGenericAcpDriver({
        id: agent.id, displayName: agent.name, binaryPath: agent.path, argv: agent.acpArgv, pluginVersion,
    });
}
//# sourceMappingURL=generic.js.map