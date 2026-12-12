import { ReasoningEffortId } from '@deepseek-ai/dsh-llm';
import { AcpWorkerClient } from './acp-client.js';
import { agyDriver } from './drivers/agy.js';
/**
 * Perform a non-destructive end-to-end health check against the local official `agy` binary:
 * binary lookup -> state directory writability -> ACP handshake -> `session/new` tier & models.
 * Consumes zero model tokens.
 */
export async function runAgyDoctor(opts) {
    const driver = opts?.driver ?? agyDriver;
    const { stateDir, writable: stateDirWritable } = driver.checkStateDirectory();
    let agyPath;
    try {
        agyPath = driver.discoverBinary(opts?.agyPath);
    }
    catch (err) {
        return {
            ok: false,
            stateDir,
            stateDirWritable,
            rawModelCount: 0,
            familyModels: [],
            error: err instanceof Error ? err.message : String(err),
        };
    }
    const agyVersion = await driver.probeVersion(agyPath);
    if (driver.id === 'agy' && !stateDirWritable) {
        return {
            ok: false,
            agyPath,
            agyVersion,
            stateDir,
            stateDirWritable,
            rawModelCount: 0,
            familyModels: [],
            error: `${driver.id} state directory is not writable: ${stateDir}`,
        };
    }
    const client = new AcpWorkerClient({
        agyPath,
        driver,
        startupTimeoutMs: opts?.startupTimeoutMs ?? 20_000,
    });
    try {
        const caps = await client.start();
        const session = await client.createSession({});
        await client.closeSession(session.sessionId);
        const reported = driver.capabilities(caps);
        const entries = driver.listModels(session.availableModels);
        const familyModels = entries.map((e) => ({
            id: e.id,
            name: e.name,
            efforts: [...e.effortToRawModelId.keys()].map((k) => ReasoningEffortId(k)),
            ...(e.defaultEffort ? { defaultEffort: ReasoningEffortId(e.defaultEffort) } : {}),
        }));
        return {
            ok: session.availableModels.length > 0,
            agyPath,
            agyVersion,
            stateDir,
            stateDirWritable,
            protocolVersion: caps.protocolVersion,
            capabilities: {
                image: reported.image,
                loadSession: reported.loadSession,
                systemPromptAppend: reported.systemPromptAppend,
            },
            tier: session.tier,
            rawModelCount: session.availableModels.length,
            familyModels,
            ...(session.availableModels.length === 0
                ? {
                    error: driver.id !== 'agy' ? driver.id + ' returned no models' :
                        'No models returned by `agy acp`. Run `agy login` in your terminal to sign in to your Google AI subscription.',
                }
                : {}),
        };
    }
    catch (err) {
        return {
            ok: false,
            agyPath,
            agyVersion,
            stateDir,
            stateDirWritable,
            rawModelCount: 0,
            familyModels: [],
            error: err instanceof Error ? err.message : String(err),
        };
    }
    finally {
        await client.dispose();
    }
}
//# sourceMappingURL=doctor.js.map