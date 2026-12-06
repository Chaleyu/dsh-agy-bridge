/**
 * ACP Bridge settings surface: one settings.section that hosts every panel the
 * merged package owns.
 *
 * DSH's settings navigation is a flat list, so the only way to stop the merged
 * package from claiming three separate rows is to register a single section and
 * switch panels inside it. The session and skin panels are contributed by their
 * own bundles through window.__DSH_ACP_BRIDGE_UI__ (they used to register
 * settings.section rows themselves); the bridge configuration and the local
 * ACP agent discovery live here.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import * as P from '@deepseek-ai/dsh-client-ui-primitives'

export const inject = ['slots', 'configForms']

const SECTION_ID = 'acp-bridge'
// Settings namespaces are the Host loader entry ids, not the historical
// `settingsNs` the provider directory still pins. The bundle patch inserts
// `- id: acp-bridge`, so that is the only namespace this page can bind to.
const CONFIG_NS = 'acp-bridge'
const AGENTS_ROUTE = '/api/dsh-acp-bridge/agents'

const h = React.createElement

const TEXT_FIELDS = [
  ['providerId', 'Provider 路由 ID', '注册到 DSH 的 provider 路由 ID，默认 agy-acp。'],
  ['agyPath', 'agy 路径', '留空自动发现（~/.local/bin/agy 或 PATH）。'],
  ['workingDirectory', '工作目录', '传给 agy acp 的目录；留空使用临时目录。'],
  ['defaultModel', '默认模型', '辅助调用的默认模型族；留空使用发现到的第一个模型。'],
  ['defaultEffort', '默认思考等级', 'low | medium | high | xhigh。'],
  ['proxy', 'HTTP 代理', 'agy 子进程使用的代理，例如 http://127.0.0.1:7890。'],
]

const NUMBER_FIELDS = [
  ['poolSize', '并发上限', '主对话、深度搜索、子代理与图片调用共享的 agy 并发上限。'],
  ['idleMinutes', '空闲回收（分钟）', '空闲多久后关闭 ACP 会话，0 表示常驻。'],
  ['batchWindowMs', '合批窗口（毫秒）', '把并发的 MCP 工具调用合并为一次 DSH 并行批次。'],
  ['startupTimeoutMs', '启动超时（毫秒）', 'agy acp 握手与 session/new 的超时。'],
  ['requestTimeoutMs', '单轮超时（毫秒）', '0 表示不设适配器超时，交给 DSH 取消。'],
  ['maxToolOutputBytes', '工具输出上限（字节）', '0 表示不限制。'],
  ['maxContextWindow', '上下文窗口上限', '对外声明的上下文长度，避免 agy 静默截断。'],
]

const ALL_FIELDS = [...TEXT_FIELDS.map(([key]) => key), ...NUMBER_FIELDS.map(([key]) => key)]

const COPY = {
  zh: {
    label: 'ACP Bridge',
    title: 'ACP Bridge',
    description: 'ACP 桥、会话管理与 Islands 界面的统一设置入口。',
    tabConfig: '桥接配置',
    tabSessions: '会话管理',
    tabIslands: '界面',
    tabAgents: '本地 Agent',
    unavailable: '当前部署没有提供该配置命名空间。',
    readOnly: '该部署的设置为只读。',
    save: '保存',
    saving: '保存中…',
    saveFailed: '保存未被接受，请检查标记的字段。',
    discard: '放弃修改',
    reset: '恢复默认',
    overridden: '已覆盖',
    invalidNumber: '请输入数字，留空表示使用默认值。',
    agentsTitle: '本地 ACP Agent',
    agentsHint: '扫描 PATH 与常见安装目录，列出可接入 DSH 的 ACP agent。只做版本探测，不发起 ACP 会话。',
    agentsRefresh: '重新扫描',
    agentsEmpty: '没有发现可用的 agent。',
    agentsError: '扫描失败',
    statusReady: '可用',
    statusAdapter: '缺少 ACP 适配器',
    statusMissing: '未安装',
    loading: '扫描中…',
  },
  en: {
    label: 'ACP Bridge',
    title: 'ACP Bridge',
    description: 'One place for the ACP bridge, session management and the Islands skin.',
    tabConfig: 'Bridge',
    tabSessions: 'Sessions',
    tabIslands: 'Interface',
    tabAgents: 'Local agents',
    unavailable: 'This deployment does not serve that configuration namespace.',
    readOnly: 'Settings are read-only on this deployment.',
    save: 'Save',
    saving: 'Saving…',
    saveFailed: 'The deployment rejected these values; the marked fields were kept for fixing.',
    discard: 'Discard',
    reset: 'Reset to default',
    overridden: 'Overridden',
    invalidNumber: 'Enter a number, or leave it empty for the default.',
    agentsTitle: 'Local ACP agents',
    agentsHint: 'Scans PATH and common install directories for agents that can join DSH over ACP. Version probe only; no ACP session is started.',
    agentsRefresh: 'Rescan',
    agentsEmpty: 'No usable agent found.',
    agentsError: 'Scan failed',
    statusReady: 'Ready',
    statusAdapter: 'ACP adapter missing',
    statusMissing: 'Not installed',
    loading: 'Scanning…',
  },
}

function pickCopy() {
  try {
    const lang = String((typeof document !== 'undefined' && document.documentElement.lang) || '')
    if (lang.toLowerCase().startsWith('zh')) return COPY.zh
    if (typeof navigator !== 'undefined' && String(navigator.language || '').toLowerCase().startsWith('zh')) return COPY.zh
  } catch {
    /* ignore */
  }
  return COPY.en
}

