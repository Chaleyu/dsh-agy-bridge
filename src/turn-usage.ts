import type { TokenUsage } from '@deepseek-ai/dsh-llm';
import type { AcpPromptUsage } from './types.js';

export function mapAcpUsageToDsh(usage?: AcpPromptUsage): TokenUsage | undefined {
  if (!usage) return undefined;
  const inputTokens = Math.max(0, Math.round(usage.inputTokens ?? 0));
  const rawOutput = Math.max(0, Math.round(usage.outputTokens ?? 0));
  const cacheReadTokens =
    typeof usage.cachedReadTokens === 'number'
      ? Math.max(0, Math.round(usage.cachedReadTokens))
      : 0;
  const cacheWriteTokens =
    typeof usage.cachedWriteTokens === 'number'
      ? Math.max(0, Math.round(usage.cachedWriteTokens))
      : 0;
  const reasoningTokens =
    typeof usage.thoughtTokens === 'number'
      ? Math.max(0, Math.round(usage.thoughtTokens))
      : undefined;
  const knownPrompt = inputTokens + cacheReadTokens + cacheWriteTokens;
  const rawTotal =
    typeof usage.totalTokens === 'number' ? Math.max(0, Math.round(usage.totalTokens)) : undefined;
  // Preserve @deepseek-ai/dsh-token-meter invariants:
  // `reasoningTokens <= outputTokens` and `totalTokens === knownPrompt + outputTokens`.
  const outputTokens =
    reasoningTokens !== undefined &&
    reasoningTokens > 0 &&
    rawTotal !== undefined &&
    rawTotal === knownPrompt + rawOutput + reasoningTokens
      ? rawOutput + reasoningTokens
      : Math.max(rawOutput, reasoningTokens ?? 0);
  const totalTokens = knownPrompt + outputTokens;

  return {
    inputTokens,
    outputTokens,
    totalTokens,
    cacheReadTokens,
    cacheWriteTokens,
    ...(typeof reasoningTokens === 'number' ? { reasoningTokens } : {}),
  };
}

export const IMPLICIT_CACHE_TTL_MS = 3_300_000;
export const MAX_EMPTY_OUTPUT_RETRIES = 2;

export function mergeContinuationUsage(
  finalUsage: TokenUsage | undefined,
  priorOutputTokens: number,
  priorReasoningTokens: number,
  fallbackUsage: TokenUsage | undefined,
): TokenUsage | undefined {
  if (!finalUsage) {
    if (!fallbackUsage) return undefined;
    if (priorOutputTokens <= fallbackUsage.outputTokens) return fallbackUsage;
    const promptTokens =
      fallbackUsage.inputTokens +
      (fallbackUsage.cacheReadTokens ?? 0) +
      (fallbackUsage.cacheWriteTokens ?? 0);
    const outputTokens = priorOutputTokens;
    const reasoningTokens =
      fallbackUsage.reasoningTokens !== undefined || priorReasoningTokens > 0
        ? Math.min(outputTokens, priorReasoningTokens)
        : undefined;
    return {
      ...fallbackUsage,
      outputTokens,
      totalTokens: promptTokens + outputTokens,
      ...(reasoningTokens !== undefined ? { reasoningTokens } : {}),
    };
  }
  if (priorOutputTokens <= 0 && priorReasoningTokens <= 0) {
    return finalUsage;
  }
  const promptTokens =
    finalUsage.inputTokens +
    (finalUsage.cacheReadTokens ?? 0) +
    (finalUsage.cacheWriteTokens ?? 0);
  const outputTokens = finalUsage.outputTokens + priorOutputTokens;
  const hasReasoning =
    typeof finalUsage.reasoningTokens === 'number' || priorReasoningTokens > 0;
  const reasoningTokens = hasReasoning
    ? Math.min(outputTokens, (finalUsage.reasoningTokens ?? 0) + priorReasoningTokens)
    : undefined;
  return {
    ...finalUsage,
    outputTokens,
    totalTokens: promptTokens + outputTokens,
    ...(reasoningTokens !== undefined ? { reasoningTokens } : {}),
  };
}

