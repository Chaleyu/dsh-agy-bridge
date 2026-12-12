import fs from 'node:fs';
import { ToolCallId } from '@deepseek-ai/dsh-llm';
import { SharedTransport } from './acp-transport.js';
import { AsyncEventQueue } from './turn-queue.js';
import { IMPLICIT_CACHE_TTL_MS, MAX_EMPTY_OUTPUT_RETRIES, createInFlightTurnUsageState, estimateIntermediateStepUsage, estimatePromptPartsTokens, mergeContinuationUsage, reconcileFinalStepUsage, } from './turn-usage.js';
import { agyDriver } from './drivers/agy.js';
import { computeToolsFingerprint, } from './mcp-bridge.js';
import { buildIncrementalPromptParts, buildInitialTurnPromptParts, buildMcpToolResultContent, computeHistoryPrefixDigest, extractReplayMetadata, extractSystemPrompt, formatHarnessGuidelines, planSessionSync, } from './session-sync.js';
import { convertDshMessagesToAgySteps, hydrateAgyConversationDb, repairAgyConversationDbTail, resolveAgyConversationDbPath, splitMessagesForTrajectorySync, } from './trajectory-db.js';
async function waitForSqliteWalClear(dbPath, maxWaitMs = 800) {
    const walPath = `${dbPath}-wal`;
    const deadline = Date.now() + maxWaitMs;
    while (fs.existsSync(walPath) && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 25));
    }
}
/** Session-local stream, bridge and replay state. */
export class SessionRuntime {
    id;
    #getConfig;
    #mcpBridge;
    #catalog;
    #loadImage;
    #driver;
    #transport;
    #ownsTransport;
    #onIdle;
    #onModels;
    #client;
    #endpoint;
    #activeAcpSessionId;
    #lastToolsFingerprint;
    #lastHistoryPrefixDigest;
    #cachedPromptBaseline = 0;
    #inFlightPrompt;
    #queue;
    #inFlightTurnUsage;
    #busy = false;
    #lastUsedAt = Date.now();
    #idleTimer;
    #boundKey;
    constructor(opts) {
        this.id = opts.id;
        this.#driver = opts.driver ?? agyDriver;
        this.#onModels = opts.onModels ?? ((models, tier, image) => opts.catalog.update(models, tier, image));
        this.#transport = opts.transport ?? new SharedTransport(this.#driver, (models, image) => this.#onModels(models, models.length ? opts.catalog.tier : undefined, image));
        this.#ownsTransport = !opts.transport;
        this.#onIdle = opts.onIdle;
        this.#getConfig = opts.getConfig;
        this.#mcpBridge = opts.mcpBridge;
        this.#catalog = opts.catalog;
        this.#loadImage = opts.loadImage;
    }
    get busy() {
        return this.#busy;
    }
    get hasPendingToolTurn() {
        return Boolean(this.#inFlightPrompt && (this.#endpoint?.pendingCount ?? 0) > 0);
    }
    get lastUsedAt() {
        return this.#lastUsedAt;
    }
    get boundKey() {
        return this.#boundKey;
    }
    setBoundKey(key) {
        this.#boundKey = key;
    }
    get activeAcpSessionId() {
        return this.#activeAcpSessionId;
    }
    async probeCatalog() {
        const cfg = this.#getConfig();
        const client = await this.#ensureClient(cfg);
        const opened = await this.#transport.createSession(client, cfg, { cwd: cfg.workingDirectory });
        this.#client = opened.client;
        try {
            const caps = opened.client.capabilities;
            this.#onModels(opened.created.availableModels, opened.created.tier, caps.image);
            return caps;
        }
        finally {
            await opened.client.closeSession(opened.created.sessionId);
            this.#scheduleIdleTimer(cfg.idleTtlMs);
        }
    }
    async *streamTurn(options) {
        if (options.signal?.aborted) {
            throw options.signal.reason ?? new Error('Request aborted before start');
        }
        this.#clearIdleTimer();
        this.#busy = true;
        const now = Date.now();
        // Cloud Code implicit prompt caches on warm ACP sessions routinely survive 15–55 minutes.
        // Clearing at 4.5 minutes caused irreversible `uncachedInputTokens` spikes on step 1 of resumed loops.
        if (now - this.#lastUsedAt > IMPLICIT_CACHE_TTL_MS) {
            this.#cachedPromptBaseline = 0;
        }
        this.#lastUsedAt = now;
        const cfg = this.#getConfig();
        const family = options.model?.trim() || cfg.defaultModel || this.#catalog.defaultModelId() || '';
        let targetRawModelId = this.#catalog.resolveRawModelId(family, options.reasoningEffort ?? cfg.defaultEffort);
        const toolsFp = computeToolsFingerprint(options.tools);
        const systemPrompt = extractSystemPrompt(options.messages, options.system);
        try {
            let client = await this.#ensureClient(cfg);
            const pendingIds = this.#endpoint?.getDispatchedCallIds() ?? new Set();
            const syncPlan = planSessionSync({
                messages: options.messages,
                explicitSystem: options.system,
                activeAcpSessionId: this.#activeAcpSessionId,
                lastToolsFingerprint: this.#lastToolsFingerprint,
                currentToolsFingerprint: toolsFp,
                lastHistoryPrefixDigest: this.#lastHistoryPrefixDigest,
                pendingToolCallIds: pendingIds,
                allowResumeFromReplay: cfg.resumeSessions &&
                    !!options.sessionId &&
                    (options.purpose === undefined || options.purpose === 'compaction'),
                dshSessionId: options.sessionId,
                purpose: options.purpose,
            });
            const priorWarmSessionId = this.#activeAcpSessionId;
            if (syncPlan.kind !== 'resolve-pending-tools') {
                const replace = syncPlan.kind !== 'warm-incremental';
                await this.#abortInFlightTurn(replace);
                if (replace || !this.#activeAcpSessionId) {
                    this.#endpoint?.dispose();
                    this.#endpoint = undefined;
                }
            }
            let endpoint = await this.#ensureEndpoint(cfg, options);
            let resumed = false;
            const reloadSessionId = syncPlan.kind === 'resume-incremental'
                ? syncPlan.resumeAcpSessionId
                : syncPlan.kind === 'warm-incremental' && !this.#activeAcpSessionId
                    ? priorWarmSessionId
                    : undefined;
            let resumedAfterClosingToolTail = false;
            if (reloadSessionId && client.capabilities?.loadSession) {
                try {
                    const resumeDbPath = this.#driver.id === 'agy' && resolveAgyConversationDbPath(reloadSessionId);
                    if (resumeDbPath && fs.existsSync(resumeDbPath)) {
                        await waitForSqliteWalClear(resumeDbPath);
                        const repair = repairAgyConversationDbTail({
                            dbPath: resumeDbPath,
                            sessionId: reloadSessionId,
                        });
                        resumedAfterClosingToolTail = repair.appendedClosingStep;
                        if (repair.repaired && repair.remainingSteps === 0) {
                            throw new Error('Repaired session has zero remaining steps');
                        }
                    }
                    await client.loadSession({ sessionId: reloadSessionId, endpoint, cwd: cfg.workingDirectory });
                    this.#activeAcpSessionId = reloadSessionId;
                    resumed = true;
                }
                catch {
                    // Even a timed-out load may have received the URL. Revoke it before trajectory rebuild.
                    endpoint?.dispose();
                    this.#endpoint = undefined;
                    endpoint = await this.#ensureEndpoint(cfg, options);
                }
            }
            const queue = new AsyncEventQueue();
            this.#queue = queue;
            const detachBatch = endpoint?.onNextBatch((calls) => {
                queue.push({ kind: 'tool-batch', calls });
            });
            const callbacks = {
                onThoughtDelta: (text) => queue.push({ kind: 'thought', text }),
                onTextDelta: (text) => queue.push({ kind: 'text', text }),
                onUsageUpdate: (used, size) => {
                    this.#catalog.recordContextWindow(targetRawModelId, size);
                    if (used > 0 && this.#inFlightTurnUsage) {
                        this.#inFlightTurnUsage.pendingStepUsed = used;
                        this.#inFlightTurnUsage.lastStepUsed = used;
                        this.#inFlightTurnUsage.finalStepObservedUsed = used;
                    }
                },
            };
            const onAbort = () => {
                const reason = options.signal?.reason instanceof Error
                    ? options.signal.reason
                    : new Error(String(options.signal?.reason ?? 'Request aborted'));
                if (this.#activeAcpSessionId) {
                    client.cancelPrompt(this.#activeAcpSessionId);
                }
                endpoint?.cancelAllPending(reason.message);
                queue.push({ kind: 'aborted', reason });
            };
            options.signal?.addEventListener('abort', onAbort, { once: true });
            let delivered = false;
            try {
                if (syncPlan.kind === 'resolve-pending-tools' && this.#inFlightPrompt) {
                    client.setStreamCallbacks(this.#activeAcpSessionId, callbacks);
                    let resolvedChars = 0;
                    for (const res of syncPlan.resolutions) {
                        const content = await buildMcpToolResultContent({
                            content: res.content,
                            trailingNotes: res.trailingNotes,
                            loadImage: this.#loadImage,
                            signal: options.signal,
                        });
                        for (const item of content) {
                            resolvedChars += item.type === 'text' ? item.text.length : 1024;
                        }
                        endpoint?.resolveToolCall(res.toolCallId, {
                            content,
                            isError: res.isError,
                        });
                    }
                    if (this.#inFlightTurnUsage) {
                        this.#inFlightTurnUsage.pendingInputDeltaTokens = Math.max(1, Math.ceil(resolvedChars / 4));
                    }
                }
                else {
                    const routingBridgeToolNames = options.purpose !== undefined && !endpoint?.hasTools
                        ? undefined
                        : endpoint?.bridgeToolNames ?? [];
                    let latestAnchorMeta;
                    for (let i = options.messages.length - 1; i >= 0; i--) {
                        const candidate = extractReplayMetadata(options.messages[i]);
                        if (candidate) {
                            latestAnchorMeta = candidate;
                            break;
                        }
                    }
                    const restoreBaselineFromAnchor = (acpSessionId) => {
                        if (this.#cachedPromptBaseline === 0 &&
                            latestAnchorMeta?.acpSessionId === acpSessionId &&
                            typeof latestAnchorMeta.cachedPromptBaseline === 'number' &&
                            latestAnchorMeta.cachedPromptBaseline > 0 &&
                            typeof latestAnchorMeta.baselineUpdatedAt === 'number' &&
                            now - latestAnchorMeta.baselineUpdatedAt <= IMPLICIT_CACHE_TTL_MS) {
                            this.#cachedPromptBaseline = latestAnchorMeta.cachedPromptBaseline;
                        }
                    };
                    let promptParts;
                    if ((syncPlan.kind === 'warm-incremental' && this.#activeAcpSessionId) ||
                        (syncPlan.kind === 'resume-incremental' && resumed && this.#activeAcpSessionId)) {
                        targetRawModelId = this.#resolveModel(options, cfg);
                        await client.setModel(this.#activeAcpSessionId, targetRawModelId);
                        restoreBaselineFromAnchor(this.#activeAcpSessionId);
                        let effectiveTail = syncPlan.tailMessages;
                        if (syncPlan.kind === 'resume-incremental' &&
                            syncPlan.anchorHadToolCalls &&
                            resumedAfterClosingToolTail) {
                            let firstNonTool = 0;
                            while (firstNonTool < effectiveTail.length && effectiveTail[firstNonTool].role === 'tool') {
                                firstNonTool++;
                            }
                            effectiveTail = effectiveTail.slice(firstNonTool);
                        }
                        promptParts = await buildIncrementalPromptParts({
                            tailMessages: effectiveTail,
                            priorSystemPrompt: syncPlan.priorSystemPrompt,
                            loadImage: this.#loadImage,
                            signal: options.signal,
                        });
                        if (resumed && options.purpose !== 'compaction') {
                            const routing = formatHarnessGuidelines(undefined, routingBridgeToolNames ?? false);
                            if (routing)
                                promptParts.unshift({ type: 'text', text: routing });
                        }
                    }
                    else {
                        const opened = await this.#openFreshSession(client, endpoint, options, cfg);
                        targetRawModelId = opened.rawModelId;
                        client = opened.client;
                        const split = splitMessagesForTrajectorySync(options.messages);
                        const freshSessionId = this.#activeAcpSessionId;
                        const dbPath = split.hasPriorTurns && this.#driver.id === 'agy' && client.capabilities?.loadSession
                            ? resolveAgyConversationDbPath(freshSessionId)
                            : undefined;
                        const convertedSteps = dbPath && fs.existsSync(dbPath)
                            ? convertDshMessagesToAgySteps({
                                historyMessages: split.historyMessages,
                                explicitSystem: options.system,
                                tools: options.tools,
                                bridgeToolNames: routingBridgeToolNames ?? false,
                            })
                            : [];
                        if (convertedSteps.length > 0 && dbPath) {
                            await client.closeSession(freshSessionId);
                            this.#clearActiveSessionState();
                            await waitForSqliteWalClear(dbPath);
                            hydrateAgyConversationDb({
                                dbPath,
                                sessionId: freshSessionId,
                                steps: convertedSteps,
                            });
                            await client.loadSession({
                                sessionId: freshSessionId,
                                endpoint,
                                cwd: cfg.workingDirectory,
                            });
                            this.#activeAcpSessionId = freshSessionId;
                            await client.setModel(freshSessionId, targetRawModelId);
                            const priorSystemPrompt = extractSystemPrompt(options.messages, options.system, split.historyMessages.length);
                            promptParts = await buildIncrementalPromptParts({
                                tailMessages: split.tailMessages,
                                priorSystemPrompt,
                                loadImage: this.#loadImage,
                                signal: options.signal,
                            });
                            if (options.purpose !== 'compaction') {
                                const routing = formatHarnessGuidelines(undefined, routingBridgeToolNames ?? false);
                                if (routing)
                                    promptParts.unshift({ type: 'text', text: routing });
                            }
                        }
                        else {
                            promptParts = await buildInitialTurnPromptParts({
                                historyMessages: split.historyMessages,
                                messages: split.tailMessages,
                                systemPrompt,
                                bridgeToolNames: routingBridgeToolNames,
                                loadImage: this.#loadImage,
                                signal: options.signal,
                            });
                        }
                    }
                    const turnUsage = createInFlightTurnUsageState();
                    turnUsage.estimatedPrevTotalTokens = this.#cachedPromptBaseline;
                    turnUsage.pendingInputDeltaTokens = estimatePromptPartsTokens(promptParts);
                    this.#inFlightTurnUsage = turnUsage;
                    if (options.signal?.aborted)
                        throw options.signal.reason;
                    client.setStreamCallbacks(this.#activeAcpSessionId, callbacks);
                    const promptPromise = client.prompt(this.#activeAcpSessionId, promptParts, cfg.requestTimeoutMs > 0 ? cfg.requestTimeoutMs : undefined);
                    this.#trackPrompt(promptPromise);
                }
                // Stream events out as DSH StreamChunks
                let nextBlockIndex = 0;
                let stepOutputChars = 0;
                let stepThoughtChars = 0;
                let hasVisibleText = false;
                let pendingLeadingWhitespace = '';
                let emptyOutputRetries = 0;
                let accumulatedRetryOutputTokens = 0;
                let accumulatedRetryReasoningTokens = 0;
                let lastEmptyAttemptUsage;
                let openBlock;
                const closeOpenBlock = () => {
                    if (!openBlock)
                        return undefined;
                    const chunk = {
                        type: 'block-end',
                        index: openBlock.index,
                        block: openBlock.type === 'reasoning'
                            ? { type: 'reasoning', text: openBlock.text }
                            : { type: 'text', text: openBlock.text },
                    };
                    openBlock = undefined;
                    return chunk;
                };
                const buildReplayEnvelope = () => {
                    const historyPrefixDigest = computeHistoryPrefixDigest(options.messages, options.messages.length, options.system);
                    const meta = {
                        version: 1,
                        dshSessionId: options.sessionId,
                        acpSessionId: this.#activeAcpSessionId ?? '',
                        rawModelId: targetRawModelId,
                        syncedMessageCount: options.messages.length + 1,
                        toolsFingerprint: toolsFp,
                        historyPrefixDigest,
                        ...(this.#cachedPromptBaseline > 0
                            ? {
                                cachedPromptBaseline: this.#cachedPromptBaseline,
                                baselineUpdatedAt: Date.now(),
                            }
                            : {}),
                    };
                    this.#lastToolsFingerprint = toolsFp;
                    this.#lastHistoryPrefixDigest = historyPrefixDigest;
                    return { response: meta };
                };
                while (true) {
                    const step = await queue.next();
                    if (step.done) {
                        options.signal?.throwIfAborted();
                        break;
                    }
                    const ev = step.value;
                    if (ev.kind === 'thought') {
                        if (!hasVisibleText)
                            pendingLeadingWhitespace = '';
                        if (openBlock && openBlock.type !== 'reasoning') {
                            yield closeOpenBlock();
                        }
                        if (!openBlock) {
                            openBlock = { index: nextBlockIndex++, type: 'reasoning', text: '' };
                            yield { type: 'block-start', index: openBlock.index, blockType: 'reasoning' };
                        }
                        openBlock.text += ev.text;
                        stepOutputChars += ev.text.length;
                        stepThoughtChars += ev.text.length;
                        yield { type: 'reasoning-delta', index: openBlock.index, text: ev.text };
                        continue;
                    }
                    if (ev.kind === 'text') {
                        if (!hasVisibleText) {
                            if (ev.text.trim().length === 0) {
                                pendingLeadingWhitespace += ev.text;
                                continue;
                            }
                            hasVisibleText = true;
                        }
                        const textChunk = pendingLeadingWhitespace.length > 0
                            ? pendingLeadingWhitespace + ev.text
                            : ev.text;
                        pendingLeadingWhitespace = '';
                        if (openBlock && openBlock.type !== 'text') {
                            yield closeOpenBlock();
                        }
                        if (!openBlock) {
                            openBlock = { index: nextBlockIndex++, type: 'text', text: '' };
                            yield { type: 'block-start', index: openBlock.index, blockType: 'text' };
                        }
                        openBlock.text += textChunk;
                        stepOutputChars += textChunk.length;
                        yield { type: 'text-delta', index: openBlock.index, text: textChunk };
                        continue;
                    }
                    if (ev.kind === 'tool-batch') {
                        pendingLeadingWhitespace = '';
                        const closed = closeOpenBlock();
                        if (closed)
                            yield closed;
                        for (const call of ev.calls) {
                            const idx = nextBlockIndex++;
                            const callId = ToolCallId(call.toolCallId);
                            stepOutputChars += call.toolName.length + call.argumentsJson.length;
                            yield { type: 'block-start', index: idx, blockType: 'tool-call' };
                            yield {
                                type: 'tool-call-delta',
                                index: idx,
                                id: callId,
                                name: call.toolName,
                                argumentsDelta: call.argumentsJson,
                            };
                            yield {
                                type: 'block-end',
                                index: idx,
                                block: {
                                    type: 'tool-call',
                                    id: callId,
                                    name: call.toolName,
                                    arguments: call.argumentsJson,
                                },
                            };
                        }
                        const turnUsage = this.#inFlightTurnUsage;
                        if (turnUsage) {
                            turnUsage.toolBatchCount += 1;
                            const estOutTokens = Math.max(1, Math.ceil(stepOutputChars / 4));
                            const fallbackStepUsed = (turnUsage.estimatedPrevTotalTokens ?? this.#cachedPromptBaseline) +
                                (turnUsage.pendingInputDeltaTokens ?? 1) +
                                estOutTokens;
                            const hasAuthoritativeUsed = turnUsage.pendingStepUsed !== undefined && turnUsage.pendingStepUsed > 0;
                            const stepUsed = hasAuthoritativeUsed
                                ? turnUsage.pendingStepUsed
                                : fallbackStepUsed;
                            turnUsage.pendingStepUsed = undefined;
                            turnUsage.finalStepObservedUsed = undefined;
                            turnUsage.pendingInputDeltaTokens = 0;
                            if (stepUsed > 0) {
                                const { usage: stepUsage, nextCachedPromptBaseline, compacted } = estimateIntermediateStepUsage({
                                    stepUsedTokens: stepUsed,
                                    emittedOutputChars: stepOutputChars,
                                    emittedThoughtChars: stepThoughtChars,
                                    cachedPromptBaseline: this.#cachedPromptBaseline,
                                    authoritative: hasAuthoritativeUsed,
                                });
                                if (compacted) {
                                    turnUsage.compactionDetected = true;
                                }
                                this.#cachedPromptBaseline = nextCachedPromptBaseline;
                                const stepPromptTokens = stepUsage.inputTokens +
                                    (stepUsage.cacheReadTokens ?? 0) +
                                    (stepUsage.cacheWriteTokens ?? 0);
                                const visibleOutTokens = Math.max(0, stepUsage.outputTokens - (stepUsage.reasoningTokens ?? 0));
                                // Reasoning (`thought`) tokens are not re-injected verbatim as raw prompt text
                                // on subsequent steps; exclude them so fallback steps never drift upward.
                                turnUsage.estimatedPrevTotalTokens = stepPromptTokens + visibleOutTokens;
                                turnUsage.lastStepUsed = stepUsed;
                                turnUsage.emittedInput += stepUsage.inputTokens;
                                turnUsage.emittedOutput += stepUsage.outputTokens;
                                turnUsage.emittedCacheRead += stepUsage.cacheReadTokens ?? 0;
                                turnUsage.emittedCacheWrite += stepUsage.cacheWriteTokens ?? 0;
                                turnUsage.emittedReasoning += stepUsage.reasoningTokens ?? 0;
                                turnUsage.emittedSteps += 1;
                                yield { type: 'usage', usage: stepUsage };
                            }
                        }
                        delivered = true;
                        yield {
                            type: 'finish',
                            reason: { kind: 'tool-calls' },
                            replayState: buildReplayEnvelope(),
                        };
                        queue.close();
                        break;
                    }
                    if (ev.kind === 'prompt-done') {
                        const turnUsage = this.#inFlightTurnUsage;
                        this.#inFlightTurnUsage = undefined;
                        this.#inFlightPrompt = undefined;
                        const closed = closeOpenBlock();
                        if (closed)
                            yield closed;
                        const { usage, nextCachedPromptBaseline } = reconcileFinalStepUsage(ev.response.usage, turnUsage);
                        if (usage) {
                            this.#cachedPromptBaseline = nextCachedPromptBaseline;
                        }
                        // Upstream Gemini occasionally concludes a heavy multi-step tool loop with reasoning
                        // followed only by "\n" or "" (`stopReason: 'end_turn'`). `agy`'s built-in empty-output
                        // check only catches zero-length strings, letting "\n" slip through and swallowing the
                        // user-visible reply. Automatically nudge the exact same warm ACP session to emit the
                        // actual final answer before closing the turn.
                        const canContinueEmptyOutput = !hasVisibleText &&
                            ev.response.stopReason !== 'max_tokens' &&
                            ev.response.stopReason !== 'cancelled' &&
                            emptyOutputRetries < MAX_EMPTY_OUTPUT_RETRIES &&
                            !options.signal?.aborted &&
                            Boolean(this.#activeAcpSessionId) &&
                            client.alive;
                        if (canContinueEmptyOutput) {
                            pendingLeadingWhitespace = '';
                            if (usage) {
                                accumulatedRetryOutputTokens += usage.outputTokens;
                                accumulatedRetryReasoningTokens += usage.reasoningTokens ?? 0;
                                lastEmptyAttemptUsage = usage;
                            }
                            emptyOutputRetries += 1;
                            stepOutputChars = 0;
                            stepThoughtChars = 0;
                            const continuationParts = [
                                {
                                    type: 'text',
                                    text: 'Your previous response contained no visible text output (empty or whitespace only). Provide your complete response directly now without repeating completed tool calls.',
                                },
                            ];
                            const retryTurnUsage = createInFlightTurnUsageState();
                            retryTurnUsage.estimatedPrevTotalTokens = this.#cachedPromptBaseline;
                            retryTurnUsage.pendingInputDeltaTokens = estimatePromptPartsTokens(continuationParts);
                            this.#inFlightTurnUsage = retryTurnUsage;
                            const retryPromise = client.prompt(this.#activeAcpSessionId, continuationParts, cfg.requestTimeoutMs > 0 ? cfg.requestTimeoutMs : undefined);
                            this.#trackPrompt(retryPromise);
                            continue;
                        }
                        pendingLeadingWhitespace = '';
                        const finalUsage = mergeContinuationUsage(usage, accumulatedRetryOutputTokens, accumulatedRetryReasoningTokens, lastEmptyAttemptUsage);
                        if (finalUsage) {
                            yield { type: 'usage', usage: finalUsage };
                        }
                        const stopReason = ev.response.stopReason === 'max_tokens'
                            ? { kind: 'max-tokens' }
                            : { kind: 'stop' };
                        delivered = true;
                        yield {
                            type: 'finish',
                            reason: stopReason,
                            replayState: buildReplayEnvelope(),
                        };
                        queue.close();
                        break;
                    }
                    if (ev.kind === 'aborted') {
                        this.#inFlightTurnUsage = undefined;
                        // Preserve #inFlightPrompt so finally -> #abortInFlightTurn() awaits the cancelled
                        // session/prompt flush before closing the session and releasing SQLite locks.
                        queue.close();
                        throw ev.reason;
                    }
                    if (ev.kind === 'error') {
                        this.#inFlightTurnUsage = undefined;
                        this.#inFlightPrompt = undefined;
                        queue.close();
                        throw ev.error;
                    }
                }
            }
            finally {
                options.signal?.removeEventListener('abort', onAbort);
                detachBatch?.();
                this.#queue = undefined;
                queue.close();
                if (this.#activeAcpSessionId)
                    client.setStreamCallbacks(this.#activeAcpSessionId);
                if (!delivered || options.purpose === 'compaction') {
                    endpoint?.dispose();
                    this.#endpoint = undefined;
                    await this.#abortInFlightTurn(true);
                }
            }
        }
        finally {
            this.#busy = false;
            this.#lastUsedAt = Date.now();
            this.#scheduleIdleTimer(cfg.idleTtlMs);
        }
    }
    /**
     * Run one auxiliary text/vision turn (search, image understanding) on a
     * fresh ACP session over the same warm transport. The caller (AgyWorkerPool)
     * owns the global concurrency slot, so this never bypasses the queue.
     */
    async runAuxTurn(opts) {
        if (opts.signal?.aborted) {
            throw opts.signal.reason ?? new Error('Request aborted before start');
        }
        const cfg = this.#getConfig();
        let client = await this.#ensureClient(cfg);
        const opened = await this.#transport.createSession(client, cfg, {
            cwd: cfg.workingDirectory,
            enabledTools: opts.builtinTools ?? [],
            ...((opts.allowedBuiltinTools ?? opts.builtinTools)
                ? { allowedBuiltinTools: opts.allowedBuiltinTools ?? opts.builtinTools }
                : {}),
        });
        client = opened.client;
        const created = opened.created;
        try {
            this.#client = client;
            await this.#selectModel(client, created, opts, cfg);
            const text = [];
            const onAbort = () => client.cancelPrompt(created.sessionId);
            opts.signal?.addEventListener('abort', onAbort, { once: true });
            client.setStreamCallbacks(created.sessionId, {
                onTextDelta: (delta) => text.push(delta),
                // Reasoning is intentionally not surfaced: auxiliary turn callers want
                // the final answer text only, but keeping the callback avoids a warning.
                onThoughtDelta: () => undefined,
            });
            try {
                opts.signal?.throwIfAborted();
                await client.prompt(created.sessionId, opts.parts, opts.timeoutMs ?? (cfg.requestTimeoutMs > 0 ? cfg.requestTimeoutMs : undefined));
            }
            finally {
                opts.signal?.removeEventListener('abort', onAbort);
                client.setStreamCallbacks(created.sessionId);
            }
            if (opts.signal?.aborted) {
                throw opts.signal.reason ?? new Error('Request aborted');
            }
            const output = text.join('').trim();
            if (!output) {
                throw new Error(cfg.providerName + ' returned no text for the auxiliary request');
            }
            return output;
        }
        finally {
            await client.closeSession(created.sessionId);
        }
    }
    async dispose() {
        this.#clearIdleTimer();
        this.#queue?.close();
        this.#queue = undefined;
        this.#endpoint?.dispose();
        this.#endpoint = undefined;
        this.#inFlightTurnUsage = undefined;
        this.#inFlightPrompt = undefined;
        const sessionId = this.#activeAcpSessionId;
        this.#clearActiveSessionState();
        const client = this.#client;
        this.#client = undefined;
        if (sessionId)
            await client?.closeSession(sessionId);
        if (this.#ownsTransport)
            await this.#transport.dispose();
    }
    async #ensureClient(cfg) {
        const client = await this.#transport.get(cfg);
        if (client !== this.#client) {
            this.#endpoint?.dispose();
            this.#endpoint = undefined;
            this.#clearActiveSessionState();
            this.#inFlightPrompt = undefined;
            this.#inFlightTurnUsage = undefined;
            this.#client = client;
        }
        return client;
    }
    async #ensureEndpoint(cfg, options) {
        if (!this.#endpoint && !options.tools?.some((tool) => !tool.deferLoading))
            return;
        this.#endpoint ??= await this.#mcpBridge.createSessionEndpoint({
            maxToolOutputBytes: cfg.maxToolOutputBytes,
            batchWindowMs: cfg.batchWindowMs,
        });
        this.#endpoint.setTools(options.tools);
        return this.#endpoint;
    }
    async #openFreshSession(client, endpoint, options, cfg) {
        if (this.#activeAcpSessionId) {
            await client.closeSession(this.#activeAcpSessionId);
            this.#clearActiveSessionState();
        }
        const opened = await this.#transport.createSession(client, cfg, {
            endpoint,
            cwd: cfg.workingDirectory,
        });
        client = opened.client;
        const created = opened.created;
        this.#activeAcpSessionId = created.sessionId;
        this.#client = client;
        const rawModelId = await this.#selectModel(client, created, options, cfg);
        return { rawModelId, client };
    }
    async #selectModel(client, created, options, cfg) {
        const { availableModels, sessionId, tier } = created;
        this.#onModels(availableModels, tier, client.capabilities?.image === true);
        const rawId = this.#resolveModel(options, cfg, availableModels);
        await client.setModel(sessionId, rawId);
        return rawId;
    }
    #resolveModel(options, cfg, availableModels = this.#catalog.snapshot?.rawModels ?? []) {
        const family = options.model?.trim() || cfg.defaultModel || this.#catalog.defaultModelId();
        if (!family || !availableModels.length)
            throw new Error(cfg.providerName + ' returned no models');
        const rawId = this.#catalog.resolveRawModelId(family, options.reasoningEffort ?? cfg.defaultEffort);
        if (!availableModels.some(model => model.modelId === rawId)) {
            throw new Error(`Model '${rawId}' is unavailable on ${cfg.providerName}. Available: ${availableModels.map(m => m.modelId).join(', ')}`);
        }
        return rawId;
    }
    async #abortInFlightTurn(closeExistingSession) {
        let settledInTime = true;
        const inFlight = this.#inFlightPrompt;
        if (inFlight && this.#activeAcpSessionId && this.#client?.alive) {
            settledInTime = false;
            // Signal session/cancel BEFORE rejecting suspended MCP calls so `agy` exits with
            // `stopReason: 'cancelled'` instead of triggering an extra LLM retry round-trip.
            this.#client.cancelPrompt(this.#activeAcpSessionId);
            this.#endpoint?.cancelAllPending('Turn superseded');
            let timer;
            const settled = () => { settledInTime = true; };
            await Promise.race([
                inFlight.then(settled, settled),
                new Promise(resolve => {
                    timer = setTimeout(resolve, 5_000);
                    timer.unref?.();
                }),
            ]);
            clearTimeout(timer);
        }
        else {
            this.#endpoint?.cancelAllPending('Turn superseded');
        }
        this.#inFlightTurnUsage = undefined;
        this.#inFlightPrompt = undefined;
        if (closeExistingSession || !settledInTime) {
            if (this.#activeAcpSessionId && this.#client?.alive) {
                await this.#client.closeSession(this.#activeAcpSessionId);
            }
            this.#clearActiveSessionState();
        }
    }
    #clearActiveSessionState() {
        this.#activeAcpSessionId = undefined;
        this.#lastToolsFingerprint = undefined;
        this.#lastHistoryPrefixDigest = undefined;
        this.#cachedPromptBaseline = 0;
    }
    #trackPrompt(prompt) {
        this.#inFlightPrompt = prompt;
        const finish = (event) => {
            if (this.#inFlightPrompt !== prompt)
                return;
            this.#inFlightPrompt = undefined;
            this.#queue?.push(event);
        };
        prompt.then(response => finish({ kind: 'prompt-done', response }), error => finish({ kind: 'error', error: error instanceof Error ? error : new Error(String(error)) }));
    }
    #scheduleIdleTimer(idleTtlMs) {
        this.#clearIdleTimer();
        if (idleTtlMs <= 0 || !this.#client)
            return;
        this.#idleTimer = setTimeout(() => {
            if (this.#busy || this.#onIdle?.() === false)
                this.#scheduleIdleTimer(idleTtlMs);
            else
                void this.dispose();
        }, idleTtlMs);
        this.#idleTimer.unref?.();
    }
    #clearIdleTimer() {
        if (this.#idleTimer) {
            clearTimeout(this.#idleTimer);
            this.#idleTimer = undefined;
        }
    }
}
//# sourceMappingURL=session-runtime.js.map