/**
 * ACP Bridge settings surface: one settings.section that hosts every panel the
 * merged package owns.
 *
 * DSH's settings navigation is a flat list, so the merged package claims a
 * single row and switches panels inside it. The session panel is contributed by
 * its own module through window.__DSH_ACP_BRIDGE_UI__; the appearance panel is
 * rendered here on native primitives so the page looks like the rest of DSH
 * settings. The skin itself exposes window.__DSH_ACP_BRIDGE_SKIN__ so this file
 * never writes its storage keys.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import * as P from '@deepseek-ai/dsh-client-ui-primitives'

export const inject = ['slots', 'configForms']

const SECTION_ID = 'acp-bridge'
// Settings namespaces are Host loader entry ids, not the historical settingsNs
// the provider directory still pins. The bundle patch inserts - id: acp-bridge.
const CONFIG_NS = 'acp-bridge'
const AGENTS_ROUTE = '/api/dsh-acp-bridge/agents'
// Model-picker preference shared with the vendored composer seat.
const PICKER_PREF = 'acp-bridge:model-picker'
const PICKER_EVENT = 'acp-bridge:model-picker'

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

const ACCENT_SWATCHES = ['', '#4176e6', '#7c5cff', '#2bb673', '#f59e0b', '#e2557f', '#ef4444']

const COPY = {
  zh: {
    label: 'ACP Bridge',
    tabConfig: '桥接配置',
    tabSessions: '会话管理',
    tabAppearance: '界面',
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
    appearanceTitle: '外观',
    skinToggle: '启用界面美化',
    skinHint: '关闭后立即恢复 DSH 默认外观，设置会保留。',
    accentTitle: '强调色',
    accentHint: '用于选中状态、滑块与发送按钮。',
    accentDefault: '跟随主题',
    pickerTitle: '模型选择器',
    pickerToggle: '使用美化面板',
    pickerHint: '关闭后改用 DSH 原生的模型选择器。',
    caretTitle: '平滑输入光标',
    caretHint: '光标随文字平滑滑动，颜色跟随强调色。',
    skinUnavailable: '界面模块没有加载，外观设置暂时不可用。',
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
    tabConfig: 'Bridge',
    tabSessions: 'Sessions',
    tabAppearance: 'Interface',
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
    appearanceTitle: 'Appearance',
    skinToggle: 'Enable the skin',
    skinHint: 'Turning it off restores the stock DSH look immediately and keeps these settings.',
    accentTitle: 'Accent',
    accentHint: 'Used by selection states, sliders and the send button.',
    accentDefault: 'Follow theme',
    pickerTitle: 'Model picker',
    pickerToggle: 'Use the enhanced panel',
    pickerHint: 'Turn it off to use the stock DSH model picker.',
    caretTitle: 'Smooth caret',
    caretHint: 'The caret glides with the text and follows the accent colour.',
    skinUnavailable: 'The appearance module is not loaded, so these settings are unavailable.',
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
  // The slot renderer binds the registration's inject face: every hooks key
  // becomes a use<Key> prop, and the form actions arrive as plain props.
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
  return h(P.SettingsForm, { labels, state, onSave: props.save, onDiscard: props.discard }, children)
}

function readPickerPreference() {
  try {
    return window.localStorage.getItem(PICKER_PREF) === 'native' ? 'native' : 'panel'
  } catch {
    return 'panel'
  }
}

function writePickerPreference(value) {
  try {
    window.localStorage.setItem(PICKER_PREF, value)
  } catch {
    /* private mode: the choice still applies for this page */
  }
  try {
    window.dispatchEvent(new CustomEvent(PICKER_EVENT))
  } catch {
    /* no CustomEvent: the seat picks it up on the next mount */
  }
}

function skinFacade() {
  return typeof window === 'undefined' ? undefined : window.__DSH_ACP_BRIDGE_SKIN__
}

function readSkin(skin) {
  if (!skin) return null
  try {
    return {
      enabled: skin.getEnabled() === true,
      smoothCaret: skin.getSmoothCaret() === true,
      accent: skin.getAccent() || '',
    }
  } catch {
    return null
  }
}

