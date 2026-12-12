import type { Agent, Group, Projections, Summaries, Statuses, Job, OpenAgent, RowModel, Selection, SlotProps, Translate, TreeItem, Workflow } from './types';
import { classifyChild, elapsedOf, formatDuration, isLiveJob, type ToolRun } from './activity';
import type { Faces } from './faces';
import type { Widgets } from './widgets';

const FEEDBACK_MS = 3000;

const STOP_WAIT_MS = 10000;

const STOP_RETRY_MS = 400;


export function createRoster({ React, h, ICON, cls }: Widgets, { Face, agentColorKey }: Faces) {
  const { useRef, useState, useMemo, useEffect } = React;
  const EMPTY: never[] = [];
  function useTransientFlag(timeout: number) {
    const [on, setOn] = useState(false);
    useEffect(() => {
      if (!on) return undefined;
      const timer = setTimeout(() => setOn(false), timeout);
      return () => clearTimeout(timer);
    }, [on, timeout]);
    return [on, setOn] as const;
  }

  function modeLabel(agent: Agent, t: Translate) {
    if (agent.anonymous) return '';
    if (agent.external) return t('mode.external');
    if (agent.mode === 'one-shot') return t('mode.one-shot');
    if (agent.mode === 'continuable') return t('mode.continuable');
    return t('mode.unknown');
  }

  function stateLabel(agent: Agent, t: Translate) {
    if (agent.running) return t('agent.running');
    if (agent.state === 'done') return t('agent.done');
    if (agent.state === 'ended') return t('agent.ended');
    if (agent.state === 'failed') return t('agent.failed');
    return t('agent.idle');
  }

  function StopButton({
    armed,
    busy,
    label,
    confirmLabel,
    onStop,
  }: {
    armed: boolean;
    busy: boolean;
    label: string;
    confirmLabel: string;
    onStop(): void;
  }) {
    return h(
      'button',
      {
        type: 'button',
        className: 'dsc-stop',
        'data-armed': armed ? '' : undefined,
        disabled: busy,
        'aria-busy': busy,
        'aria-label': armed ? confirmLabel : label,
        title: armed ? confirmLabel : label,
        onClick: onStop,
      },
      h('span', null, ICON.stop()),
      busy ? '…' : armed ? confirmLabel : label,
    );
  }

  function stopFailureReason(error: unknown) {
    const detail = error as { code?: unknown; message?: unknown };
    const raw = typeof error === 'object' && error !== null ? (detail.code ?? detail.message) : error;
    const line = String(raw ?? '')
      .split('\n', 1)[0]!
      .trim()
      .slice(0, 60);
    return line || 'unknown';
  }

  function useStopAction<Args extends unknown[]>(
    stop: (...args: Args) => Promise<boolean>,
    failedFlag: ReturnType<typeof useTransientFlag>,
    settled: boolean,
  ) {
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = failedFlag;
    const [reason, setReason] = useState('');
    const inFlight = useRef(false);
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => {
      if (settled) setBusy(false);
      return undefined;
    }, [settled]);
    useEffect(
      () => () => {
        clearTimeout(timer.current);
      },
      [],
    );
    const run = async (...args: Args) => {
      if (inFlight.current) return;
      inFlight.current = true;
      setBusy(true);
      setFailed(false);
      setReason('');
      let ok = false;
      let failure = null;
      try {
        ok = Boolean(await stop(...args));
      } catch (error) {
        failure = error;

        await new Promise((resolve) => {
          timer.current = setTimeout(resolve, STOP_RETRY_MS);
        });
        try {
          ok = Boolean(await stop(...args));
        } catch (again) {
          failure = again;
        }
      }
      inFlight.current = false;
      if (ok) {
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setBusy(false), STOP_WAIT_MS);
        return;
      }
      setBusy(false);
      setFailed(true);
      setReason(failure === null ? '' : stopFailureReason(failure));
      if (failure !== null) console.warn('[dsh-zui] stop failed', failure);
    };
    return [busy, failed, reason, run] as const;
  }

  function modelTag(selection: { next?: Selection | null; lastUsed?: Selection | null } | undefined, groups: Group[]) {
    const route = selection && typeof selection === 'object' ? (selection.next ?? selection.lastUsed) : null;
    if (!route || typeof route.model !== 'string') return null;
    let name = route.model;
    let effort = typeof route.reasoningEffort === 'string' ? route.reasoningEffort : '';
    for (const group of groups) {
      if (group.id !== route.provider) continue;
      const model = (group.models || []).find((item) => item.id === route.model);
      if (!model) break;
      name = model.name || model.id;
      if (effort && model.reasoning && Array.isArray(model.reasoning.efforts))
        effort = (model.reasoning.efforts.find((level) => level.id === effort) || {}).name || effort;
      break;
    }
    return {
      text: effort ? name + ' · ' + effort : name,
      title: String(route.provider) + '/' + route.model + (effort ? ' · ' + effort : ''),
    };
  }

  function TitleLine({ label, model }: { label: string; model: RowModel }) {
    return h(
      'span',
      { className: 'dsc-title-line' },
      h('span', { className: 'dsc-title', title: label }, label),
      model ? h('span', { key: 'model', className: 'dsc-modeltag', title: model.title }, model.text) : null,
    );
  }

  function useRefresh(agents: Agent[], refresh?: (id: string) => unknown) {
    const refreshed = useRef(new Set<string>());
    const ids = JSON.stringify(agents.filter(agent => !agent.external && !agent.anonymous).map(agent => agent.id));
    useEffect(() => {
      const current = new Set<string>(JSON.parse(ids));
      const seen = refreshed.current;
      for (const id of seen) if (!current.has(id)) seen.delete(id);
      if (!refresh) return;
      const pending = [...current].filter(id => !seen.has(id));
      let timer: ReturnType<typeof setTimeout>;
      function batch(start: number) {
        for (const id of pending.slice(start, start + 20)) {
          seen.add(id);
          Promise.resolve().then(() => refresh?.(id)).catch(() => seen.delete(id));
        }
        if (start + 20 < pending.length) timer = setTimeout(() => batch(start + 20), 50);
      }
      batch(0);
      return () => clearTimeout(timer);
    }, [ids, refresh]);
  }

  function AgentRow({
    agent,
    now,
    onOpen,
    onStop,
    model,
    t,
  }: {
    agent: Agent;
    now: number;
    onOpen?: OpenAgent;
    onStop?(id: string): Promise<{ ok: boolean }>;
    model: RowModel;
    t: Translate;
  }) {
    const failedFlag = useTransientFlag(FEEDBACK_MS);
    const [stopping, failed, reason, runStop] = useStopAction(
      async (id: string) => {
        const result = await onStop?.(id);
        return Boolean(result && result.ok !== false);
      },
      failedFlag,
      !agent.running,
    );
    const canStop = agent.running && !agent.external && typeof onStop === 'function';
    const canOpen = !agent.external && !agent.anonymous && typeof onOpen === 'function';
    const elapsed = elapsedOf(agent.timing, agent.running, now);
    const detail = agent.title && agent.title !== agent.label ? agent.title : undefined;
    const sub = [
      detail,
      modeLabel(agent, t),
      stateLabel(agent, t),
      elapsed === undefined ? null : formatDuration(elapsed, t),
    ]
      .filter(Boolean)
      .join(' · ');

    const note = failed ? (reason ? t('agent.stopFailedReason', { reason }) : t('agent.stopFailed')) : sub;
    return h(
      'li',
      { className: cls('dsc-item', canOpen && 'dsc-item--clickable'), 'data-state': agent.state },
      canOpen
        ? h('button', {
            key: 'hit',
            type: 'button',
            className: 'dsc-item-hit',
            'aria-label': t('agent.openFor', { name: agent.label }),
            onClick: () => onOpen(agent),
          })
        : null,
      h(
        'span',
        { key: 'face', className: 'dsc-glyph' },
        h(Face, { name: agentColorKey(agent), state: agent.state, size: 16 }),
      ),
      h(
        'span',
        { key: 'main', className: 'dsc-main' },
        h(TitleLine, { key: 'title', label: agent.label, model }),
        h('span', { className: cls('dsc-sub', failed && 'dsc-sub--error'), title: failed && reason ? reason : sub }, note),
      ),
      canStop
        ? h(StopButton, {
            key: 'stop',
            armed: false,
            busy: stopping,
            label: t('agent.stop'),
            confirmLabel: t('agent.stop'),
            onStop: () => runStop(agent.id),
          })
        : null,
    );
  }

  function JobRow({
    job,
    sessionId,
    service,
    now,
    t,
  }: {
    job: Job;
    sessionId: string;
    service: SlotProps;
    now: number;
    t: Translate;
  }) {
    const armedFlag = useTransientFlag(FEEDBACK_MS);
    const failedFlag = useTransientFlag(FEEDBACK_MS);
    const [armed, setArmed] = armedFlag;
    const live = isLiveJob(job);
    const [stopping, failed, reason, runStop] = useStopAction(
      async () => {
        const result = await service.kill(sessionId, String(job.id));
        return typeof result === 'object' && result !== null ? result.ok !== false : Boolean(result);
      },
      failedFlag,
      !live,
    );
    const elapsed = live ? now - job.startedAt : (job.finishedAt ?? job.startedAt) - job.startedAt;
    const sub = [job.kind, job.progress ?? job.detail, formatDuration(elapsed, t)].filter(Boolean).join(' · ');
    const canKill = job.status === 'running' && typeof service.kill === 'function';
    const handleStop = () => {
      if (stopping) return;
      if (!armed) {
        setArmed(true);
        return;
      }
      setArmed(false);
      runStop();
    };

    const note = failed ? (reason ? t('job.stopFailedReason', { reason }) : t('job.stopFailed')) : sub;
    return h(
      'li',
      { className: 'dsc-item', 'data-state': job.status },
      h('span', { key: 'icon', className: 'dsc-glyph' }, ICON.terminal()),
      h(
        'span',
        { key: 'main', className: 'dsc-main' },
        h('span', { className: 'dsc-title', title: job.label }, job.label),
        h('span', { className: cls('dsc-sub', failed && 'dsc-sub--error'), title: failed && reason ? reason : sub }, note),
      ),
      canKill
        ? h(StopButton, {
            key: 'stop',
            armed,
            busy: stopping,
            label: t('job.stop'),
            confirmLabel: t('job.confirmStop'),
            onStop: handleStop,
          })
        : null,
    );
  }

  function DirectoryRow({
    icon,
    label,
    count,
    onOpen,
    kind,
  }: {
    icon: React.ReactNode;
    label: string;
    count: number;
    onOpen(): void;
    kind: string;
  }) {
    return h(
      'button',
      { type: 'button', className: 'dsc-item dsc-item--clickable', 'data-dsc-directory': kind, onClick: onOpen },
      h('span', { className: 'dsc-glyph' }, icon),
      h('span', { className: 'dsc-main' }, h('span', { className: 'dsc-title' }, label)),
      h('span', { className: 'dsc-count' }, count),
      h('span', { className: 'dsc-trailing' }, ICON.chevronRight()),
    );
  }

  function TreeRow({
    row,
    onBranch,
    onOpen,
    model,
    t,
  }: {
    row: TreeItem;
    onBranch(id: string): void;
    onOpen?: OpenAgent;
    model: RowModel;
    t: Translate;
  }) {
    const { agent, parentId, level, expandable, open, loading } = row;
    const canOpen = !agent.external && typeof onOpen === 'function';
    const sub = [
      modeLabel(agent, t),
      agent.external ? null : stateLabel(agent, t),
      loading ? t('directory.loading') : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return h(
      'li',
      {
        className: cls('dsc-item', canOpen && 'dsc-item--clickable'),
        'data-state': agent.state,
        style: { paddingLeft: 8 + level * 14 },
      },
      canOpen
        ? h('button', {
            key: 'hit',
            type: 'button',
            className: 'dsc-item-hit',
            'aria-label': t('agent.openFor', { name: agent.label }),
            onClick: () => onOpen(agent, parentId),
          })
        : null,
      expandable
        ? h(
            'button',
            {
              key: 'chevron',
              type: 'button',
              className: 'dsc-chevron',
              'aria-expanded': open,
              'aria-label': agent.label + ' · ' + t('directory.subagent'),
              onClick: () => onBranch(agent.id),
            },
            ICON.chevronRight(),
          )
        : h('span', { key: 'space', className: 'dsc-chevron-space' }),
      h(
        'span',
        { key: 'face', className: 'dsc-glyph' },
        h(Face, { name: agentColorKey(agent), state: agent.state, size: 16 }),
      ),
      h(
        'span',
        { key: 'main', className: 'dsc-main' },
        h(TitleLine, { key: 'title', label: agent.label, model }),
        sub ? h('span', { className: 'dsc-sub', title: sub }, sub) : null,
      ),
    );
  }

  function SubagentDirectory({
    sessionId,
    projections,
    summaries,
    statuses,
    expanded,
    onBranch,
    onOpen,
    onRefresh,
    catalog,
    t,
  }: {
    sessionId: string;
    projections: Projections;
    summaries: Summaries;
    statuses: Statuses;
    expanded: Set<string>;
    onBranch(id: string | null): void;
    onOpen?: OpenAgent;
    onRefresh(id: string): void;
    catalog: Group[];
    t: Translate;
  }) {
    const direct = projections?.[sessionId]?.values?.subagentCatalog;
    const loaded = Array.isArray(direct);
    useEffect(() => {
      if (!loaded && typeof onRefresh === 'function') onRefresh(sessionId);
    }, [loaded, sessionId, onRefresh]);
    const rows = useMemo(() => {
      const out: TreeItem[] = [];
      const seen = new Set([sessionId]);
      const walk = (parentId: string, level: number) => {
        const catalog = projections?.[parentId]?.values?.subagentCatalog;
        if (!Array.isArray(catalog)) return;
        for (const entry of catalog) {
          if (!entry || typeof entry.id !== 'string' || seen.has(entry.id)) continue;
          seen.add(entry.id);
          const agent = classifyChild(entry, summaries, statuses);
          const nested = projections?.[agent.id]?.values?.subagentCatalog;
          const knownLeaf = agent.external || (Array.isArray(nested) && nested.length === 0);
          const isOpen = !knownLeaf && expanded.has(agent.id);
          out.push({
            agent,
            parentId,
            level,
            expandable: !knownLeaf,
            open: isOpen,
            loading: isOpen && !Array.isArray(nested),
          });
          if (isOpen) walk(agent.id, level + 1);
        }
      };
      walk(sessionId, 0);
      return out;
    }, [projections, summaries, statuses, sessionId, expanded]);

    useRefresh(rows.map(row => row.agent), onRefresh);
    const tagOf = (agent: Agent) => modelTag(projections?.[agent.id]?.values?.modelSelection, catalog);
    return h(
      'div',
      { key: 'subagents' },
      h(
        'div',
        { className: 'dsc-head' },
        h(
          'button',
          { type: 'button', className: 'dsc-back', 'aria-label': t('directory.back'), onClick: () => onBranch(null) },
          ICON.chevronLeft(),
        ),
        h('span', { className: 'dsc-title' }, t('directory.subagent')),
        loaded ? h('span', { key: 'count', className: 'dsc-count', style: { marginLeft: 'auto' } }, direct.length) : null,
      ),
      !loaded
        ? h('div', { className: 'dsc-empty' }, t('directory.loading'))
        : rows.length === 0
          ? h('div', { className: 'dsc-empty', style: { paddingLeft: 32, textAlign: 'left' } }, t('directory.empty'))
          : h(
              'ul',
              { className: 'dsc-list dsc-scroll' },
              rows.map((row) => h(TreeRow, { key: row.agent.id, row, onBranch, onOpen, model: tagOf(row.agent), t })),
            ),
    );
  }

  const WORKFLOW_DOT: Record<string, string> = {
    running: 'ongoing',
    completed: 'done',
    cancelled: 'idle',
    failed: 'error',
    interrupted: 'idle',
  };

  function WorkflowDirectory({ runs, onBack, t }: { runs: Workflow[]; onBack(): void; t: Translate }) {
    return h(
      'div',
      { key: 'workflows' },
      h(
        'div',
        { className: 'dsc-head' },
        h(
          'button',
          { type: 'button', className: 'dsc-back', 'aria-label': t('directory.back'), onClick: onBack },
          ICON.chevronLeft(),
        ),
        h('span', { className: 'dsc-title' }, t('directory.workflow')),
        h('span', { className: 'dsc-count', style: { marginLeft: 'auto' } }, runs.length),
      ),
      h(
        'ul',
        { className: 'dsc-list' },
        runs.map((run, index) => {
          const members = Array.isArray(run.phases)
            ? run.phases.flatMap((phase) => (Array.isArray(phase?.members) ? phase.members : EMPTY))
            : EMPTY;
          const settled = members.filter((member) => member?.status !== 'running').length;
          const status = WORKFLOW_DOT[run.status] ? run.status : 'running';
          return h(
            'li',
            { key: index + ':' + (run.name ?? ''), className: 'dsc-item', 'data-state': status },
            h(
              'span',
              { className: 'dsc-glyph' },
              h('span', { className: 'dsc-lamp dsc-lamp--' + WORKFLOW_DOT[status], 'aria-hidden': true }),
            ),
            h(
              'span',
              { className: 'dsc-main' },
              h('span', { className: 'dsc-title', title: run.name }, run.name || t('directory.workflow')),
              h(
                'span',
                { className: 'dsc-sub' },
                [
                  t('workflow.' + status),
                  members.length ? t('workflow.members', { settled, total: members.length }) : null,
                ]
                  .filter(Boolean)
                  .join(' · '),
              ),
            ),
          );
        }),
      ),
    );
  }

  function CommandRow({ run }: { run: ToolRun }) {
    return h(
      'li',
      { className: 'dsc-item', 'data-state': run.running ? 'running' : 'done' },
      h(
        'span',
        { className: 'dsc-glyph' },
        h('span', { className: 'dsc-lamp dsc-lamp--' + (run.running ? 'ongoing' : 'done'), 'aria-hidden': true }),
      ),
      h(
        'span',
        { className: 'dsc-main' },
        h('span', { className: 'dsc-title', title: run.name }, run.name),
        run.detail !== '' ? h('span', { className: 'dsc-sub', title: run.detail }, run.detail) : null,
      ),
    );
  }

  function CommandDirectory({ runs, onBack, t }: { runs: ToolRun[]; onBack(): void; t: Translate }) {
    const shown = runs.slice().reverse();
    return h(
      'div',
      { key: 'commands' },
      h(
        'div',
        { className: 'dsc-head' },
        h(
          'button',
          { type: 'button', className: 'dsc-back', 'aria-label': t('directory.back'), onClick: onBack },
          ICON.chevronLeft(),
        ),
        h('span', { className: 'dsc-title' }, t('directory.commands')),
        h('span', { className: 'dsc-count', style: { marginLeft: 'auto' } }, runs.length),
      ),
      shown.length === 0
        ? h('div', { className: 'dsc-empty' }, t('directory.emptyCommands'))
        : h(
            'ul',
            { className: 'dsc-list dsc-scroll' },
            shown.map((run) => h(CommandRow, { key: run.id, run })),
          ),
    );
  }

  return { AgentRow, JobRow, DirectoryRow, CommandRow, CommandDirectory, WorkflowDirectory, SubagentDirectory, modelTag, useRefresh };
}
