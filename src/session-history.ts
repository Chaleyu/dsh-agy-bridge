import crypto from 'node:crypto';
import type { AssistantMessage, ContentBlock, Message, RequestMessage, ToolResultMessage } from '@deepseek-ai/dsh-llm';
import { stripDelegationGuide } from './guide-marker.js';
import type { AgyReplayMetadata } from './types.js';

export function isDurableMessage(msg: RequestMessage): msg is Message {
  return typeof (msg as { id?: unknown }).id === 'string';
}

export function extractReplayMetadata(msg: RequestMessage): AgyReplayMetadata | undefined {
  if (msg.role !== 'assistant' || !isDurableMessage(msg)) return undefined;
  const replay = (msg as AssistantMessage).source?.replayState as
    | { response?: unknown }
    | undefined;
  const raw = replay?.response;
  if (!raw || typeof raw !== 'object') return undefined;
  const candidate = raw as Partial<AgyReplayMetadata>;
  if (candidate.version !== 1 || typeof candidate.acpSessionId !== 'string') return undefined;
  return candidate as AgyReplayMetadata;
}

const THIRD_PARTY_PERSONA_LINE_RE =
  /^You are an? (?:AI|coding) (?:agent|assistant) powered by [^\n]+\.?\s*$/gim;

export function cleanSystemPromptText(rawSystemPrompt: string | undefined): string {
  return (rawSystemPrompt ?? '')
    .replace(THIRD_PARTY_PERSONA_LINE_RE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function systemMessageText(msg: RequestMessage): string {
  return msg.content
    .filter((b): b is Extract<ContentBlock, { type: 'text' }> => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
}

export function extractSystemPrompt(
  messages: readonly RequestMessage[],
  explicitSystem?: string,
  endExclusive = messages.length,
): string | undefined {
  const parts: string[] = [];
  if (explicitSystem?.trim()) {
    parts.push(explicitSystem.trim());
  }
  const limit = Math.max(0, Math.min(endExclusive, messages.length));
  let latestSystemText: string | undefined;
  for (let i = 0; i < limit; i++) {
    const msg = messages[i]!;
    if (msg.role !== 'system') continue;
    latestSystemText = systemMessageText(msg);
  }
  if (latestSystemText) {
    parts.push(latestSystemText);
  }
  return parts.length > 0 ? stripDelegationGuide(parts.join('\n\n')) : undefined;
}

export function formatHarnessGuidelines(
  rawSystemPrompt: string | undefined,
  bridgeToolNames: readonly string[] | boolean,
): string | undefined {
  const cleaned = cleanSystemPromptText(rawSystemPrompt);

  const sections: string[] = [];
  if (bridgeToolNames !== false) {
    const names = bridgeToolNames === true ? undefined : bridgeToolNames;
    const routing = [
      'Use only tools mounted by the DSH MCP server for this request. Do not call tools on ambient MCP servers, even when their names match.',
    ];
    if (names?.length === 0) {
      routing.push(
        'No DSH tools are available for this request. Do not generate Antigravity Artifacts under `brain/`; respond directly.',
      );
    } else if (names) {
      routing.push(
        `Direct calls available in this request: ${names.map((name) => `mcp_dsh_${name}`).join(', ')}.`,
      );
      routing.push(
        'If a listed tool runs a program with a DSH SDK, invoke that entry point directly. Inside the program, use the exact DSH tool names in the supplied SDK without the outer mcp_dsh_ prefix.',
      );
      routing.push(
        'Do not generate Antigravity Artifacts under `brain/`; respond directly or use the `mcp_dsh_*` tools.',
      );
    } else {
      routing.push(
        'Invoke the advertised mcp_dsh_<tool_name> directly. Do not generate Antigravity Artifacts under `brain/`; respond directly or use the `mcp_dsh_*` tools.',
      );
    }
    sections.push(routing.join(' '));
  }
  if (cleaned) {
    sections.push(cleaned);
  }
  if (sections.length === 0) return undefined;
  return `<workspace_guidelines>\n${sections.join('\n\n')}\n</workspace_guidelines>`;
}

const AMBIENT_SOURCE_KINDS = new Set([
  'runtime-context',
  'time-context',
  'skill-catalog',
  'agent-instructions',
  'user-approval',
  'model-selection',
  'working-directory',
  'plan-mode',
  'ptc-mode',
]);

export function isAmbientContextMessage(msg: RequestMessage): boolean {
  if (msg.role !== 'user') return false;
  if (msg.content.some((b) => b.type === 'image' || b.type === 'file')) return false;
  const src = (msg as { source?: { kind?: unknown; form?: unknown; slot?: unknown } }).source;
  if (src && typeof src === 'object' && typeof src.kind === 'string') {
    if (AMBIENT_SOURCE_KINDS.has(src.kind)) return true;
    if (src.form === 'snapshot' || src.form === 'catalog' || src.form === 'instructions') {
      return true;
    }
    if (src.kind === 'context-composition' && src.slot === 'background') {
      return true;
    }
    return false;
  }
  const trimmed = blocksToPlainText(msg.content).trimStart();
  return trimmed.startsWith('<system-reminder>');
}

export function blocksToPlainText(blocks: readonly ContentBlock[]): string {
  const pieces: string[] = [];
  for (const block of blocks) {
    switch (block.type) {
      case 'text':
        if (block.text) pieces.push(block.text);
        break;
      case 'image':
        pieces.push(
          `[Image ${block.offloaded ? 'offloaded' : 'attached'}: ${block.attachment.name ?? block.attachment.attachmentId} (${block.attachment.width}x${block.attachment.height})]`,
        );
        break;
      case 'file':
        pieces.push(
          `[File attached: ${block.attachment.name} (${block.attachment.bytes} bytes)]`,
        );
        break;
      case 'tool-call':
        pieces.push(
          `<tool_call id="${block.id}" name="${block.name}">${block.arguments}</tool_call>`,
        );
        break;
      case 'tool-addition':
        pieces.push(`[Tool activated: ${block.toolName}]`);
        break;
      case 'tool-removal':
        pieces.push(`[Tool deactivated: ${block.toolName}]`);
        break;
      case 'reasoning':
        break;
    }
  }
  return pieces.join('\n');
}

function appendHashedField(hash: crypto.Hash, tag: string, value: string): void {
  hash.update(tag);
  hash.update('\0');
  hash.update(String(Buffer.byteLength(value, 'utf8')));
  hash.update('\0');
  hash.update(value);
  hash.update('\0');
}

export function computeHistoryPrefixDigest(
  messages: readonly RequestMessage[],
  endExclusive = messages.length,
  explicitSystem?: string,
): string {
  return createHistoryDigest(messages, explicitSystem)(endExclusive);
}

export function createHistoryDigest(messages: readonly RequestMessage[], explicitSystem?: string) {
  let cursor = 0;
  const hash = crypto.createHash('sha256');

  const cleanedExplicit = cleanSystemPromptText(explicitSystem);
  if (cleanedExplicit) {
    appendHashedField(hash, 'explicit-system', cleanedExplicit);
  }

  return (endExclusive: number) => {
    const limit = Math.max(0, Math.min(endExclusive, messages.length));
    if (limit < cursor) return computeHistoryPrefixDigest(messages, limit, explicitSystem);
    for (let i = cursor; i < limit; i++) {
      const msg = messages[i]!;

      if (msg.role === 'system') {
        const cleaned = cleanSystemPromptText(systemMessageText(msg));
        if (cleaned) {
          appendHashedField(hash, 'system', cleaned);
        }
        continue;
      }

      if (msg.role === 'developer') {
        const plain = blocksToPlainText(msg.content).trim();
        if (plain) {
          appendHashedField(hash, 'developer', plain);
        }
        continue;
      }

      if (msg.role === 'user') {
        const plain = blocksToPlainText(msg.content).trim();
        if (!plain) continue;
        appendHashedField(hash, 'user', plain);
        continue;
      }

      if (msg.role === 'assistant') {
        const plain = blocksToPlainText(msg.content);
        appendHashedField(hash, 'assistant', plain);
        continue;
      }

      if (msg.role === 'tool') {
        const toolMsg = msg as ToolResultMessage;
        const plain = blocksToPlainText(toolMsg.content);
        const id = String(toolMsg.toolCallId ?? '');
        const status = toolMsg.isError ? '1' : '0';
        hash.update('tool\0');
        hash.update(String(Buffer.byteLength(id, 'utf8')));
        hash.update('\0');
        hash.update(id);
        hash.update('\0');
        hash.update(status);
        hash.update('\0');
        hash.update(String(Buffer.byteLength(plain, 'utf8')));
        hash.update('\0');
        hash.update(plain);
        hash.update('\0');
      }
    }
    cursor = limit;
    return hash.copy().digest('hex').slice(0, 24);
  };
}

export function hasMutatedHistoryPrefix(
  digest: (end: number) => string,
  endExclusive: number,
  expectedPrefixDigest?: string,
  anchorPrefixDigest?: string,
): boolean {
  if (!expectedPrefixDigest && !anchorPrefixDigest) return false;
  const current = digest(endExclusive);
  return Boolean((expectedPrefixDigest && current !== expectedPrefixDigest) || (anchorPrefixDigest && current !== anchorPrefixDigest));
}
