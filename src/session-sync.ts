import type { ImageAttachmentRef } from '@deepseek-ai/dsh-attachment';
import type {
  ContentBlock,
  RequestMessage,
  ToolResultMessage,
} from '@deepseek-ai/dsh-llm';
import {
  blocksToPlainText, cleanSystemPromptText, computeHistoryPrefixDigest, extractReplayMetadata,
  extractSystemPrompt, formatHarnessGuidelines, hasMutatedHistoryPrefix, isAmbientContextMessage,
  createHistoryDigest, isDurableMessage, systemMessageText,
} from './session-history.js';
export {
  blocksToPlainText, cleanSystemPromptText, computeHistoryPrefixDigest, extractReplayMetadata,
  extractSystemPrompt, formatHarnessGuidelines, isAmbientContextMessage,
};
import type {
  AcpPromptPart,
  AgyReplayMetadata,
  McpToolResultContentItem,
} from './types.js';

export type ImageBytesLoader = (
  ref: ImageAttachmentRef,
  signal?: AbortSignal,
) => Promise<{ base64: string; mimeType: string } | undefined>;

function appendTextPart(parts: AcpPromptPart[], text: string): void {
  if (!text) return;
  const last = parts[parts.length - 1];
  if (last && last.type === 'text') {
    last.text = `${last.text}\n${text}`;
  } else {
    parts.push({ type: 'text', text });
  }
}

async function appendBlocksWithImages(
  parts: AcpPromptPart[],
  blocks: readonly ContentBlock[],
  loadImage?: ImageBytesLoader,
  signal?: AbortSignal,
): Promise<void> {
  for (const block of blocks) {
    switch (block.type) {
      case 'text':
        if (block.text) appendTextPart(parts, block.text);
        break;
      case 'image': {
        if (block.offloaded || !loadImage) {
          appendTextPart(
            parts,
            `[Image ${block.offloaded ? 'offloaded' : 'reference'}: ${block.attachment.name ?? block.attachment.attachmentId} (${block.attachment.width}x${block.attachment.height})]`,
          );
          break;
        }
        const loaded = await loadImage(block.attachment, signal);
        if (loaded) {
          parts.push({
            type: 'image',
            data: loaded.base64,
            mimeType: loaded.mimeType,
          });
        } else {
          appendTextPart(
            parts,
            `[Image unavailable: ${block.attachment.name ?? block.attachment.attachmentId}]`,
          );
        }
        break;
      }
      case 'file':
        appendTextPart(
          parts,
          `[File: ${block.attachment.name} (${block.attachment.bytes} bytes)]`,
        );
        break;
      case 'tool-call':
        appendTextPart(
          parts,
          `<tool_call id="${block.id}" name="${block.name}">\n${block.arguments}\n</tool_call>`,
        );
        break;
      case 'tool-addition':
        appendTextPart(parts, `[Tool enabled: ${block.toolName}]`);
        break;
      case 'tool-removal':
        appendTextPart(parts, `[Tool disabled: ${block.toolName}]`);
        break;
      case 'reasoning':
        break;
    }
  }
}

/**
 * Convert a DSH `ToolResultMessage`'s blocks (including live images from e.g. `read_image`)
 * plus any mid-turn trailing messages into structured MCP `tools/call` content blocks.
 * Trailing notes are emitted in a separate content item so the tool output itself is never mutated.
 */
export async function buildMcpToolResultContent(opts: {
  content: readonly ContentBlock[];
  trailingNotes?: readonly string[];
  loadImage?: ImageBytesLoader;
  signal?: AbortSignal;
}): Promise<McpToolResultContentItem[]> {
  const items: McpToolResultContentItem[] = [];

  for (const block of opts.content) {
    if (block.type === 'text') {
      const last = items[items.length - 1];
      if (last && last.type === 'text') {
        last.text = block.text ? (last.text ? `${last.text}\n${block.text}` : block.text) : last.text;
      } else {
        items.push({ type: 'text', text: block.text });
      }
      continue;
    }

    if (block.type === 'image') {
      if (!block.offloaded && opts.loadImage) {
        const loaded = await opts.loadImage(block.attachment, opts.signal);
        if (loaded) {
          items.push({
            type: 'image',
            data: loaded.base64,
            mimeType: loaded.mimeType,
          });
          continue;
        }
      }
      const fallback = `[Image ${block.offloaded ? 'offloaded' : 'reference'}: ${block.attachment.name ?? block.attachment.attachmentId} (${block.attachment.width}x${block.attachment.height})]`;
      items.push({ type: 'text', text: fallback });
      continue;
    }

    const serialized = blocksToPlainText([block]);
    if (serialized) {
      items.push({ type: 'text', text: serialized });
    }
  }

  if (items.length === 0) {
    items.push({ type: 'text', text: '' });
  }

  if (opts.trailingNotes && opts.trailingNotes.length > 0) {
    items.push({
      type: 'text',
      text: `<dsh_context_note>\n${opts.trailingNotes.join('\n\n')}\n</dsh_context_note>`,
    });
  }

  return items;
}

