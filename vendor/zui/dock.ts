import type { Anchor, Agent, Group, Projections, Summaries, Statuses, Background, BoundaryProps, Calls, Job, SlotProps, Toast, Todo, Toggle, Translate, OpenAgent, Workflow } from './types';
import { buildChildren, deriveActivity, FOREGROUND_GRACE_MS, isForegroundJob, isLiveJob, isSettledForegroundJob, jobOrigin, normalizeText, scopeActivity, selectActivity, selectById, selectProjections, selectSelf, todoSummary, type ToolRun } from './activity';
import type { Widgets } from './widgets';
import type { Faces } from './faces';
import { createRoster } from './roster';

const DOCK_EXIT_MS = 180;
const RECOVERY_MS = 8000;
const EMPTY: never[] = [];

export function createDock(widgets: Widgets, faces: Faces) {
  const { React, h, ICON, cls, makeT, statusGlyph, Popover, SwitchToast, useTicker } = widgets;
  const { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback, useSyncExternalStore } = React;
  const { Face, AvatarStack } = faces;
  const { AgentRow, JobRow, DirectoryRow, CommandRow, CommandDirectory, WorkflowDirectory, SubagentDirectory, modelTag, useRefresh } = createRoster(widgets, faces);
  function reducedMotion() {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  type ActivityProps = Parameters<typeof ActivityCapsule>[0];

  function Presence({ target, build }: { target: string | null; build(): ActivityProps }) {
    const [view, setView] = useState(() => ({ key: target, phase: 'idle' }));
    const latest = useRef(target);
    latest.current = target;
    const frozen = useRef<ActivityProps | null>(null);

    if (target === view.key && view.phase !== 'exit') frozen.current = build();
    useEffect(() => {
      if (target === view.key) {
        if (view.phase === 'exit') setView({ key: view.key, phase: 'idle' });
        return undefined;
      }
      if (view.key === null) {
        setView({ key: target, phase: target === null ? 'idle' : 'enter' });
        return undefined;
      }
      if (view.phase !== 'exit') {
        setView({ key: view.key, phase: 'exit' });
        return undefined;
      }
      const wait = reducedMotion() ? 0 : DOCK_EXIT_MS;
      const timer = setTimeout(() => {
        setView({ key: latest.current, phase: latest.current === null ? 'idle' : 'enter' });
      }, wait);
      return () => clearTimeout(timer);
    }, [target, view.key, view.phase]);
    const container = useRef<HTMLDivElement | null>(null);
    useLayoutEffect(() => {
      container.current?.toggleAttribute('inert', view.phase === 'exit');
    }, [view.phase]);
    if (view.key === null || !frozen.current) return null;
    const phase = view.phase;
    const exiting = phase === 'exit' || target !== view.key;
    return h(
      'div',
      {
        className: cls('dsc-capsule-wrap dsc-presence'),
        'data-phase': phase,
        'data-presence': view.key,
        ref: container,
        'aria-hidden': phase === 'exit' ? 'true' : undefined,
      },
      h(ActivityCapsule, { key: view.key, ...frozen.current, open: !exiting && frozen.current.open }),
    );
  }

  const NOOP_SUBSCRIBE = () => () => {};

  function useJobRows(service: SlotProps, sessionId: string) {
    const source = service?.state && typeof service.state.getSnapshot === 'function' ? service.state : null;

    const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source]);
    const getRows = useCallback(() => source.getSnapshot().rows[sessionId], [source, sessionId]);
    const rows = React.useSyncExternalStore(
      source ? subscribe : NOOP_SUBSCRIBE,
      source
        ? () => {
            try {
              const list = getRows();
              return Array.isArray(list) ? list : EMPTY;
            } catch (error) {
              return EMPTY;
            }
          }
        : () => EMPTY,
    );
    useEffect(() => {
      if (service && typeof service.watchRows === 'function') return service.watchRows(sessionId);
      return undefined;
    }, [service, sessionId]);
    return rows;
  }

  function Capsule({
    anchorRef,
    open,
    onToggle,
    label,
    title,
    icon,
    text,
    count,
    ...rest
  }: Anchor & {
    onToggle(): void;
    label: string;
    title?: string;
    icon: React.ReactNode;
    text: string;
    count: React.ReactNode;
    'data-mode'?: string;
  }) {
    return h(
      'button',
      {
        ...rest,
        ref: anchorRef,
        type: 'button',
        className: 'dsc-capsule',
        'aria-expanded': open,
        'aria-haspopup': 'dialog',
        'aria-label': label,
        title,
        onClick: onToggle,
      },
      h('span', { key: 'icon', className: 'dsc-capsule-icon' }, icon),
      h('span', { key: 'label', className: 'dsc-capsule-label' }, text),
      count !== undefined && count !== null ? h('span', { key: 'count', className: 'dsc-capsule-count' }, count) : null,
    );
  }

  function TodoList({ todos, t }: { todos: Todo[]; t: Translate }) {
    const listRef = useRef<HTMLUListElement | null>(null);

    useLayoutEffect(() => {
      const list = listRef.current;
      const panel = list?.closest('.dsc-popover');
      const current = list?.querySelector('[data-status="in_progress"]');
      if (!panel || !current) return;
      const offset = current.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
      panel.scrollTop = Math.max(0, offset - panel.clientHeight / 2 + current.clientHeight / 2);
    }, []);
    return h(
      'ul',
      { ref: listRef, className: 'dsc-list', role: 'list' },
      todos.length === 0
        ? h('li', { key: 'empty', className: 'dsc-empty' }, t('todo.empty'))
        : todos.map((item, index) =>
            h(
              'li',
              { key: index + ':' + item.content, className: 'dsc-item dsc-todo-item', 'data-status': item.status },
              statusGlyph(item.status),
              h('span', { className: 'dsc-todo-text', title: item.content }, item.content),
            ),
          ),
    );
  }

  function TodoCapsule({ todos, open, onToggle, onClose, t }: Toggle & { todos: Todo[] }) {
    const anchorRef = useRef<HTMLButtonElement | null>(null);
    const summary = useMemo(() => todoSummary(todos), [todos]);
    const label = t('todo.' + summary.status);
    const counter = summary.completed + '/' + summary.total;
    return h(
      'div',
      { className: 'dsc-capsule-wrap' },
      h(Capsule, {
        anchorRef,
        open,
        onToggle,
        label: t('todo.aria', { label, counter }),
        title: t('todo.title'),
        icon:
          summary.status === 'completed'
            ? ICON.done({ style: { color: 'var(--dsw-alias-state-success-primary)' } })
            : ICON.checks(),
        text: label,
        count: counter,
      }),
      h(Popover, { open, anchorRef, onClose, label: t('todo.title') }, h(TodoList, { todos, t })),
    );
  }

  function ActivityCapsule({
    sessionId,
    activity,
    children,
    liveJobs,
    commands,
    workflowRuns,
    toolRuns,
    projections,
    summaries,
    statuses,
    jobs,
    open,
    onToggle,
    onClose,
    actions,
    t,
  }: Toggle & {
    sessionId: string;
    projections: Projections;
    summaries: Summaries;
    statuses: Statuses;
    jobs: SlotProps;
    actions: {
      useModelCatalog?(id: string): Group[];
      openSession(address: { parentSessionId: string; childSessionId: string; mode?: string }): { ok: boolean };
      stopSubagent(parentId: string, childId: string): Promise<{ ok: boolean }>;
      refreshProjections(id: string): void;
    };
    activity: ReturnType<typeof deriveActivity>;
    children: Agent[];
    liveJobs: Job[];
    commands: ToolRun[];
    workflowRuns: Workflow[];
    toolRuns: ToolRun[];
  }) {
    const anchorRef = useRef<HTMLButtonElement | null>(null);
    const [view, setView] = useState('root');
    const [expanded, setExpanded] = useState(() => new Set<string>());
    const { mode, endedAgents, endedJobs, endedRuns, archiveAgents, archiveRuns } = activity;
    const live = mode === 'live';
    const now = useTicker(open && live);
    useEffect(() => {
      if (!open) {
        setView('root');
        setExpanded(new Set());
      }
    }, [open]);

    const ended = endedAgents.slice().sort((left, right) => right.createdAt - left.createdAt);

    const running = 'running' in activity ? activity.running : EMPTY;
    const title = mode === 'summary' ? t('activity.summaryTitle') : t('activity.title');
    const canNavigate = typeof actions.openSession === 'function';

    const [openToast, setOpenToast] = useState<Toast | null>(null);

    const catalog = typeof actions.useModelCatalog === 'function' ? actions.useModelCatalog(sessionId) : EMPTY;
    const tagOf = (agent: Agent) => modelTag(projections?.[agent.id]?.values?.modelSelection, catalog);

    useRefresh(open ? [...running, ...ended] : EMPTY, actions.refreshProjections);

    const openChild: OpenAgent = (agent, parentId) => {
      const result = actions.openSession({
        parentSessionId: parentId ?? sessionId,
        childSessionId: agent.id,
        mode: agent.mode,
      });
      if (result && result.ok === false) {
        setOpenToast({ key: Date.now(), text: t('agent.openFailed') });
        return;
      }
      onClose();
    };
    const stopChild = (childId: string) => actions.stopSubagent(sessionId, childId);
    const switchView = (next: string) => {
      setView(next);
      setExpanded(new Set());
    };
    const toggleBranch = (childId: string | null) => {
      if (childId === null) {
        switchView('root');
        return;
      }
      setExpanded((current) => {
        const next = new Set(current);
        if (next.has(childId)) next.delete(childId);
        else next.add(childId);
        return next;
      });
      actions.refreshProjections(childId);
    };

    let body = null;
    let directories = null;
    if (view === 'subagents') {
      body = h(SubagentDirectory, {
        sessionId,
        projections,
        summaries,
        statuses,
        expanded,
        onBranch: toggleBranch,
        onOpen: canNavigate ? openChild : undefined,
        onRefresh: actions.refreshProjections,
        catalog,
        t,
      });
    } else if (view === 'workflows') {
      body = h(WorkflowDirectory, { runs: workflowRuns, onBack: () => switchView('root'), t });
    } else if (view === 'commands') {
      body = h(CommandDirectory, { runs: toolRuns, onBack: () => switchView('root'), t });
    } else {
      const sections = [];
      const liveJobsView =
        liveJobs.length > 0 && jobs
          ? h(
              'ul',
              { key: 'jobs', className: 'dsc-list' },
              liveJobs.map((job) => h(JobRow, { key: String(job.id), job, sessionId, service: jobs, now, t })),
            )
          : null;
      const commandsView =
        live && commands.length > 0
          ? h(
              'ul',
              { key: 'commands', className: 'dsc-list' },
              commands.map((run) => h(CommandRow, { key: run.id, run })),
            )
          : null;

      if (!live && (endedAgents.length > 0 || endedJobs.length > 0 || endedRuns.length > 0)) {
        sections.push(
          h(
            'div',
            { key: 'summary', className: 'dsc-summary' },
            t('summary.counts', { agents: endedAgents.length, jobs: endedJobs.length, flows: endedRuns.length }),
          ),
        );
        if (archiveAgents.length > 0 || archiveRuns.length > 0) {
          sections.push(
            h(
              'div',
              { key: 'earlier', className: 'dsc-summary' },
              t('summary.earlier', { agents: archiveAgents.length, flows: archiveRuns.length }),
            ),
          );
        }
      }
      if (running.length > 0) {
        sections.push(
          h(
            'ul',
            { key: 'running', className: 'dsc-list' },
            running.map((agent) =>
              h(AgentRow, {
                key: agent.id,
                agent,
                now,
                onStop: stopChild,
                onOpen: canNavigate ? openChild : undefined,
                model: tagOf(agent),
                t,
              }),
            ),
          ),
        );
      }
      if (liveJobsView) sections.push(liveJobsView);
      if (commandsView) sections.push(commandsView);

      let budget = Math.max(0, 7 - running.length - liveJobs.length - commands.length);
      const endedShown = ended.slice(0, budget);
      budget -= endedShown.length;
      if (endedShown.length > 0) {
        sections.push(
          h(
            'ul',
            { key: 'ended', className: 'dsc-list' },
            endedShown.map((agent) =>
              h(AgentRow, {
                key: agent.id,
                agent,
                now,
                onOpen: canNavigate ? openChild : undefined,
                model: tagOf(agent),
                t,
              }),
            ),
          ),
        );
      }
      const settledJobsView =
        endedJobs.length > 0 && jobs && budget > 0
          ? h(
              'ul',
              { key: 'settled', className: 'dsc-list' },
              endedJobs
                .slice()
                .reverse()
                .slice(0, budget)
                .map((job) => h(JobRow, { key: String(job.id), job, sessionId, service: jobs, now, t })),
            )
          : null;
      if (settledJobsView) sections.push(settledJobsView);
      if (sections.length > 0) body = h('div', { key: 'root' }, sections);
      if ((children.length > 0 && canNavigate) || workflowRuns.length > 0 || toolRuns.length > 0) {
        directories = h(
          'div',
          { key: 'directories' },
          body ? h('div', { className: 'dsc-sep' }) : null,
          children.length > 0 && canNavigate
            ? h(DirectoryRow, {
                icon: h(Face, { mono: true, size: 16 }),
                label: t('directory.subagent'),
                count: children.length,
                onOpen: () => switchView('subagents'),
                kind: 'subagents',
              })
            : null,
          workflowRuns.length > 0
            ? h(DirectoryRow, {
                icon: ICON.workflow(),
                label: t('directory.workflow'),
                count: workflowRuns.length,
                onOpen: () => switchView('workflows'),
                kind: 'workflows',
              })
            : null,
          toolRuns.length > 0
            ? h(DirectoryRow, {
                icon: h('span', { className: 'dsc-cmd-glyph' }, '>_'),
                label: t('directory.commands'),
                count: toolRuns.length,
                onOpen: () => switchView('commands'),
                kind: 'commands',
              })
            : null,
        );
      }
    }

    if (!activity.label) return null;
    const label = t(activity.label);
    const total = 'total' in activity ? activity.total : undefined;
    const capsuleLabel = t(total === undefined ? 'activity.aria' : 'activity.ariaTotal', {
      label,
      count: activity.count,
      total: total,
    });

    return h(
      React.Fragment,
      null,
      h(Capsule, {
        key: 'capsule',
        anchorRef,
        open,
        onToggle,
        label: capsuleLabel,
        title,
        icon: activity.avatars.length > 0 ? h(AvatarStack, { agents: activity.avatars }) : ICON.pulse(),
        text: label,
        count: total === undefined ? activity.count : activity.count + ' / ' + total,
        'data-mode': mode,
      }),
      h(Popover, { key: 'popover', open, anchorRef, onClose, label: title }, body, directories),
      openToast ? h(SwitchToast, { key: openToast.key, text: openToast.text, onDone: () => setOpenToast(null) }) : null,
    );
  }

  function StatusRow(props: SlotProps) {
    const { sessionId, useProjection, useSessions, useSessionStatus, useConversation, t: tProp, actions, lang } = props;

    const jobsWatch = props.jobsWatch;
    const jobsRevision =
      typeof jobsWatch === 'object' && jobsWatch ? useSyncExternalStore(jobsWatch.subscribe, jobsWatch.getSnapshot) : 0;
    const holder = props.jobs;
    const jobs =
      holder && typeof holder === 'object' && Object.prototype.hasOwnProperty.call(holder, 'current')
        ? holder.current
        : holder;
    void jobsRevision;
    const t = useMemo(() => makeT(tProp, lang), [tProp, lang]);
    const todoValue = useProjection('todos');
    const projections = useSessions(selectProjections);
    const summaries = useSessions(selectById);
    const statuses = useSessionStatus(selectSelf);
    const { workflowRuns, toolRuns, turns } = useConversation(selectActivity) as ReturnType<typeof selectActivity>;
    const jobRows = useJobRows(jobs, sessionId);

    const safeRows = useMemo(() => (Array.isArray(jobRows) ? jobRows.filter(Boolean) : EMPTY), [jobRows]);
    const children = useMemo(
      () => buildChildren(projections?.[sessionId], summaries, statuses),
      [projections, summaries, statuses, sessionId],
    );

    const { calls: jobCalls, backgroundCalls } = useMemo(() => {
      const calls: Calls = new Map();
      const backgroundCalls: Background = new Map();
      for (const run of toolRuns) {
        if (!run.command) continue;
        if (run.background) {
          if (run.running || typeof run.time !== 'number') continue;
          const acks = backgroundCalls.get(run.command);
          if (acks) acks.push(run.time);
          else backgroundCalls.set(run.command, [run.time]);
        } else {
          calls.set(run.command, { open: run.running, time: run.time });
        }
      }
      return { calls, backgroundCalls };
    }, [toolRuns]);

    const [graceTick, setGraceTick] = useState(0);
    const live = useMemo(() => {
      const now = Date.now();
      const kept = [];
      let expiry = Infinity;
      for (const job of safeRows) {
        if (!isLiveJob(job) || job.kind === 'workflow') continue;
        if (isForegroundJob(job, jobCalls, backgroundCalls, now)) {
          if (jobOrigin(job, jobCalls, backgroundCalls) === 'settled-call') {
            const time = jobCalls.get(normalizeText(job.label))?.time;
            if (time !== undefined) expiry = Math.min(expiry, time + FOREGROUND_GRACE_MS);
          }
          continue;
        }
        kept.push(job);
      }
      return { jobs: kept, expiry };
    }, [safeRows, jobCalls, backgroundCalls, graceTick]);
    const liveJobs = live.jobs;
    useEffect(() => {
      if (!Number.isFinite(live.expiry)) return undefined;
      const timer = setTimeout(() => setGraceTick((tick) => tick + 1), Math.max(0, live.expiry - Date.now()) + 50);
      return () => clearTimeout(timer);
    }, [live.expiry]);
    const settledJobs = useMemo(
      () =>
        safeRows.filter(
          (job) => !isLiveJob(job) && job.kind !== 'workflow' && !isSettledForegroundJob(job, jobCalls, backgroundCalls),
        ),
      [safeRows, jobCalls, backgroundCalls],
    );
    const todos = Array.isArray(todoValue) ? todoValue : EMPTY;
    const [openId, setOpenId] = useState<string | null>(null);
    const toggle = useCallback((id: string) => setOpenId((current) => (current === id ? null : id)), []);
    const close = useCallback(() => setOpenId(null), []);
    const showTodo = todos.length > 0 || openId === 'todo';

    const runningCommands = useMemo(() => toolRuns.filter((run: ToolRun) => run.running), [toolRuns]);

    const scope = useMemo(
      () => scopeActivity({ turns, toolRuns, workflowRuns, children, settledJobs, sessionId, projections }),
      [turns, toolRuns, workflowRuns, children, settledJobs, sessionId, projections],
    );
    const activity = useMemo(() => deriveActivity({
      agents: children,
      liveJobs,
      scope,
      canNavigate: typeof actions.openSession === 'function',
    }), [children, liveJobs, scope, actions.openSession]);
    const target = activity.mode === 'none' ? null : activity.mode;

    useEffect(() => {
      if (openId === 'activity' && target === null) setOpenId(null);
    }, [openId, target]);

    return h(
      'div',
      { className: 'dsc-row', 'data-dsc-row': '' },
      showTodo
        ? h(TodoCapsule, {
            key: 'todo',
            todos,
            open: openId === 'todo',
            onToggle: () => toggle('todo'),
            onClose: close,
            t,
          })
        : null,

      h(Presence, {
        key: 'activity',
        target,
        build: () => ({
          sessionId,
          activity,
          children,
          liveJobs,
          commands: runningCommands,
          workflowRuns,
          toolRuns,
          projections,
          summaries,
          statuses,
          jobs,
          open: openId === 'activity',
          onToggle: () => toggle('activity'),
          onClose: close,
          actions,
          t,
        }),
      }),
    );
  }

  function StatusDock(props: SlotProps) {
    const { useProjection, useSessions, useSessionStatus, useConversation } = props;
    if (
      typeof useProjection !== 'function' ||
      typeof useSessions !== 'function' ||
      typeof useSessionStatus !== 'function' ||
      typeof useConversation !== 'function'
    ) {
      return h(FallbackDock, { ...props, reason: 'missing standard props: ' + missingHooks(props).join(',') });
    }
    return h(StatusRow, props);
  }

  function missingHooks(props: SlotProps) {
    return ['useProjection', 'useSessions', 'useSessionStatus', 'useConversation'].filter(
      (name) => typeof props[name] !== 'function',
    );
  }

  function errorText(error: unknown) {
    const text = error instanceof Error && error.stack ? String(error.stack) : String(error);
    return text.split('\n').slice(0, 6).join(' | ').slice(0, 480);
  }

  function FallbackDock(props: SlotProps) {
    const t = makeT(props.t, props.lang);
    const todos = (typeof props.useProjection === 'function' ? props.useProjection('todos') : null) ?? EMPTY;
    const summary = todoSummary(Array.isArray(todos) ? todos : EMPTY);
    const message = props.error ? errorText(props.error) : String(props.reason ?? 'fallback');
    return h(
      'div',
      { className: 'dsc-row', 'data-dsc-fallback': '' },
      h(
        'button',
        { type: 'button', className: 'dsc-capsule', 'aria-label': t('fallback.label'), title: 'dsc-status: ' + message },
        h('span', { className: 'dsc-capsule-icon' }, ICON.checks()),
        h('span', { className: 'dsc-capsule-label' }, t('todo.' + summary.status)),
        h('span', { className: 'dsc-capsule-count' }, summary.completed + '/' + summary.total),
      ),
    );
  }

  class StatusBoundary extends React.Component<BoundaryProps, { error: unknown }> {
    resetTimer?: number;
    constructor(props: BoundaryProps) {
      super(props);
      this.state = { error: null };
      this.resetTimer = undefined;
    }
    static getDerivedStateFromError(error: unknown) {
      return { error };
    }
    componentDidCatch(error: unknown) {
      console.error('[' + 'dsh-zui' + '] status row crashed, retrying in ' + RECOVERY_MS + 'ms', error);
      clearTimeout(this.resetTimer);
      this.resetTimer = setTimeout(() => this.setState({ error: null }), RECOVERY_MS);
    }
    componentWillUnmount() {
      clearTimeout(this.resetTimer);
    }
    render() {
      if (!this.state.error) return this.props.children;
      return h(FallbackDock, { ...this.props.fallbackProps, error: this.state.error });
    }
  }

  return { StatusDock, StatusBoundary };
}
