import type { CardProps, SlotProps, ToolBlock } from './types';
import type { Faces } from './faces';
import type { Widgets } from './widgets';
import { elapsedOf, formatDuration, resolveChildId, selectProjections } from './activity';

export function createCards({ React, h, ICON, cls, makeT, localeOf, useTicker, todoGlyph }: Widgets, { Face }: Faces) {
  const { useState, useMemo } = React;
  function triggerDetails(node: SlotProps) {
    const source = node && typeof node.source === 'object' && node.source !== null ? node.source : {};
    const kind = typeof source.kind === 'string' ? source.kind : '';
    switch (kind) {
      case 'agent-message':
        return { key: 'trigger.agent', face: 'running', senderId: source.senderSessionId };
      case 'team-message':
        return { key: 'trigger.team', face: 'running', senderId: source.senderId };
      case 'subagent-settled': {
        const reason = typeof source.stopReason === 'string' ? source.stopReason : '';
        const map: Record<string, string> = {
          completed: 'trigger.subagent.completed',
          aborted: 'trigger.subagent.aborted',
          error: 'trigger.subagent.error',
          'max-tokens': 'trigger.subagent.maxTokens',
          refusal: 'trigger.subagent.refusal',
        };
        return {
          key: map[reason] ?? 'trigger.subagent',
          face: reason === 'completed' ? 'done' : 'ended',
          senderId: source.senderSessionId,
        };
      }
      case 'retry':
        return { key: 'trigger.continue' };
      case 'goal':
        return { key: 'trigger.goal' };
      case 'schedule':
        return { key: 'trigger.schedule' };
      case 'tool-jobs':
        return { key: 'trigger.job' };
      case 'cordis-host-runner':
        return { key: 'trigger.plugin' };
      case 'webhook':
        return { key: source.provider === 'github' ? 'trigger.github' : 'trigger.webhook' };
      default:
        return { key: 'trigger.request' };
    }
  }

  function TriggerNode({ node, t, useSessions, lang }: SlotProps) {
    const [open, setOpen] = useState(false);
    const details = triggerDetails(node);
    const showFace = details.senderId !== undefined && details.senderId !== null;
    const sender = useSessions?.((state: SlotProps) => showFace ? state.byId?.[details.senderId] : undefined);
    let senderName = null;
    if (showFace && typeof useSessions === 'function') {
      senderName =
        sender && typeof sender.title === 'string' && sender.title !== '' ? sender.title : String(details.senderId);
    }
    let timeText = '';
    try {
      const date = new Date(node.time);
      if (!Number.isNaN(date.getTime()))
        timeText = date.toLocaleTimeString(localeOf(lang), { hour: '2-digit', minute: '2-digit' });
    } catch (error) {
      timeText = '';
    }
    const body = Array.isArray(node?.content)
      ? node.content
          .map((block: SlotProps) =>
            block && block.type === 'text' && typeof block.text === 'string' ? block.text : null,
          )
          .filter(Boolean)
          .join('\n')
      : '';
    return h(
      'div',
      { className: 'dsc-trigger' },
      showFace
        ? h(
            'span',
            { className: 'dsc-trigger-face' },
            h(Face, { name: senderName ?? details.senderId, state: details.face ?? 'idle', size: 14 }),
          )
        : null,
      h(
        'button',
        {
          type: 'button',
          className: 'dsc-trigger-head',
          'aria-expanded': open,
          onClick: () => setOpen((current) => !current),
        },
        h('span', { className: 'dsc-trigger-title' }, t(details.key)),
        senderName !== null ? h('span', { className: 'dsc-trigger-sender' }, senderName) : null,
        timeText !== '' ? h('time', { className: 'dsc-trigger-time' }, timeText) : null,
        h('span', { className: 'dsc-trigger-chevron', 'data-open': open ? '' : undefined }, ICON.chevronDown()),
      ),
      open && body !== '' ? h('pre', { className: 'dsc-trigger-body' }, body) : null,
    );
  }

  function readArgument(block: ToolBlock, key: string) {
    try {
      return block.args?.text(key)?.trim() ?? '';
    } catch {
      return '';
    }
  }

  function useLocalDisclosure() {
    const [expanded, setExpanded] = useState(false);
    return { expanded, toggle: () => setExpanded(value => !value) };
  }

  function SubagentToolRow({
    toolName, block, phase, sessionId, useSessions, useSessionStatus, useDisclosure = useLocalDisclosure, t: translate, lang,
  }: CardProps) {
    const t = useMemo(() => makeT(translate ?? null, lang), [translate, lang]);
    const { expanded: open, toggle } = useDisclosure();
    const description = readArgument(block, 'description');
    const prompt = readArgument(block, 'prompt');
    const name = readArgument(block, 'name') || (typeof block.meta?.name === 'string' ? block.meta.name : '');
    const display = name || description.split(/\r?\n/, 1)[0] || toolName;
    const pending = phase !== 'result';
    const directId = resolveChildId(block, name, sessionId);
    const matchedId = useSessions?.(state => directId ?? resolveChildId(block, name, sessionId, selectProjections(state)));
    const childId = directId ?? matchedId;
    const childSummary = useSessions?.(state => childId ? state.byId?.[childId] : undefined);
    const childRunning = useSessionStatus?.(statuses => childId ? statuses?.get(childId)?.running : undefined);
    const running = pending || (!block.isError && block.meta?.kind !== 'foreground' && (childRunning ?? childSummary?.running) === true);
    const [live] = useState(pending);
    const [startedAt] = useState(() => Date.now());
    const now = useTicker(running);
    const timing = childSummary?.projectionValues?.subagentTiming;
    const faceState = running ? 'running'
      : block.isError ? block.error?.code === 'interrupted' ? 'ended' : 'failed'
      : block.meta?.kind === 'foreground' ? 'done'
      : timing?.lastTurnCompleted === false ? 'ended'
      : timing?.lastTurnCompleted ? 'done'
      : 'idle';
    const stateText = t(faceState === 'idle' ? 'tool.started' : faceState === 'running' ? 'tool.running' : 'agent.' + faceState);
    const start = pending ? block.time : block.callTime;
    const elapsed = elapsedOf(timing, running, now) ??
      (start != null ? (pending ? now : block.time ?? start) - start : live ? now - startedAt : 0);
    const dur = elapsed > 0 ? formatDuration(elapsed, t) : null;
    const output = open && phase === 'result' && (block.isError || block.meta?.kind === 'foreground')
      ? block.content?.filter(item => item.type === 'text').map(item => item.text).join('\n') : null;
    return h(
      'div',
      { className: cls('dsc-toolcard', live && 'dsc-arrive'), 'data-state': faceState },
      h(
        'button',
        {
          type: 'button',
          className: 'dsc-toolcard-head',
          'aria-expanded': open,
          onClick: toggle,
        },
        h('span', { className: 'dsc-glyph' }, h(Face, { name: childId || display, state: faceState, size: 16 })),
        h(
          'span',
          { className: 'dsc-main' },
          h('span', { className: 'dsc-title' }, t('tool.title') + ' · ' + display),
          h(
            'span',
            { className: 'dsc-sub' },
            [childSummary?.title !== display ? childSummary?.title : null, stateText, dur].filter(Boolean).join(' · '),
          ),
        ),
        running
          ? h('span', { className: 'dsc-toolcard-state dsc-glyph dsc-glyph--spin' }, todoGlyph('in_progress'))
          : null,
        h('span', { className: 'dsc-toolcard-chevron' }, ICON.chevronRight()),
      ),
      open
        ? h(
            'div',
            { className: 'dsc-toolcard-body' },
            description ? h('p', { className: 'dsc-toolcard-desc' }, description) : null,
            prompt ? h('pre', { className: 'dsc-toolcard-pre' }, prompt) : null,
            output ? h('pre', { className: 'dsc-toolcard-pre' }, output) : null,
          )
        : null,
    );
  }

  return { SubagentToolRow, TriggerNode };
}