/** Convert incremental tail messages into ACP prompt parts, placing ambient snapshots before primary inputs. */
export async function buildIncrementalPromptParts(opts: {
  tailMessages: readonly RequestMessage[];
  priorSystemPrompt?: string;
  loadImage?: ImageBytesLoader;
  signal?: AbortSignal;
}): Promise<AcpPromptPart[]> {
  const parts: AcpPromptPart[] = [];
  let effectiveCleanedSystem = cleanSystemPromptText(opts.priorSystemPrompt);
  let latestTailSystem: string | undefined;

  const primaryUserMessages: RequestMessage[] = [];
  const ambientSnapshots: string[] = [];

  for (const msg of opts.tailMessages) {
    if (msg.role === 'system') {
      latestTailSystem = cleanSystemPromptText(systemMessageText(msg));
      continue;
    }
    if (msg.role === 'developer') {
      const devText = blocksToPlainText(msg.content).trim();
      if (devText) {
        appendTextPart(parts, `<developer_context>\n${devText}\n</developer_context>`);
      }
      continue;
    }
    if (msg.role === 'user') {
      if (isAmbientContextMessage(msg)) {
        const plain = blocksToPlainText(msg.content).trim();
        if (plain) ambientSnapshots.push(plain);
      } else {
        primaryUserMessages.push(msg);
      }
      continue;
    }
    if (msg.role === 'assistant') {
      const asstText = blocksToPlainText(msg.content).trim();
      if (asstText) {
        appendTextPart(parts, `<prior_assistant_turn>\n${asstText}\n</prior_assistant_turn>`);
      }
      continue;
    }
    if (msg.role === 'tool') {
      const toolMsg = msg as ToolResultMessage;
      const out = blocksToPlainText(toolMsg.content);
      appendTextPart(
        parts,
        `<tool_result id="${toolMsg.toolCallId}" status="${toolMsg.isError ? 'error' : 'ok'}">\n${out}\n</tool_result>`,
      );
    }
  }

  if (latestTailSystem !== undefined && latestTailSystem !== effectiveCleanedSystem) {
    effectiveCleanedSystem = latestTailSystem;
    if (latestTailSystem) {
      appendTextPart(
        parts,
        `<workspace_guidelines_update>\n${latestTailSystem}\n</workspace_guidelines_update>`,
      );
    }
  }

  if (ambientSnapshots.length > 0) {
    appendTextPart(parts, `<runtime_context>\n${ambientSnapshots.join('\n\n')}\n</runtime_context>`);
  }

  for (const userMsg of primaryUserMessages) {
    if (primaryUserMessages.length > 1) appendTextPart(parts, '<user_message>');
    await appendBlocksWithImages(parts, userMsg.content, opts.loadImage, opts.signal);
    if (primaryUserMessages.length > 1) appendTextPart(parts, '</user_message>');
  }

  if (parts.length === 0) {
    parts.push({ type: 'text', text: 'Continue.' });
  }
  return parts;
}

/**
 * Antigravity CLI (`agy`) hard-truncates any single `USER_INPUT` step at 192,000 UTF-8 bytes
 * when constructing the upstream model prompt. Keep individual `USER_INPUT` steps safely below it.
 */
export const MAX_USER_INPUT_STEP_BYTES = 176_000;

function sliceUtf8Head(buf: Buffer, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  let end = Math.min(buf.byteLength, maxBytes);
  while (end > 0 && (buf[end]! & 0b1100_0000) === 0b1000_0000) {
    end--;
  }
  return buf.subarray(0, end).toString('utf8');
}

function sliceUtf8Tail(buf: Buffer, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  let start = Math.max(0, buf.byteLength - maxBytes);
  while (start < buf.byteLength && (buf[start]! & 0b1100_0000) === 0b1000_0000) {
    start++;
  }
  return buf.subarray(start).toString('utf8');
}