function createConfigController(ctx) {
  let scope = null
  try {
    scope = ctx.configForms.get(CONFIG_NS)
  } catch {
    scope = null
  }
  if (!scope || typeof P.SettingsFormModel !== 'function') return null
  const fields = []
  if (typeof P.settingsTextField === 'function') {
    for (const [key] of TEXT_FIELDS) fields.push(P.settingsTextField(key))
  }
  if (typeof P.settingsNumberField === 'function') {
    for (const [key] of NUMBER_FIELDS) fields.push(P.settingsNumberField(key))
  }
  if (fields.length === 0) return null
  const form = new P.SettingsFormModel(scope, fields)
  const store = form.bind(() => {
    const projection = { ...form.shell(), fields: {} }
    for (const key of ALL_FIELDS) {
      try {
        projection.fields[key] = form.field(key)
      } catch {
        projection.fields[key] = {}
      }
    }
    return projection
  })
  return { form, store, actions: form.actions() }
}

function ConfigPanel(props) {
  const { t } = props
  // The slot renderer binds the registration's inject face: every `hooks` key
  // becomes a `use<Key>` prop, and the form actions arrive as plain props.
  const state = typeof props.useAcpConfig === 'function' ? props.useAcpConfig((value) => value) : null
  if (!state) {
    return h('p', { className: 'acpb-note' }, t.unavailable)
  }
  const children = []
  for (const [key, label, hint] of TEXT_FIELDS) {
    children.push(
      h(P.SettingsValueField, {
        key,
        id: 'acpb-' + key,
        label,
        hint,
        overriddenLabel: t.overridden,
        resetLabel: t.reset,
        disabled: !state.writable,
        ...(state.fields[key] || {}),
        onEdit: (text) => props.edit(key, text),
        onReset: () => props.resetField(key),
      }),
    )
  }
  for (const [key, label, hint] of NUMBER_FIELDS) {
    children.push(
      h(P.SettingsValueField, {
        key,
        id: 'acpb-' + key,
        label,
        hint,
        numeric: true,
        invalidLabel: t.invalidNumber,
        overriddenLabel: t.overridden,
        resetLabel: t.reset,
        disabled: !state.writable,
        ...(state.fields[key] || {}),
        onEdit: (text) => props.edit(key, text),
        onReset: () => props.resetField(key),
      }),
    )
  }
  const labels = {
    save: t.save,
    saving: t.saving,
    saveFailed: t.saveFailed,
    discard: t.discard,
    readOnly: t.readOnly,
    unavailable: t.unavailable,
  }
  return h(
    P.SettingsForm,
    {
      labels,
      state,
      onSave: props.save,
      onDiscard: props.discard,
    },
    children,
  )
}

