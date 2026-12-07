import z from '@deepseek-ai/schemastery';
import { isVolatile } from '@deepseek-ai/cosmokit';
export const DEFAULT_PROVIDER_ID = 'agy-acp';
export const DEFAULT_PROVIDER_NAME = 'Antigravity (AGY ACP)';
/**
 * Cap advertised DSH `contextWindow` at 500k by default so DSH's visible compaction
 * (`thresholdRatio = 0.8` -> 400k) preempts `agy`'s silent ~500k internal `CHECKPOINT` freeze.
 */
export const DEFAULT_MAX_CONTEXT_WINDOW = 500_000;
/** Shared limit for every local `agy` call: chat, search, subagents and images. */
export const DEFAULT_POOL_SIZE = 2;
export const MAX_POOL_SIZE = 8;
/** Reasoning levels exposed by the Antigravity catalog. */
export const BRIDGE_EFFORT_SLUGS = ['low', 'medium', 'high', 'xhigh'];
export const Config = z.object({
    providerId: z
        .string()
        .default(DEFAULT_PROVIDER_ID)
        .description('Provider route ID registered in DeepSeek Harness (e.g. agy-acp).'),
    /**
     * Which ACP backends to mount next to agy. Each mounted backend registers its
     * own provider route <id>-acp, so agy, codex, claude, … show up side by side
     * in the model picker. Empty means "every ACP agent detected on this machine";
     * listing ids narrows the set; `none` mounts only agy. Catalog discovery for
     * an extra backend is lazy and time-boxed, so a slow or logged-out agent
     * cannot stall boot or the model menu.
     */
    additionalAcpAgents: z
        .array(z.string())
        .default([])
        .description('Extra ACP agents to mount, by discovery id (codex, claude, opencode, …). Empty mounts every detected backend; "none" mounts only agy.'),
    providerName: z
        .string()
        .default(DEFAULT_PROVIDER_NAME)
        .volatile()
        .description('Display name shown in DSH model selectors and settings.'),
    agyPath: z
        .string()
        .default('')
        .volatile()
        .description('Optional explicit path to the official `agy` binary. Leave empty for auto-discovery (~/.local/bin/agy or PATH).'),
    workingDirectory: z
        .string()
        .default('')
        .volatile()
        .description('Optional working directory passed to `agy acp` (leave empty to use an isolated temp directory).'),
    poolSize: z
        .natural()
        .min(1)
        .max(MAX_POOL_SIZE)
        .default(DEFAULT_POOL_SIZE)
        .volatile()
        .description('Global concurrent `agy` call limit shared by the main conversation, deep search, subagents, image understanding and image generation.'),
    defaultModel: z
        .string()
        .default('')
        .volatile()
        .description('Default model family for auxiliary calls (search, image understanding). Leave empty to use the first model discovered from `agy acp`.'),
    defaultEffort: z
        .string()
        .default('medium')
        .volatile()
        .description('Default Antigravity thinking level: low | medium | high | xhigh.'),
    idleMinutes: z
        .natural()
        .min(0)
        .max(1440)
        .default(60)
        .volatile()
        .description('Minutes of inactivity before an idle ACP session is closed (0 = keep warm indefinitely).'),
    batchWindowMs: z
        .natural()
        .min(0)
        .max(500)
        .default(25)
        .volatile()
        .description('Micro-batch window (ms) to coalesce concurrent MCP tool calls into a single DSH parallel batch.'),
    startupTimeoutMs: z
        .natural()
        .min(3000)
        .max(120000)
        .default(30000)
        .volatile()
        .description('Timeout (ms) for `agy acp` startup handshake and `session/new`.'),
    requestTimeoutMs: z
        .natural()
        .min(0)
        .max(3600000)
        .default(0)
        .volatile()
        .description('Optional per-turn prompt timeout in milliseconds (0 = no adapter-imposed timeout; defer to DSH cancellation).'),
    maxToolOutputBytes: z
        .natural()
        .min(0)
        .max(67108864)
        .default(0)
        .volatile()
        .description('Optional UTF-8 byte cap per tool output over the MCP bridge (0 = unlimited).'),
    maxContextWindow: z
        .natural()
        .min(0)
        .max(2097152)
        .default(DEFAULT_MAX_CONTEXT_WINDOW)
        .volatile()
        .description('Effective context window advertised to DSH so DSH compaction runs before `agy` hits its silent ~500k checkpoint (0 = uncapped).'),
    resumeSessions: z
        .boolean()
        .default(true)
        .volatile()
        .description('Attempt lossless ACP `session/load` recovery across worker restarts before falling back to structured transcript replay.'),
    proxy: z
        .string()
        .default('')
        .volatile()
        .description('Optional HTTP(S) proxy for the `agy` child process (e.g. http://127.0.0.1:7890). Empty = direct connection.'),
    searchOverride: z
        .boolean()
        .default(true)
        .volatile()
        .description('Register AGY as the global web search provider and raise tool-web searchTimeoutMs to 300000.'),
    delegationGuide: z
        .boolean()
        .default(true)
        .volatile()
        .description('Inject the subagent delegation guide into the system prompt (suppressed when the main model is Antigravity itself).'),
    registerSubagentTools: z
        .boolean()
        .default(true)
        .volatile()
        .description('Register the dedicated AGY subagent tools (subagent_agy_ui).'),
    readImageAgy: z
        .boolean()
        .default(true)
        .volatile()
        .description('Relay pasted images to AGY vision for text-only main models and register read_image_agy.'),
    agyImageTool: z
        .boolean()
        .default(true)
        .volatile()
        .description('Register agy_image, backed by the official `agy` CLI generate_image tool.'),
    imageModel: z
        .string()
        .default('')
        .volatile()
        .description('Optional model id that drives agy_image. Empty uses defaultModel / the discovered catalog default.'),
    imageEffort: z
        .string()
        .default('')
        .volatile()
        .description('Optional thinking level that drives agy_image (low | medium | high | xhigh). Empty uses defaultEffort.'),
    imageTimeoutMs: z
        .natural()
        .min(30000)
        .max(1800000)
        .default(240000)
        .volatile()
        .description('Overall timeout (ms) for one agy_image CLI run.'),
    imageMaxBytes: z
        .natural()
        .min(1024)
        .max(268435456)
        .default(20971520)
        .volatile()
        .description('Maximum accepted generated image size in bytes (default 20 MiB).'),
    imageOutputDir: z
        .string()
        .default('')
        .volatile()
        .description('Optional directory that generated images are copied into by default.'),
    sessionsEnabled: z
        .boolean()
        .default(true)
        .volatile()
        .description('Bundle the archived-session manager (会话管理 settings section and /archived-sessions routes). It only mounts in profiles that expose the session storage services, and takes effect on the next profile start.'),
    uiEnabled: z
        .boolean()
        .default(true)
        .volatile()
        .description('Bundle the ZCode-style conversation UI (status capsule over the Todo dock, model and permission seats, quota capsule). Takes effect on the next profile start.'),
    quotaEndpoint: z
        .string()
        .default('')
        .volatile()
        .description('GLM Coding Plan endpoint behind GET /api/dsh-zui/quota. Defaults to the BigModel Coding Plan endpoint.'),
    quotaApiKeyRef: z
        .string()
        .default('')
        .volatile()
        .description('Credential reference resolved for the quota route. Empty uses ZAI_CODING_CN_API_KEY.'),
    quotaApiKey: z
        .string()
        .default('')
        .volatile()
        .description('Inline quota API key. Prefer quotaApiKeyRef so the secret stays out of the profile config.'),
    quotaMinIntervalSec: z
        .natural()
        .min(0)
        .max(3600)
        .default(0)
        .volatile()
        .description('Minimum seconds between upstream quota refreshes. 0 keeps the upstream default of 60 seconds (30 minimum).'),
});
export function unwrapVolatileConfig(raw = {}) {
    return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, isVolatile(value) ? value.get() : value]));
}
function text(value) {
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}
function clampNatural(value, fallback, min, max) {
    const n = Number(value ?? fallback);
    if (!Number.isFinite(n))
        return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
}
export function normalizeEffort(value, fallback = 'medium') {
    const raw = text(value)?.toLowerCase();
    return BRIDGE_EFFORT_SLUGS.includes(raw ?? '')
        ? raw
        : fallback;
}
export function resolveBridgeConfig(raw = {}) {
    const plain = unwrapVolatileConfig(raw);
    const providerId = text(plain.providerId) ?? DEFAULT_PROVIDER_ID;
    const providerName = text(plain.providerName) ?? DEFAULT_PROVIDER_NAME;
    const agyPath = text(plain.agyPath);
    const workingDirectory = text(plain.workingDirectory);
    const idleMinutes = Math.max(0, Number(plain.idleMinutes ?? 60));
    const idleTtlMs = Number.isFinite(idleMinutes) ? Math.round(idleMinutes * 60_000) : 3_600_000;
    const batchWindowMs = clampNatural(plain.batchWindowMs, 25, 0, 500);
    const startupTimeoutMs = clampNatural(plain.startupTimeoutMs, 30_000, 3_000, 120_000);
    const requestTimeoutMs = clampNatural(plain.requestTimeoutMs, 0, 0, 3_600_000);
    const maxToolOutputBytesRaw = clampNatural(plain.maxToolOutputBytes, 0, 0, 67_108_864);
    const maxToolOutputBytes = maxToolOutputBytesRaw > 0 ? maxToolOutputBytesRaw : 0;
    const maxContextWindow = clampNatural(plain.maxContextWindow, DEFAULT_MAX_CONTEXT_WINDOW, 0, 2_097_152);
    const proxy = text(plain.proxy);
    const imageTimeoutMs = clampNatural(plain.imageTimeoutMs, 240_000, 30_000, 1_800_000);
    const imageMaxBytes = clampNatural(plain.imageMaxBytes, 20_971_520, 1_024, 268_435_456);
    return {
        providerId,
        providerName,
        additionalAcpAgents: Array.isArray(plain.additionalAcpAgents)
            ? plain.additionalAcpAgents.map((id) => String(id).trim()).filter((id) => id.length > 0)
            : [],
        agyPath,
        workingDirectory,
        poolSize: clampNatural(plain.poolSize, DEFAULT_POOL_SIZE, 1, MAX_POOL_SIZE),
        defaultModel: text(plain.defaultModel),
        defaultEffort: normalizeEffort(plain.defaultEffort),
        idleTtlMs,
        batchWindowMs,
        startupTimeoutMs,
        requestTimeoutMs,
        maxToolOutputBytes,
        maxContextWindow,
        resumeSessions: plain.resumeSessions !== false,
        cacheDir: text(plain.cacheDir),
        proxy,
        searchOverride: plain.searchOverride !== false,
        delegationGuide: plain.delegationGuide !== false,
        registerSubagentTools: plain.registerSubagentTools !== false,
        readImageAgy: plain.readImageAgy !== false,
        agyImageTool: plain.agyImageTool !== false,
        imageModel: text(plain.imageModel),
        imageEffort: text(plain.imageEffort) ? normalizeEffort(plain.imageEffort) : undefined,
        imageTimeoutMs,
        imageMaxBytes,
        imageOutputDir: text(plain.imageOutputDir),
        sessionsEnabled: plain.sessionsEnabled !== false,
        uiEnabled: plain.uiEnabled !== false,
        quota: {
            endpoint: text(plain.quotaEndpoint),
            apiKeyRef: text(plain.quotaApiKeyRef),
            apiKey: text(plain.quotaApiKey),
            minIntervalSec: Number.isFinite(Number(plain.quotaMinIntervalSec)) && Number(plain.quotaMinIntervalSec) > 0
                ? Number(plain.quotaMinIntervalSec)
                : undefined,
        },
    };
}
//# sourceMappingURL=config.js.map