export function truncateUtf8Middle(text: string, maxBytes: number): string {
  if (maxBytes <= 0) return '';
  const buf = Buffer.from(text, 'utf8');
  if (buf.byteLength <= maxBytes) return text;
  const omitted = buf.byteLength - maxBytes;
  const marker = `\n... [truncated ${omitted} bytes for step budget] ...\n`;
  const markerBytes = Buffer.byteLength(marker, 'utf8');
  if (maxBytes <= markerBytes + 32) {
    return sliceUtf8Tail(buf, maxBytes);
  }
  const keepBytes = maxBytes - markerBytes;
  const headBytes = Math.floor(keepBytes * 0.6);
  const tailBytes = keepBytes - headBytes;
  return sliceUtf8Head(buf, headBytes) + marker + sliceUtf8Tail(buf, tailBytes);
}

/**
 * Build a fresh session prompt. Where native trajectory hydration is unavailable,
 * replay completed turns in order before presenting the current request.
 */
export async function buildInitialTurnPromptParts(opts: {
  messages: readonly RequestMessage[];
  historyMessages?: readonly RequestMessage[];
  systemPrompt?: string;
  bridgeToolNames?: readonly string[] | boolean;
  loadImage?: ImageBytesLoader;
  signal?: AbortSignal;
}): Promise<AcpPromptPart[]> {
  const parts: AcpPromptPart[] = [];
  const effectiveSystem = opts.systemPrompt ?? extractSystemPrompt(opts.messages);
  const guidelines = formatHarnessGuidelines(effectiveSystem, opts.bridgeToolNames ?? false);
  if (guidelines) {
    appendTextPart(parts, guidelines);
  }

  for (const message of opts.historyMessages ?? []) {
    if (message.role === 'system') continue; // the effective system prompt is already above
    const tool = message.role === 'tool'
      ? ` tool_call_id="${message.toolCallId}" status="${message.isError ? 'error' : 'ok'}"`
      : '';
    appendTextPart(parts, `<prior_message role="${message.role}"${tool}>`);
    await appendBlocksWithImages(parts, message.content, opts.loadImage, opts.signal);
    appendTextPart(parts, '</prior_message>');
  }

  const nonSystem = opts.messages.filter((m) => m.role !== 'system');
  if (nonSystem.length === 0) {
    if (parts.length === 0) parts.push({ type: 'text', text: 'Hello.' });
    return parts;
  }

  const currentParts = await buildIncrementalPromptParts({
    tailMessages: nonSystem,
    priorSystemPrompt: effectiveSystem,
    loadImage: opts.loadImage,
    signal: opts.signal,
  });
  parts.push(...currentParts);
  return parts;
}

export interface PendingToolResolution {
  toolCallId: string;
  content: readonly ContentBlock[];
  text: string;
  isError?: boolean;
  trailingNotes?: readonly string[];
}

export type SessionSyncDecision =
  | {
      kind: 'resolve-pending-tools';
      resolutions: PendingToolResolution[];
    }
  | {
      kind: 'warm-incremental';
      tailMessages: RequestMessage[];
      priorSystemPrompt?: string;
    }
  | {
      kind: 'resume-incremental';
      resumeAcpSessionId: string;
      tailMessages: RequestMessage[];
      priorSystemPrompt?: string;
      anchorHadToolCalls?: boolean;
    }
  | {
      kind: 'cold-full-replay';
      reason: string;
    };

/**
 * Deterministic 3-way synchronization state machine between DSH's `options.messages` and an ACP session:
 * 1. `resolve-pending-tools`: settle dispatched MCP tool calls with multimodal content + trailing notes.
 * 2. `warm-incremental` / `resume-incremental`: prefix & toolset unchanged (or aborted tail repairable in-place) -> send only tail additions.
 * 3. `cold-full-replay`: prefix mutated/compacted or no resumable anchor -> open fresh session and hydrate native SQLite trajectory.
 */