function AgentsPanel(props) {
  const { t } = props
  const [state, setState] = useState({ loading: true, agents: [], error: null })
  const load = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }))
    fetch(AGENTS_ROUTE, { headers: { accept: 'application/json' } })
      .then((res) => res.json())
      .then((data) => {
        const agents = Array.isArray(data?.agents) ? data.agents : []
        setState({ loading: false, agents, error: null })
      })
      .catch((error) => setState({ loading: false, agents: [], error: String(error?.message || error) }))
  }, [])
  useEffect(() => {
    load()
  }, [load])
  const rows = state.agents.map((agent) =>
    h(
      'li',
      { key: agent.id, className: 'acpb-agent' },
      h(
        'div',
        { className: 'acpb-agentHead' },
        h('span', { className: 'acpb-agentName' }, agent.name),
        h('span', { className: 'acpb-agentStatus', 'data-status': agent.status }, t['status' + agent.status] || agent.status),
      ),
      h('div', { className: 'acpb-agentMeta' }, [agent.binary, agent.version].filter(Boolean).join(' · ') || agent.note || ''),
      agent.path ? h('div', { className: 'acpb-agentPath' }, agent.path) : null,
      agent.note && agent.status !== 'missing' ? h('div', { className: 'acpb-agentHint' }, agent.note) : null,
    ),
  )
  return h(
    'div',
    { className: 'acpb-agents' },
    h(
      'div',
      { className: 'acpb-agentsHead' },
      h('div', null, h('div', { className: 'acpb-cardTitle' }, t.agentsTitle), h('p', { className: 'acpb-note' }, t.agentsHint)),
      h('button', { type: 'button', className: 'acpb-btn', onClick: load, disabled: state.loading }, t.agentsRefresh),
    ),
    state.loading ? h('p', { className: 'acpb-note' }, t.loading) : null,
    state.error ? h('p', { className: 'acpb-error' }, t.agentsError + ': ' + state.error) : null,
    !state.loading && !state.error && state.agents.length === 0 ? h('p', { className: 'acpb-note' }, t.agentsEmpty) : null,
    rows.length > 0 ? h('ul', { className: 'acpb-agentList' }, rows) : null,
  )
}

function AcpSettingsPage(props) {
  const t = pickCopy()
  const [tab, setTab] = useState('config')
  const entries = useMemo(() => (typeof window !== 'undefined' && Array.isArray(window.__DSH_ACP_BRIDGE_UI__) ? window.__DSH_ACP_BRIDGE_UI__.slice() : []), [])
  const sessionEntry = entries.find((entry) => entry.id === 'session-manager')
  const islandsEntry = entries.find((entry) => entry.id === 'islands-ui')
  const tabs = [
    { id: 'config', label: t.tabConfig },
    sessionEntry ? { id: 'sessions', label: t.tabSessions } : null,
    islandsEntry ? { id: 'islands', label: t.tabIslands } : null,
    { id: 'agents', label: t.tabAgents },
  ].filter(Boolean)
  let body = null
  if (tab === 'config') body = h(ConfigPanel, { ...props, t })
  else if (tab === 'agents') body = h(AgentsPanel, { t })
  else if (tab === 'sessions' && sessionEntry) body = h(sessionEntry.Component, { id: 'session-manager', close: props.close })
  else if (tab === 'islands' && islandsEntry) body = h(islandsEntry.Component, { id: 'islands-ui', close: props.close })
  return h(
    'div',
    { className: 'acpb-root' },
    h(
      'header',
      { className: 'acpb-head' },
      h('h2', { className: 'acpb-title' }, t.title),
      h('p', { className: 'acpb-sub' }, t.description),
    ),
    h(
      'div',
      { className: 'acpb-tabs', role: 'tablist' },
      tabs.map((item) =>
        h(
          'button',
          {
            key: item.id,
            type: 'button',
            role: 'tab',
            'aria-selected': tab === item.id,
            className: 'acpb-tab' + (tab === item.id ? ' is-active' : ''),
            onClick: () => setTab(item.id),
          },
          item.label,
        ),
      ),
    ),
    h('section', { className: 'acpb-body', role: 'tabpanel' }, body),
  )
}