export interface InFlightTurnUsageState {
  emittedInput: number;
  emittedOutput: number;
  emittedCacheRead: number;
  emittedCacheWrite: number;
  emittedReasoning: number;
  emittedSteps: number;
  toolBatchCount: number;
  pendingStepUsed?: number;
  lastStepUsed?: number;
  finalStepObservedUsed?: number;
  compactionDetected?: boolean;
  estimatedPrevTotalTokens?: number;
  pendingInputDeltaTokens?: number;
}

export function createInFlightTurnUsageState(): InFlightTurnUsageState {
  return {
    emittedInput: 0,
    emittedOutput: 0,
    emittedCacheRead: 0,
    emittedCacheWrite: 0,
    emittedReasoning: 0,
    emittedSteps: 0,
    toolBatchCount: 0,
  };
}

export function estimatePromptPartsTokens(parts: readonly { type: string; text?: string }[]): number {
  let chars = 0;
  for (const part of parts) {
    if (part.type === 'text' && part.text) {
      chars += part.text.length;
    } else {
      chars += 1024;
    }
  }
  return Math.max(1, Math.ceil(chars / 4));
}

/**
 * Estimate single-step `TokenUsage` for an intermediate tool-calling step (`j < K`)
 * from ACP's real-time `usage_update.used` count (or prompt-delta fallback when omitted)
 * so DSH's context-occupancy meter reflects single-step context pressure while preserving
 * exact end-of-turn cumulative billing and cache-hit ratios.
 */
export function estimateIntermediateStepUsage(opts: {
  stepUsedTokens: number;
  emittedOutputChars: number;
  emittedThoughtChars?: number;
  cachedPromptBaseline: number;
  authoritative?: boolean;
}): { usage: TokenUsage; nextCachedPromptBaseline: number; compacted: boolean } {
  const stepUsed = Math.max(0, Math.round(opts.stepUsedTokens));
  const estOutput =
    stepUsed === 0
      ? 0
      : Math.min(
          Math.floor(stepUsed * 0.25),
          Math.max(1, Math.ceil(Math.max(0, opts.emittedOutputChars) / 4)),
        );
  const thoughtChars = Math.max(0, opts.emittedThoughtChars ?? 0);
  const totalOutChars = Math.max(1, opts.emittedOutputChars);
  const estReasoning =
    thoughtChars > 0 && estOutput > 0
      ? Math.min(estOutput, Math.max(1, Math.round((estOutput * thoughtChars) / totalOutChars)))
      : 0;
  const stepPrompt = Math.max(0, stepUsed - estOutput);
  const baseline = Math.max(0, Math.round(opts.cachedPromptBaseline));

  // Detect mid-session / mid-turn internal `agy` `CHECKPOINT` compaction where prompt size
  // drops sharply (>30% drop from a >=16k baseline): the compacted summary invalidates the
  // old prefix cache on its first step and establishes `stepPrompt` as the new baseline.
  const compacted =
    baseline >= 16_000 && stepPrompt > 0 && stepPrompt < Math.floor(baseline * 0.7);
  const stepCacheRead = compacted ? 0 : Math.min(stepPrompt, baseline);
  const stepInput = stepPrompt - stepCacheRead;
  // When `stepUsedTokens` came from an authoritative `usage_update` frame, anchor directly to
  // `stepPrompt` so any prior heuristic overshoot cannot ratchet `#cachedPromptBaseline` upward.
  const nextCachedPromptBaseline =
    compacted || opts.authoritative ? stepPrompt : Math.max(baseline, stepPrompt);

  return {
    usage: {
      inputTokens: stepInput,
      outputTokens: estOutput,
      totalTokens: stepPrompt + estOutput,
      cacheReadTokens: stepCacheRead,
      cacheWriteTokens: 0,
      ...(opts.emittedThoughtChars !== undefined ? { reasoningTokens: estReasoning } : {}),
    },
    nextCachedPromptBaseline,
    compacted,
  };
}