function SwitchRow(props) {
  const { title, hint, checked, disabled, onChange } = props
  const control =
    typeof P.Switch === 'function'
      ? h(P.Switch, { checked, disabled, label: title, onChange })
      : h('button', {
          type: 'button',
          role: 'switch',
          'aria-checked': checked,
          'aria-label': title,
          disabled,
          className: 'acpb-toggle' + (checked ? ' is-on' : ''),
          onClick: () => onChange(!checked),
        })
  return h(
    'div',
    { className: 'acpb-pref' },
    h(
      'div',
      { className: 'acpb-prefText' },
      h('div', { className: 'acpb-prefTitle' }, title),
      h('div', { className: 'acpb-prefHint' }, hint),
    ),
    control,
  )
}

function AppearancePanel() {
  const t = pickCopy()
  const skin = useMemo(skinFacade, [])
  const [state, setState] = useState(() => readSkin(skin))
  const [picker, setPicker] = useState(readPickerPreference)
  useEffect(() => {
    if (!skin || typeof skin.subscribe !== 'function') return undefined
    return skin.subscribe(() => setState(readSkin(skin)))
  }, [skin])
  if (!skin || !state) {
    return h('p', { className: 'acpb-note' }, t.skinUnavailable)
  }
  return h(
    'div',
    { className: 'acpb-panel' },
    h(SwitchRow, {
      title: t.skinToggle,
      hint: t.skinHint,
      checked: state.enabled,
      onChange: (next) => skin.setEnabled(next),
    }),
    h(
      'div',
      { className: 'acpb-pref' },
      h(
        'div',
        { className: 'acpb-prefText' },
        h('div', { className: 'acpb-prefTitle' }, t.accentTitle),
        h('div', { className: 'acpb-prefHint' }, t.accentHint),
      ),
      h(
        'div',
        { className: 'acpb-swatches' },
        ACCENT_SWATCHES.map((color) =>
          h('button', {
            key: color || 'default',
            type: 'button',
            className:
              'acpb-swatch' +
              (color === '' ? ' is-default' : '') +
              ((state.accent || '') === color ? ' is-selected' : ''),
            style: color === '' ? undefined : { background: color },
            'aria-label': color === '' ? t.accentDefault : color,
            title: color === '' ? t.accentDefault : color,
            onClick: () => skin.setAccent(color === '' ? null : color),
          }),
        ),
      ),
    ),
    h(SwitchRow, {
      title: t.pickerToggle,
      hint: t.pickerHint,
      checked: picker !== 'native',
      onChange: (next) => {
        const value = next ? 'panel' : 'native'
        setPicker(value)
        writePickerPreference(value)
      },
    }),
    h(SwitchRow, {
      title: t.caretTitle,
      hint: t.caretHint,
      checked: state.smoothCaret,
      onChange: (next) => skin.setSmoothCaret(next),
    }),
  )
}