const CSS = `
.acpb-root{display:flex;flex-direction:column;gap:14px;max-width:860px;padding:4px 2px 28px;color:var(--dsw-alias-label-primary)}
.acpb-head{display:flex;flex-direction:column;gap:4px}
.acpb-title{margin:0;font-size:17px;font-weight:650;letter-spacing:-0.01em}
.acpb-sub{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-tertiary)}
.acpb-tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid var(--dsw-alias-border-l2);padding-bottom:6px}
.acpb-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;padding:5px 10px;border-radius:8px;cursor:pointer}
.acpb-tab:hover{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-interactive-bg-hover)}
.acpb-tab.is-active{color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-2);font-weight:600}
.acpb-body{min-width:0}
.acpb-note{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-tertiary)}
.acpb-error{margin:0;font-size:12px;color:var(--dsw-alias-state-error-primary)}
.acpb-agents{display:flex;flex-direction:column;gap:12px}
.acpb-agentsHead{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}
.acpb-cardTitle{font-size:14px;font-weight:600;margin:0 0 4px}
.acpb-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;padding:5px 12px;font:inherit;font-size:12px;cursor:pointer;flex:none}
.acpb-btn:disabled{opacity:.55;cursor:default}
.acpb-agentList{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.acpb-agent{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-layer-1)}
.acpb-agentHead{display:flex;align-items:center;justify-content:space-between;gap:10px}
.acpb-agentName{font-size:13px;font-weight:620}
.acpb-agentStatus{font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.acpb-agentStatus[data-status="ready"]{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent)}
.acpb-agentStatus[data-status="adapter"]{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}
.acpb-agentMeta{margin-top:4px;font-size:12px;color:var(--dsw-alias-label-secondary)}
.acpb-agentPath{margin-top:2px;font-size:11px;color:var(--dsw-alias-label-tertiary);word-break:break-all}
.acpb-agentHint{margin-top:4px;font-size:11px;color:var(--dsw-alias-label-tertiary)}
`

export function apply(ctx) {
  const t = pickCopy()
  const style = document.createElement('style')
  style.textContent = CSS
  document.head.appendChild(style)
  const controller = createConfigController(ctx)
  ctx.effect(() => () => {
    style.remove()
    if (controller) controller.form.dispose()
  }, 'dsh-acp-bridge: settings surface teardown')
  const pageProps = () =>
    controller ? { hooks: { acpConfig: controller.store }, ...controller.actions } : {}
  ctx.slots.inject('settings.section', () =>
    ctx.slots.register(
      { name: 'settings.section', id: SECTION_ID, order: 20, label: t.label, inject: pageProps },
      AcpSettingsPage,
    ),
  )
  ctx.slots.inject('settings.section.icon', () =>
    ctx.slots.register({ name: 'settings.section.icon', id: SECTION_ID }, (props) => h(BridgeIcon, props)),
  )
  return { controller }
}

function BridgeIcon({ size = 16 }) {
  return h(
    'svg',
    { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
    h('path', { d: 'M3 4.5h10M3 8h6.5M3 11.5h9', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
  )
}