/**
 * Reconcile ACP's cumulative `session/prompt` end-of-turn usage against intermediate
 * step usages emitted during tool loops so that:
 * 1. Across steps `1..K`, `sum(step.usage)` equals ACP's cumulative turn totals (including cache hit %);
 * 2. Final step `K` reports only step `K`'s single-step prompt size (avoiding `K × context` 100% spikes).
 */
export function reconcileFinalStepUsage(
  rawUsage: AcpPromptUsage | undefined,
  turnState: InFlightTurnUsageState | undefined,
): { usage: TokenUsage | undefined; nextCachedPromptBaseline: number } {
  const full = mapAcpUsageToDsh(rawUsage);
  if (!full) {
    return { usage: undefined, nextCachedPromptBaseline: 0 };
  }

  const fullCacheRead = full.cacheReadTokens ?? 0;
  const fullCacheWrite = full.cacheWriteTokens ?? 0;
  const fullInput = full.inputTokens;
  const fullOutput = full.outputTokens;
  const fullPrompt = fullInput + fullCacheRead + fullCacheWrite;
  const totalSteps = (turnState?.toolBatchCount ?? 0) + 1;

  if (!turnState || totalSteps <= 1) {
    return {
      usage: full,
      nextCachedPromptBaseline: fullPrompt,
    };
  }

  if (turnState.emittedSteps === 0) {
    const targetPrompt =
      turnState.lastStepUsed && turnState.lastStepUsed > 0
        ? Math.min(
            fullPrompt,
            Math.max(0, Math.round(turnState.lastStepUsed - fullOutput / totalSteps)),
          )
        : Math.round(fullPrompt / totalSteps);
    const scale = fullPrompt > 0 ? targetPrompt / fullPrompt : 0;
    const stepCacheRead = Math.round(fullCacheRead * scale);
    const stepCacheWrite = Math.round(fullCacheWrite * scale);
    const stepInput = Math.max(0, targetPrompt - stepCacheRead - stepCacheWrite);
    const stepOutput = Math.round(fullOutput / totalSteps);
    const stepReasoning =
      typeof full.reasoningTokens === 'number'
        ? Math.min(stepOutput, Math.round(full.reasoningTokens / totalSteps))
        : undefined;
    return {
      usage: {
        inputTokens: stepInput,
        outputTokens: stepOutput,
        totalTokens: targetPrompt + stepOutput,
        cacheReadTokens: stepCacheRead,
        cacheWriteTokens: stepCacheWrite,
        ...(stepReasoning !== undefined ? { reasoningTokens: stepReasoning } : {}),
      },
      nextCachedPromptBaseline: targetPrompt,
    };
  }

  const remOutput = Math.max(0, fullOutput - turnState.emittedOutput);
  const finalObservedPrompt =
    turnState.finalStepObservedUsed && turnState.finalStepObservedUsed > 0
      ? Math.max(0, Math.round(turnState.finalStepObservedUsed - remOutput))
      : undefined;

  const emittedPrompt =
    turnState.emittedInput + turnState.emittedCacheRead + turnState.emittedCacheWrite;
  const missedIntermediateSteps = Math.max(0, turnState.toolBatchCount - turnState.emittedSteps);
  let targetPrompt = Math.max(0, fullPrompt - emittedPrompt);
  if (missedIntermediateSteps > 0) {
    targetPrompt =
      turnState.lastStepUsed && turnState.lastStepUsed > 0
        ? Math.min(targetPrompt, Math.round(turnState.lastStepUsed))
        : Math.round(targetPrompt / (missedIntermediateSteps + 1));
  }
  // If `agy` executed a hidden internal `CHECKPOINT` summarization call during the turn,
  // `fullPrompt - emittedPrompt` includes that hidden 500k call even though the post-checkpoint
  // final step ran on a much smaller prompt (`finalObservedPrompt`). Clamp only on genuine
  // checkpoint cliffs so normal sparse-update turns preserve 100% exact cumulative totals.
  const avgEmittedStepPrompt =
    turnState.emittedSteps > 0 ? emittedPrompt / turnState.emittedSteps : 0;
  const checkpointCliff =
    Boolean(turnState.compactionDetected) ||
    (avgEmittedStepPrompt >= 16_000 &&
      finalObservedPrompt !== undefined &&
      finalObservedPrompt > 0 &&
      finalObservedPrompt < Math.floor(avgEmittedStepPrompt * 0.7));
  if (
    checkpointCliff &&
    finalObservedPrompt !== undefined &&
    finalObservedPrompt > 0 &&
    targetPrompt > Math.round(finalObservedPrompt * 1.25)
  ) {
    targetPrompt = finalObservedPrompt;
  }

  let remInput = Math.max(0, fullInput - turnState.emittedInput);
  let remCacheRead = Math.max(0, fullCacheRead - turnState.emittedCacheRead);
  let remCacheWrite = Math.max(0, fullCacheWrite - turnState.emittedCacheWrite);
  const remPromptSum = remInput + remCacheRead + remCacheWrite;

  if (remPromptSum > targetPrompt && remPromptSum > 0) {
    const scale = targetPrompt / remPromptSum;
    remCacheRead = Math.round(remCacheRead * scale);
    remCacheWrite = Math.round(remCacheWrite * scale);
    remInput = Math.max(0, targetPrompt - remCacheRead - remCacheWrite);
  }

  // Prevent final-step `pressureTokens` from collapsing to 0 when intermediate heuristic sub-steps
  // (e.g. split tool dispatches or mid-turn checkpoint resets) already over-emitted cumulative buckets.
  const referenceSingleStepPrompt =
    finalObservedPrompt ??
    (turnState.lastStepUsed && turnState.lastStepUsed > remOutput
      ? Math.round(turnState.lastStepUsed - remOutput)
      : 0);
  if (
    referenceSingleStepPrompt > 0 &&
    remInput + remCacheRead + remCacheWrite < Math.floor(referenceSingleStepPrompt * 0.5)
  ) {
    const cacheReadShare = fullPrompt > 0 ? fullCacheRead / fullPrompt : 0;
    const cacheWriteShare = fullPrompt > 0 ? fullCacheWrite / fullPrompt : 0;
    remCacheRead = Math.round(referenceSingleStepPrompt * cacheReadShare);
    remCacheWrite = Math.round(referenceSingleStepPrompt * cacheWriteShare);
    remInput = Math.max(0, referenceSingleStepPrompt - remCacheRead - remCacheWrite);
  }

  const stepPrompt = remInput + remCacheRead + remCacheWrite;
  const remReasoning =
    typeof full.reasoningTokens === 'number'
      ? Math.min(remOutput, Math.max(0, full.reasoningTokens - turnState.emittedReasoning))
      : turnState.emittedSteps > 0
        ? 0
        : undefined;

  const observedFinalPrompt =
    finalObservedPrompt && finalObservedPrompt > 0
      ? finalObservedPrompt
      : turnState.lastStepUsed && turnState.lastStepUsed > remOutput
        ? Math.max(stepPrompt, Math.round(turnState.lastStepUsed - remOutput))
        : stepPrompt;

  return {
    usage: {
      inputTokens: remInput,
      outputTokens: remOutput,
      totalTokens: stepPrompt + remOutput,
      cacheReadTokens: remCacheRead,
      cacheWriteTokens: remCacheWrite,
      ...(remReasoning !== undefined ? { reasoningTokens: remReasoning } : {}),
    },
    nextCachedPromptBaseline: stepPrompt > 0 || fullCacheRead > 0 ? observedFinalPrompt : 0,
  };
}