export function planSessionSync(opts: {
  messages: readonly RequestMessage[];
  explicitSystem?: string;
  activeAcpSessionId?: string;
  lastSyncedAnchorId?: string;
  lastToolsFingerprint?: string;
  currentToolsFingerprint: string;
  lastHistoryPrefixDigest?: string;
  pendingToolCallIds: ReadonlySet<string>;
  allowResumeFromReplay: boolean;
  dshSessionId?: string;
  purpose?: string;
}, digest = createHistoryDigest(opts.messages, opts.explicitSystem)): SessionSyncDecision {
  const { messages, pendingToolCallIds } = opts;

  // Compaction (`purpose: 'compaction'`): reuse the existing warm (or resumable) ACP session with
  // its full toolset intact so the entire conversation prefix hits Google's KV cache and only the
  // trailing compaction directive is sent incrementally (avoiding cold-replay single-message limits).
  // Even when triggered mid-turn with suspended `pendingToolCallIds`, cancelling the in-flight prompt
  // on the same warm ACP session preserves the exact Conversation ID and full prefix KV cache.
  if (
    opts.purpose === 'compaction' &&
    messages.length >= 2 &&
    messages[messages.length - 1]!.role === 'user'
  ) {
    const directiveMsg = messages[messages.length - 1]!;
    const directiveText = blocksToPlainText(directiveMsg.content).trim();
    const cutoffMsg = messages[messages.length - 2]!;
    const cutoffPlain =
      cutoffMsg.role !== 'system' ? blocksToPlainText(cutoffMsg.content).trim() : '';
    const cutoffSnippet =
      cutoffPlain.length > 200 ? `...${cutoffPlain.slice(-200)}` : cutoffPlain;

    let compAnchorIdx = -1;
    let compAnchorReplay: AgyReplayMetadata | undefined;
    for (let i = messages.length - 2; i >= 0; i--) {
      const meta = extractReplayMetadata(messages[i]!);
      if (meta) {
        if (!opts.activeAcpSessionId || meta.acpSessionId === opts.activeAcpSessionId) {
          compAnchorIdx = i;
          compAnchorReplay = meta;
          break;
        }
      }
    }

    const priorSystemPrompt = extractSystemPrompt(
      messages,
      opts.explicitSystem,
      messages.length - 1,
    );

    if (opts.activeAcpSessionId) {
      const effectiveToolsFp = opts.lastToolsFingerprint ?? compAnchorReplay?.toolsFingerprint;
      const toolsMatch = !effectiveToolsFp || effectiveToolsFp === opts.currentToolsFingerprint;
      const prefixIntact =
        compAnchorIdx < 0 ||
        !compAnchorReplay ||
        !hasMutatedHistoryPrefix(
          digest,
          compAnchorIdx,
          compAnchorReplay.historyPrefixDigest,
          compAnchorReplay.historyPrefixDigest,
        );
      if (toolsMatch && prefixIntact) {
        const hasPendingToolCalls = pendingToolCallIds.size > 0;
        const spansPendingToolResults =
          hasPendingToolCalls &&
          messages
            .slice(0, messages.length - 1)
            .some(
              (m) =>
                m.role === 'tool' &&
                pendingToolCallIds.has((m as ToolResultMessage).toolCallId),
            );
        const hasRetainedTailInSession =
          !spansPendingToolResults &&
          Boolean(
            hasPendingToolCalls ||
              (opts.lastHistoryPrefixDigest &&
                opts.lastHistoryPrefixDigest !== digest(messages.length - 1)),
          );
        const excludedClause = hasPendingToolCalls
          ? 'Exclude any subsequent messages or interrupted tool calls in this session, as newer messages are retained verbatim after the checkpoint.'
          : 'Exclude any subsequent messages in this session, as newer messages are retained verbatim after the checkpoint.';
        const scopePrefix =
          hasRetainedTailInSession && cutoffSnippet
            ? `[Compaction boundary: Condense ONLY the earlier conversation span up through the ${cutoffMsg.role} message ending with ${JSON.stringify(cutoffSnippet)}. ${excludedClause}]\n\n`
            : '';
        const compactionUserMsg: RequestMessage = {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `${scopePrefix}${directiveText}\n\n(Important: Do not invoke any mcp_dsh_* tools; output ONLY the requested Markdown checkpoint text.)`,
            },
          ],
        };
        const unsyncedBeforeDirective =
          compAnchorIdx >= 0 &&
          (spansPendingToolResults ||
            (!hasRetainedTailInSession &&
              !messages[compAnchorIdx]!.content.some((b) => b.type === 'tool-call')))
            ? messages.slice(compAnchorIdx + 1, messages.length - 1)
            : [];
        return {
          kind: 'warm-incremental',
          tailMessages: [...unsyncedBeforeDirective, compactionUserMsg],
          priorSystemPrompt,
        };
      }
    } else if (
      opts.allowResumeFromReplay &&
      compAnchorIdx >= 0 &&
      compAnchorReplay?.acpSessionId &&
      (!compAnchorReplay.dshSessionId || compAnchorReplay.dshSessionId === opts.dshSessionId) &&
      (!compAnchorReplay.toolsFingerprint ||
        compAnchorReplay.toolsFingerprint === opts.currentToolsFingerprint) &&
      !hasMutatedHistoryPrefix(
        digest,
        compAnchorIdx,
        compAnchorReplay.historyPrefixDigest,
        compAnchorReplay.historyPrefixDigest,
      )
    ) {
      const scopePrefix = cutoffSnippet
        ? `[Compaction boundary: Condense ONLY the earlier conversation span up through the ${cutoffMsg.role} message ending with ${JSON.stringify(cutoffSnippet)}. Exclude any subsequent messages in this session, as newer messages are retained verbatim after the checkpoint.]\n\n`
        : '';
      const compactionUserMsg: RequestMessage = {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `${scopePrefix}${directiveText}\n\n(Important: Do not invoke any mcp_dsh_* tools; output ONLY the requested Markdown checkpoint text.)`,
          },
        ],
      };
      return {
        kind: 'resume-incremental',
        resumeAcpSessionId: compAnchorReplay.acpSessionId,
        tailMessages: [compactionUserMsg],
        priorSystemPrompt,
      };
    }
  }

  // 1. Mid-turn suspended MCP tool calls: match dispatched ToolResultMessages by toolCallId
  if (pendingToolCallIds.size > 0 && opts.activeAcpSessionId) {
    const resultByCallId = new Map<string, ToolResultMessage>();
    const trailingNotes: string[] = [];

    // Scan from the last assistant message carrying any of the dispatched pending toolCallIds
    let toolTurnStartIdx = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i]!;
      if (
        msg.role === 'assistant' &&
        msg.content.some((b) => b.type === 'tool-call' && pendingToolCallIds.has(b.id))
      ) {
        toolTurnStartIdx = i;
        break;
      }
    }

    if (toolTurnStartIdx >= 0) {
      for (let i = toolTurnStartIdx + 1; i < messages.length; i++) {
        const msg = messages[i]!;
        if (msg.role === 'tool' && pendingToolCallIds.has(msg.toolCallId)) {
          resultByCallId.set(msg.toolCallId, msg);
        } else if (msg.role === 'developer' || msg.role === 'user') {
          const text = blocksToPlainText(msg.content).trim();
          if (text) trailingNotes.push(text);
        } else if (msg.role === 'system') {
          const priorSys = cleanSystemPromptText(
            extractSystemPrompt(messages, opts.explicitSystem, toolTurnStartIdx),
          );
          const nextSys = cleanSystemPromptText(systemMessageText(msg));
          if (nextSys && nextSys !== priorSys) {
            trailingNotes.push(nextSys);
          }
        }
      }

      if (resultByCallId.size > 0) {
        const toolTurnReplay = extractReplayMetadata(messages[toolTurnStartIdx]!);
        if (
          hasMutatedHistoryPrefix(
            digest,
            toolTurnStartIdx,
            opts.lastHistoryPrefixDigest ?? toolTurnReplay?.historyPrefixDigest,
            toolTurnReplay?.historyPrefixDigest,
          )
        ) {
          return { kind: 'cold-full-replay', reason: 'history-prefix-mutated-or-compacted' };
        }

        const readyIds = [...pendingToolCallIds].filter((id) => resultByCallId.has(id));
        const resolutions: PendingToolResolution[] = readyIds.map((id, idx) => {
          const toolMsg = resultByCallId.get(id)!;
          const isLast = idx === readyIds.length - 1;
          return {
            toolCallId: id,
            content: toolMsg.content,
            text: blocksToPlainText(toolMsg.content),
            isError: toolMsg.isError,
            ...(isLast && trailingNotes.length > 0 ? { trailingNotes } : {}),
          };
        });
        return { kind: 'resolve-pending-tools', resolutions };
      }
    }
    // If DSH aborted/rewound past the pending tool calls, fall through to cold replay
    return { kind: 'cold-full-replay', reason: 'pending-tool-mismatch-or-rewind' };
  }

  // Locate the latest assistant message synced with an ACP session
  let anchorIdx = -1;
  let anchorReplay: AgyReplayMetadata | undefined;

  if (opts.activeAcpSessionId && opts.lastSyncedAnchorId) {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i]!;
      if (isDurableMessage(msg) && msg.id === opts.lastSyncedAnchorId) {
        anchorIdx = i;
        anchorReplay = extractReplayMetadata(msg);
        break;
      }
    }
  }

  if (anchorIdx < 0) {
    for (let i = messages.length - 1; i >= 0; i--) {
      const meta = extractReplayMetadata(messages[i]!);
      if (meta) {
        if (!opts.activeAcpSessionId || meta.acpSessionId === opts.activeAcpSessionId) {
          anchorIdx = i;
          anchorReplay = meta;
          break;
        }
      }
    }
  }

  if (anchorIdx < 0) {
    return { kind: 'cold-full-replay', reason: 'no-prior-synced-anchor' };
  }

  const isWarmSession = Boolean(
    opts.activeAcpSessionId &&
      (!anchorReplay || anchorReplay.acpSessionId === opts.activeAcpSessionId),
  );

  const effectiveToolsFp = isWarmSession
    ? (opts.lastToolsFingerprint ?? anchorReplay?.toolsFingerprint)
    : anchorReplay?.toolsFingerprint;
  const toolsChanged = Boolean(
    effectiveToolsFp && effectiveToolsFp !== opts.currentToolsFingerprint,
  );

  const tailMessages = messages.slice(anchorIdx + 1);
  if (tailMessages.length === 0) {
    return { kind: 'cold-full-replay', reason: 'empty-incremental-tail' };
  }

  const expectedPrefixDigest = isWarmSession
    ? (opts.lastHistoryPrefixDigest ?? anchorReplay?.historyPrefixDigest)
    : anchorReplay?.historyPrefixDigest;
  if (
    hasMutatedHistoryPrefix(
      digest,
      anchorIdx,
      expectedPrefixDigest,
      anchorReplay?.historyPrefixDigest,
    )
  ) {
    return { kind: 'cold-full-replay', reason: 'history-prefix-mutated-or-compacted' };
  }

  const priorSystemPrompt = extractSystemPrompt(messages, opts.explicitSystem, anchorIdx + 1);

  if (isWarmSession && !toolsChanged) {
    return {
      kind: 'warm-incremental',
      tailMessages,
      priorSystemPrompt,
    };
  }

  // Forks carry a parent's dshSessionId and must not mutate the parent's ACP session.
  // Legacy envelopes recorded before dshSessionId existed (undefined) remain resumable.
  // When active tool declarations change mid-session, `resume-incremental` closes the old
  // per-session worker and reloads the same `acpSessionId` with the updated MCP catalog.
  // If a prior tool turn was aborted and a new user turn follows, we still resume the exact same
  // `acpSessionId` after repairing the aborted SQLite tail in-place (preserving KV cache!).
  // Only a crashed mid-tool turn awaiting its own live tool resolution (no new user turn yet)
  // requires rebuilding the trajectory.
  const sameOrLegacyDshSession =
    !anchorReplay?.dshSessionId || anchorReplay.dshSessionId === opts.dshSessionId;
  const resumableAcpSessionId = isWarmSession
    ? opts.activeAcpSessionId
    : opts.allowResumeFromReplay && anchorReplay?.acpSessionId
      ? anchorReplay.acpSessionId
      : undefined;

  const anchorHadToolCalls = messages[anchorIdx]!.content.some(
    (block) => block.type === 'tool-call',
  );
  const tailHasNewUserTurn = tailMessages.some(
    (m) => m.role === 'user' && !isAmbientContextMessage(m),
  );

  if (
    resumableAcpSessionId &&
    sameOrLegacyDshSession &&
    (!anchorHadToolCalls || tailHasNewUserTurn)
  ) {
    return {
      kind: 'resume-incremental',
      resumeAcpSessionId: resumableAcpSessionId,
      tailMessages,
      priorSystemPrompt,
      ...(anchorHadToolCalls ? { anchorHadToolCalls: true } : {}),
    };
  }

  return {
    kind: 'cold-full-replay',
    reason: toolsChanged ? 'tool-declarations-changed' : 'worker-restarted-without-resume',
  };
}

export function splitMessagesForTrajectorySync(messages: readonly RequestMessage[]): {
  hasPriorTurns: boolean;
  historyMessages: RequestMessage[];
  tailMessages: RequestMessage[];
} {
  let splitIdx = messages.length;
  while (splitIdx > 0) {
    const role = messages[splitIdx - 1]!.role;
    if (role === 'assistant' || role === 'tool') break;
    splitIdx--;
  }
  return {
    hasPriorTurns: splitIdx > 0,
    historyMessages: messages.slice(0, splitIdx),
    tailMessages: messages.slice(splitIdx),
  };
}