function AgentsPanel() {
  const t = pickCopy()
  const [state, setState] = useState({ loading: true, agents: [], error: null })
  const load = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }))
    fetch(AGENTS_ROUTE, { headers: { accept: 'application/json' } })
      .then((res) => res.json())
      .then((data) => {
        const agents = Array.isArray(data && data.agents) ? data.agents : []
        setState({ loading: false, agents, error: null })
      })
      .catch((error) => setState({ loading: false, agents: [], error: String((error && error.message) || error) }))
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
      h(
        'div',
        null,
        h('div', { className: 'acpb-cardTitle' }, t.agentsTitle),
        h('p', { className: 'acpb-note' }, t.agentsHint),
      ),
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
  const entries = useMemo(
    () => (typeof window !== 'undefined' && Array.isArray(window.__DSH_ACP_BRIDGE_UI__) ? window.__DSH_ACP_BRIDGE_UI__.slice() : []),
    [],
  )
  const sessionEntry = entries.find((entry) => entry.id === 'session-manager')
  const tabs = [
    { id: 'config', label: t.tabConfig },
    sessionEntry ? { id: 'sessions', label: t.tabSessions } : null,
    { id: 'appearance', label: t.tabAppearance },
    { id: 'agents', label: t.tabAgents },
  ].filter(Boolean)
  let body = null
  if (tab === 'config') body = h(ConfigPanel, { ...props, t })
  else if (tab === 'agents') body = h(AgentsPanel, null)
  else if (tab === 'appearance') body = h(AppearancePanel, null)
  else if (tab === 'sessions' && sessionEntry) body = h(sessionEntry.Component, { id: 'session-manager', close: props.close })
  return h(
    'div',
    { className: 'acpb-root' },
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

const CSS = [
  '.acpb-root{display:flex;flex-direction:column;gap:2px;max-width:760px;padding:2px 2px 28px;color:var(--dsw-alias-label-primary)}',
  '.acpb-tabs{display:flex;gap:20px;border-bottom:0.5px solid var(--dsw-alias-border-l2)}',
  '.acpb-tab{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;line-height:20px;padding:6px 0 8px;margin-bottom:-0.5px;border-bottom:1.5px solid transparent;cursor:pointer}',
  '.acpb-tab:hover{color:var(--dsw-alias-label-primary)}',
  '.acpb-tab.is-active{color:var(--dsw-alias-label-primary);font-weight:600;border-bottom-color:var(--dsw-alias-state-business-primary)}',
  '.acpb-body{min-width:0;padding-top:4px}',
  '.acpb-panel{display:flex;flex-direction:column}',
  '.acpb-pref{display:flex;align-items:center;justify-content:space-between;gap:24px;padding:14px 0;border-bottom:0.5px solid var(--dsw-alias-border-l2)}',
  '.acpb-pref:last-child{border-bottom:0}',
  '.acpb-prefText{display:flex;flex-direction:column;gap:3px;min-width:0}',
  '.acpb-prefTitle{font-size:14px;line-height:20px}',
  '.acpb-prefHint{font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
  '.acpb-swatches{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px}',
  '.acpb-swatch{box-sizing:border-box;width:22px;height:22px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:50%;background-clip:padding-box;cursor:pointer}',
  '.acpb-swatch.is-default{background:linear-gradient(135deg,#ffffff 0 47%,#c4c8ce 47% 53%,#1b1c1f 53% 100%)}',
  '.acpb-swatch.is-selected{box-shadow:0 0 0 2px var(--dsw-alias-bg-base),0 0 0 3.5px var(--dsw-alias-label-primary)}',
  '.acpb-toggle{position:relative;flex:none;width:36px;height:20px;padding:0;border:1px solid var(--dsw-alias-border-l2);border-radius:999px;background:var(--dsw-alias-bg-layer-3);cursor:pointer}',
  '.acpb-toggle.is-on{background:var(--dsw-alias-state-business-primary);border-color:transparent}',
  '.acpb-note{margin:0;font-size:12px;line-height:1.55;color:var(--dsw-alias-label-tertiary)}',
  '.acpb-error{margin:0;font-size:12px;color:var(--dsw-alias-state-error-primary)}',
  '.acpb-agents{display:flex;flex-direction:column;gap:12px;padding-top:8px}',
  '.acpb-agentsHead{display:flex;align-items:flex-start;justify-content:space-between;gap:16px}',
  '.acpb-cardTitle{font-size:14px;font-weight:600;margin:0 0 4px}',
  '.acpb-btn{appearance:none;border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);border-radius:8px;padding:5px 12px;font:inherit;font-size:12px;cursor:pointer;flex:none}',
  '.acpb-btn:disabled{opacity:.55;cursor:default}',
  '.acpb-agentList{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}',
  '.acpb-agent{border:0.5px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-layer-1)}',
  '.acpb-agentHead{display:flex;align-items:center;justify-content:space-between;gap:10px}',
  '.acpb-agentName{font-size:13px;font-weight:620}',
  '.acpb-agentStatus{font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}',
  '.acpb-agentStatus[data-status="ready"]{color:var(--dsw-alias-state-business-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-business-primary) 45%,transparent)}',
  '.acpb-agentStatus[data-status="adapter"]{color:var(--dsw-alias-state-warn-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 45%,transparent)}',
  '.acpb-agentMeta{margin-top:4px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
  '.acpb-agentPath{margin-top:2px;font-size:11px;color:var(--dsw-alias-label-tertiary);word-break:break-all}',
  '.acpb-agentHint{margin-top:4px;font-size:11px;color:var(--dsw-alias-label-tertiary)}',
].join('\n')

function BridgeIcon({ size = 16 }) {
  return h(
    'svg',
    { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
    h('path', { d: 'M3 4.5h10M3 8h6.5M3 11.5h9', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
  )
}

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
  const pageProps = () => (controller ? { hooks: { acpConfig: controller.store }, ...controller.actions } : {})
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
