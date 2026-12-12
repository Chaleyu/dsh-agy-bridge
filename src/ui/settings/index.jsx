/**
 * ACP Bridge settings surface: one settings.section with three tabs, one per
 * capability the merged package ships:
 *
 *   ACP 桥接   bridge configuration form + local ACP agent discovery
 *   会话管理   the session manager panel (contributed via window.__DSH_ACP_BRIDGE_UI__)
 *   界面美化   layout/composer enhancements
 *
 * Everything is drawn with @deepseek-ai/dsh-client-ui-primitives (SegmentedTabs,
 * Switch, Button, SettingsForm, SettingsValueField) and the same row geometry the
 * native General settings use, so the page reads as part of DSH settings.
 *
 * Attribution stays in code and docs only: the layout enhancement is adapted from
 * dsh-islands-ui (MIT) and the composer enhancements from dsh-zui / ZCode
 * (Apache-2.0); see NOTICE.md and THIRD-PARTY-NOTICES.md. User-facing copy never
 * names those upstreams.
 */
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import * as P from '@deepseek-ai/dsh-client-ui-primitives'

export const inject = ['slots']

const SECTION_ID = 'acp-bridge'
// Settings namespaces are Host loader entry ids; the bundle patch inserts - id: acp-bridge.
const CONFIG_NS = 'acp-bridge'
const AGENTS_ROUTE = '/api/dsh-acp-bridge/agents'
// Preferences shared with the vendored composer module (same key = same event name).
const PICKER_PREF = 'acp-bridge:model-picker'
const QUOTA_PREF = 'acp-bridge:sidebar-quota'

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
  ['poolSize', '并发上限', '所有后端、深度搜索、子代理与图片调用共享的并发上限。'],
  ['idleMinutes', '空闲回收（分钟）', '空闲多久后关闭 ACP 会话，0 表示常驻。'],
  ['batchWindowMs', '合批窗口（毫秒）', '把并发的 MCP 工具调用合并为一次 DSH 并行批次。'],
  ['startupTimeoutMs', '启动超时（毫秒）', 'agy acp 握手与 session/new 的超时。'],
  ['requestTimeoutMs', '单轮超时（毫秒）', '0 表示不设适配器超时，交给 DSH 取消。'],
  ['maxToolOutputBytes', '工具输出上限（字节）', '0 表示不限制。'],
  ['maxContextWindow', '上下文窗口上限', '对外声明的上下文长度，避免 agy 静默截断。'],
]

const EN_FIELDS = {
  providerId: ['Provider ID', 'DSH route ID. Defaults to agy-acp.'],
  agyPath: ['agy path', 'Leave blank to search ~/.local/bin and PATH.'],
  workingDirectory: ['Working directory', 'Leave blank to use a temporary directory.'],
  defaultModel: ['Default model', 'Auxiliary requests use the first available family when blank.'],
  defaultEffort: ['Default reasoning effort', 'low | medium | high | xhigh'],
  proxy: ['HTTP proxy', 'Proxy for the agy process, for example http://127.0.0.1:7890.'],
  poolSize: ['Concurrency limit', 'Shared by all backends, search, subagents and image requests.'],
  idleMinutes: ['Idle timeout (minutes)', 'Close idle ACP sessions. Set to 0 to keep them open.'],
  batchWindowMs: ['Batch window (ms)', 'Group concurrent MCP calls into a parallel DSH batch.'],
  startupTimeoutMs: ['Startup timeout (ms)', 'Time allowed for the ACP handshake and session creation.'],
  requestTimeoutMs: ['Turn timeout (ms)', 'Set to 0 to let DSH control cancellation.'],
  maxToolOutputBytes: ['Tool output limit (bytes)', 'Set to 0 for no limit.'],
  maxContextWindow: ['Context window limit', 'Cap the advertised context size to avoid silent truncation.']
}

const ALL_FIELDS = [...TEXT_FIELDS.map(([key]) => key), ...NUMBER_FIELDS.map(([key]) => key)]

const ACCENT_SWATCHES = ['', '#4176e6', '#7c5cff', '#2bb673', '#f59e0b', '#e2557f', '#ef4444']

const COPY = {
  zh: {
    label: 'ACP Bridge',
    tabsLabel: 'ACP Bridge 设置',
    tabBridge: 'ACP 桥接',
    tabSessions: '会话管理',
    tabBeautify: '界面美化',
    bridgeConfigTitle: '桥接配置',
    bridgeConfigIntro: '通过官方 agy acp 接入 Antigravity。修改后保存，下次建立 ACP 会话时生效。',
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
    agentsHint: '显示本机命令和当前已挂载的提供方。重新扫描可检测新安装的命令，重启 DSH 后按 additionalAcpAgents 配置挂载。',
    agentMounted: '已挂载为 {provider}',
    agentsRefresh: '重新扫描',
    agentsEmpty: '没有发现可用的 agent。',
    agentsError: '扫描失败',
    statusready: '可用',
    statusadapter: '缺少 ACP 适配器',
    statusmissing: '未安装',
    loading: '扫描中…',
    sessionsUnavailable: '会话管理模块没有加载。',
    layoutGroup: '布局',
    composerGroup: '输入区',
    sidebarGroup: '侧栏',
    skinToggle: '布局美化',
    skinHint: '重排侧栏、对话区与输入框的层次与间距。关闭后立即恢复 DSH 默认布局，其余设置会保留。',
    accentTitle: '强调色',
    accentHint: '用于选中状态、滑块与发送按钮。',
    accentDefault: '跟随主题',
    caretTitle: '平滑输入光标',
    caretHint: '光标随文字平滑滑动，颜色跟随强调色。',
    pickerTitle: '增强模型选择器',
    pickerHint: '厂商图标双栏面板与思考强度滑杆，兼容原生模型菜单的插件选项（如智能体团队）。关闭后使用 DSH 原生模型选择器。',
    quotaTitle: '侧栏显示 GLM 额度',
    quotaHint: '在工作区列表顶部显示 GLM Coding Plan 的 5 小时 / 每周 / 工具额度；未配置凭据时自动隐藏。',
    skinUnavailable: '布局模块没有加载，此项暂不可用。',
  },
  en: {
    label: 'ACP Bridge',
    tabsLabel: 'ACP Bridge settings',
    tabBridge: 'ACP Bridge',
    tabSessions: 'Sessions',
    tabBeautify: 'Interface',
    bridgeConfigTitle: 'Bridge configuration',
    bridgeConfigIntro: 'Connects Antigravity through the official agy acp. Saved values apply to the next ACP session.',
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
    agentsHint: 'Shows local commands and the providers mounted in this profile. Rescan after installing a command. Restart DSH to apply additionalAcpAgents.',
    agentMounted: 'Mounted as {provider}',
    agentsRefresh: 'Rescan',
    agentsEmpty: 'No usable agent found.',
    agentsError: 'Scan failed',
    statusready: 'Ready',
    statusadapter: 'ACP adapter missing',
    statusmissing: 'Not installed',
    loading: 'Scanning…',
    sessionsUnavailable: 'The session manager module is not loaded.',
    layoutGroup: 'Layout',
    composerGroup: 'Composer',
    sidebarGroup: 'Sidebar',
    skinToggle: 'Refined layout',
    skinHint: 'Reworks spacing and layering of the sidebar, conversation and composer. Turning it off restores the stock layout immediately and keeps the other settings.',
    accentTitle: 'Accent',
    accentHint: 'Used by selection states, sliders and the send button.',
    accentDefault: 'Follow theme',
    caretTitle: 'Smooth caret',
    caretHint: 'The caret glides with the text and follows the accent colour.',
    pickerTitle: 'Enhanced model picker',
    pickerHint: 'Two-column panel with vendor icons and an effort slider; keeps plugin options of the native model menu (such as agent teams). Turn it off to use the stock picker.',
    quotaTitle: 'GLM quota in the sidebar',
    quotaHint: 'Shows the GLM Coding Plan 5-hour / weekly / tool quota above the workspace list; hidden while no credential is configured.',
    skinUnavailable: 'The layout module is not loaded, so this option is unavailable.',
  },
}

function pickCopy() {
  try {
    const lang = String((typeof document !== 'undefined' && document.documentElement.lang) || '')
    if (lang.toLowerCase().startsWith('zh')) return COPY.zh
    if (lang === '' && typeof navigator !== 'undefined' && String(navigator.language || '').toLowerCase().startsWith('zh')) return COPY.zh
  } catch {
    /* ignore */
  }
  return COPY.en
}

function createConfigController(scope) {
  let formScope = null
  try {
    formScope = scope.configForms.get(CONFIG_NS)
  } catch {
    formScope = null
  }
  if (!formScope || typeof P.SettingsFormModel !== 'function') return null
  const fields = []
  if (typeof P.settingsTextField === 'function') {
    for (const [key] of TEXT_FIELDS) fields.push(P.settingsTextField(key))
  }
  if (typeof P.settingsNumberField === 'function') {
    for (const [key] of NUMBER_FIELDS) fields.push(P.settingsNumberField(key))
  }
  if (fields.length === 0) return null
  const form = new P.SettingsFormModel(formScope, fields)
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
    return h('p', { className: 'acpb-sectionIntro' }, t.unavailable)
  }
  const children = []
  for (const [key, ...zh] of [...TEXT_FIELDS, ...NUMBER_FIELDS]) {
    const [label, hint] = t === COPY.zh ? zh : EN_FIELDS[key]
    const numeric = NUMBER_FIELDS.some(([name]) => name === key)
    children.push(
      h(P.SettingsValueField, {
        key,
        id: 'acpb-' + key,
        label,
        hint,
        numeric,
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

// ---- shared preference helpers --------------------------------------------

function readPref(key, fallback) {
  try {
    const value = window.localStorage.getItem(key)
    return value === null ? fallback : value
  } catch {
    return fallback
  }
}

function writePref(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    /* private mode: the choice still applies for this page */
  }
  try {
    window.dispatchEvent(new CustomEvent(key))
  } catch {
    /* no CustomEvent: consumers pick it up on the next mount */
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

// ---- native-looking building blocks ----------------------------------------

function Section({ title, intro, action, children }) {
  return h(
    'section',
    { className: 'acpb-section' },
    title || action
      ? h('div', { className: 'acpb-sectionHead' },
          h('div', { className: 'acpb-sectionText' },
            title ? h('h3', { className: 'acpb-sectionTitle' }, title) : null,
            intro ? h('p', { className: 'acpb-sectionIntro' }, intro) : null),
          action || null)
      : null,
    children,
  )
}

function Row({ title, hint, control, disabled }) {
  return h(
    'div',
    { className: 'acpb-row', 'data-disabled': disabled ? 'true' : undefined },
    h('div', { className: 'acpb-rowText' },
      h('div', { className: 'acpb-rowTitle' }, title),
      hint ? h('div', { className: 'acpb-rowHint' }, hint) : null),
    h('div', { className: 'acpb-rowControl' }, control),
  )
}

function SwitchControl({ label, checked, disabled, onChange }) {
  if (typeof P.Switch === 'function') return h(P.Switch, { checked, disabled, label, onChange })
  return h('input', { type: 'checkbox', checked, disabled, 'aria-label': label, onChange: (event) => onChange(event.target.checked) })
}

function NativeButton({ children, onClick, disabled }) {
  if (typeof P.Button === 'function') return h(P.Button, { variant: 'outline', size: 'sm', onClick, disabled }, children)
  return h('button', { type: 'button', onClick, disabled }, children)
}

// ---- ACP 桥接 ---------------------------------------------------------------

function AgentsSection({ t }) {
  const [state, setState] = useState({ loading: true, agents: [], error: null })
  const request = useRef(null)
  const load = useCallback((force = false) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setState((prev) => ({ ...prev, loading: true, error: null }))
    fetch(force ? AGENTS_ROUTE + '?force=1' : AGENTS_ROUTE, { signal: controller.signal, headers: { accept: 'application/json' } })
      .then(async (res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.json()
      })
      .then((data) => {
        if (controller.signal.aborted) return
        if (!data?.ok || !Array.isArray(data.agents)) throw new Error(data?.error || t.agentsError)
        setState({ loading: false, agents: data.agents, error: null })
      })
      .catch((error) => !controller.signal.aborted && setState({ loading: false, agents: [], error: String((error && error.message) || error) }))
  }, [t.agentsError])
  useEffect(() => {
    load()
    return () => request.current?.abort()
  }, [load])
  const note = agent => t === COPY.zh ? agent.note : ({
    agy: 'Built-in ACP backend.',
    gemini: 'Runs with --experimental-acp.',
    claude: 'Requires claude-code-acp or claude-agent-acp.',
    codex: 'Requires @agentclientprotocol/codex-acp.',
    opencode: 'Runs with opencode acp.',
    'cursor-agent': 'No stable ACP entry point.',
  })[agent.id]
  const rows = state.agents.map((agent) =>
    h(
      'li',
      { key: agent.id, className: 'acpb-agent' },
      h('div', { className: 'acpb-agentHead' },
        h('span', { className: 'acpb-agentDot', 'data-status': agent.status, 'aria-hidden': 'true' }),
        h('span', { className: 'acpb-agentName' }, agent.name),
        h('span', { className: 'acpb-agentStatus', 'data-status': agent.status }, t['status' + agent.status] || agent.status)),
      agent.binary || agent.version ? h('div', { className: 'acpb-agentMeta' }, [agent.binary, agent.version].filter(Boolean).join(' · ')) : null,
      agent.path ? h('div', { className: 'acpb-agentPath' }, agent.path) : null,
      note(agent) ? h('div', { className: 'acpb-agentMeta' }, note(agent)) : null,
      agent.provider ? h('div', { className: 'acpb-agentMeta' }, t.agentMounted.replace('{provider}', agent.provider)) : null,
    ),
  )
  return h(
    Section,
    {
      title: t.agentsTitle,
      intro: t.agentsHint,
      action: h(NativeButton, { onClick: () => load(true), disabled: state.loading }, state.loading ? t.loading : t.agentsRefresh),
    },
    state.error ? h('p', { className: 'acpb-error', role: 'alert' }, t.agentsError + ': ' + state.error) : null,
    !state.loading && !state.error && state.agents.length === 0 ? h('p', { className: 'acpb-sectionIntro' }, t.agentsEmpty) : null,
    rows.length > 0 ? h('ul', { className: 'acpb-agentList' }, rows) : null,
  )
}

function BridgeTab(props) {
  const { t } = props
  return h(
    React.Fragment,
    null,
    h(AgentsSection, { t }),
    h(Section, { title: t.bridgeConfigTitle, intro: t.bridgeConfigIntro }, h(ConfigPanel, props)),
  )
}

// ---- 会话管理 ---------------------------------------------------------------

function SessionsTab({ t, entry, close }) {
  if (!entry) return h('p', { className: 'acpb-sectionIntro' }, t.sessionsUnavailable)
  return h('div', { className: 'acpb-embed' }, h(entry.Component, { id: 'session-manager', close }))
}

// ---- 界面美化 ---------------------------------------------------------------

function usePref(key, fallback) {
  const [value, setValue] = useState(() => readPref(key, fallback))
  useEffect(() => {
    const sync = () => setValue(readPref(key, fallback))
    window.addEventListener(key, sync)
    return () => window.removeEventListener(key, sync)
  }, [key, fallback])
  const set = useCallback((next) => {
    setValue(next)
    writePref(key, next)
  }, [key])
  return [value, set]
}

function BeautifyTab({ t }) {
  const skin = useMemo(skinFacade, [])
  const [state, setState] = useState(() => readSkin(skin))
  const [picker, setPicker] = usePref(PICKER_PREF, 'panel')
  const [quota, setQuota] = usePref(QUOTA_PREF, 'on')
  useEffect(() => {
    if (!skin || typeof skin.subscribe !== 'function') return undefined
    return skin.subscribe(() => setState(readSkin(skin)))
  }, [skin])
  const skinReady = Boolean(skin && state)
  const skinHint = (hint) => (skinReady ? hint : t.skinUnavailable)
  return h(
    React.Fragment,
    null,
    h(Section, { title: t.layoutGroup },
      h(Row, {
        title: t.skinToggle,
        hint: skinHint(t.skinHint),
        disabled: !skinReady,
        control: h(SwitchControl, { label: t.skinToggle, checked: skinReady && state.enabled, disabled: !skinReady, onChange: (next) => skin.setEnabled(next) }),
      }),
      h(Row, {
        title: t.accentTitle,
        hint: skinHint(t.accentHint),
        disabled: !skinReady,
        control: h('div', { className: 'acpb-swatches', role: 'radiogroup', 'aria-label': t.accentTitle },
          ACCENT_SWATCHES.map((color) =>
            h('button', {
              key: color || 'default',
              type: 'button',
              role: 'radio',
              disabled: !skinReady,
              'aria-checked': skinReady && (state.accent || '') === color,
              className: 'acpb-swatch' + (color === '' ? ' is-default' : ''),
              style: color === '' ? undefined : { background: color },
              'aria-label': color === '' ? t.accentDefault : color,
              title: color === '' ? t.accentDefault : color,
              onClick: () => skin.setAccent(color === '' ? null : color),
            }))),
      })),
    h(Section, { title: t.composerGroup },
      h(Row, {
        title: t.pickerTitle,
        hint: t.pickerHint,
        control: h(SwitchControl, { label: t.pickerTitle, checked: picker !== 'native', onChange: (next) => setPicker(next ? 'panel' : 'native') }),
      }),
      h(Row, {
        title: t.caretTitle,
        hint: skinHint(t.caretHint),
        disabled: !skinReady,
        control: h(SwitchControl, { label: t.caretTitle, checked: skinReady && state.smoothCaret, disabled: !skinReady, onChange: (next) => skin.setSmoothCaret(next) }),
      })),
    h(Section, { title: t.sidebarGroup },
      h(Row, {
        title: t.quotaTitle,
        hint: t.quotaHint,
        control: h(SwitchControl, { label: t.quotaTitle, checked: quota !== 'off', onChange: (next) => setQuota(next ? 'on' : 'off') }),
      })),
  )
}

// ---- page -------------------------------------------------------------------

function AcpSettingsPage(props) {
  const t = pickCopy()
  const tabsId = typeof useId === 'function' ? useId() : 'acpb'
  const [tab, setTab] = useState('bridge')
  const sessionEntry = useMemo(
    () => (typeof window !== 'undefined' && Array.isArray(window.__DSH_ACP_BRIDGE_UI__)
      ? window.__DSH_ACP_BRIDGE_UI__.find((entry) => entry.id === 'session-manager')
      : undefined),
    [],
  )
  const items = [
    { value: 'bridge', label: t.tabBridge },
    { value: 'sessions', label: t.tabSessions },
    { value: 'beautify', label: t.tabBeautify },
  ].map((item) => ({ ...item, id: tabsId + '-' + item.value, panelId: tabsId + '-' + item.value + '-panel' }))
  let body = null
  if (tab === 'bridge') body = h(BridgeTab, { ...props, t })
  else if (tab === 'sessions') body = h(SessionsTab, { t, entry: sessionEntry, close: props.close })
  else body = h(BeautifyTab, { t })
  const tabs = typeof P.SegmentedTabs === 'function'
    ? h(P.SegmentedTabs, { size: 'sm', label: t.tabsLabel, value: tab, onChange: (next) => setTab(next), items })
    : h('div', { role: 'tablist', 'aria-label': t.tabsLabel },
        items.map((item) => h('button', { key: item.value, id: item.id, type: 'button', role: 'tab', 'aria-selected': tab === item.value, onClick: () => setTab(item.value) }, item.label)))
  return h(
    'div',
    { className: 'acpb-root' },
    h('div', { className: 'acpb-tabs' }, tabs),
    h('div', { className: 'acpb-body', role: 'tabpanel', id: tabsId + '-' + tab + '-panel', 'aria-labelledby': tabsId + '-' + tab }, body),
  )
}

// Every colour resolves through --dsw-alias-* tokens, mirroring the native
// settings sections (General rows, Models cards).
const CSS = [
  '.acpb-root{min-width:0;overflow-wrap:anywhere;display:flex;flex-direction:column;gap:20px;max-width:720px;color:var(--dsw-alias-label-primary)}',
  '.acpb-tabs{display:flex;flex-wrap:wrap}',
  '.acpb-tabs [role=tablist]{flex-wrap:wrap;max-width:100%}',
  '.acpb-body{display:flex;flex-direction:column;gap:28px;min-width:0}',
  '.acpb-section{display:flex;flex-direction:column;min-width:0}',
  '.acpb-sectionHead{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:8px}',
  '.acpb-sectionText{min-width:0}',
  '.acpb-sectionTitle{margin:0;font-size:16px;line-height:24px;font-weight:500;color:var(--dsw-alias-label-primary)}',
  '.acpb-sectionIntro{margin:4px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
  '.acpb-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px;padding:16px 0;border-bottom:0.5px solid var(--dsw-alias-border-l2)}',
  '.acpb-row:last-child{border-bottom:0}',
  '.acpb-rowText{flex:1 1 14rem;min-width:0}',
  '.acpb-rowTitle{font-size:14px;line-height:20px}',
  '.acpb-row[data-disabled=true] .acpb-rowTitle{color:var(--dsw-alias-label-tertiary)}',
  '.acpb-rowHint{margin-top:4px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
  '.acpb-rowControl{max-width:100%;flex:none;display:flex;align-items:center}',
  '.acpb-swatches{display:flex;gap:8px;flex-wrap:wrap}',
  '.acpb-swatch{box-sizing:border-box;width:20px;height:20px;padding:0;border-radius:50%;border:0.5px solid var(--dsw-alias-border-l3);cursor:pointer}',
  '.acpb-swatch.is-default{background:conic-gradient(var(--dsw-alias-brand-primary) 0 50%,var(--dsw-alias-label-tertiary) 0)}',
  '.acpb-swatch[aria-checked=true]{box-shadow:0 0 0 2px var(--dsw-specific-settings-fill,var(--dsw-alias-bg-layer-1)),0 0 0 3.5px var(--dsw-alias-label-primary)}',
  '.acpb-swatch[disabled]{opacity:.4;cursor:default}',
  '.acpb-error{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}',
  '.acpb-agentList{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}',
  '.acpb-agent{border:0.5px solid var(--dsw-alias-settings-card-stroke);background:var(--dsw-alias-settings-card-fill);border-radius:var(--dsw-radius-xl);padding:12px 14px}',
  '.acpb-agentHead{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
  '.acpb-agentDot{flex:none;width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-label-tertiary)}',
  '.acpb-agentDot[data-status=ready]{background:var(--dsw-alias-state-success-primary)}',
  '.acpb-agentDot[data-status=adapter]{background:var(--dsw-alias-state-warn-primary)}',
  '.acpb-agentName{font-size:14px;line-height:22px;font-weight:500}',
  '.acpb-agentStatus{margin-left:auto;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
  '.acpb-agentMeta{margin-top:2px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
  '.acpb-agentPath{margin-top:2px;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);word-break:break-all}',
  '.acpb-embed{min-width:0}',
].join('\n')

function BridgeIcon({ size = 16 }) {
  return h(
    'svg',
    { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
    h('path', { d: 'M3 4.5h10M3 8h6.5M3 11.5h9', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
  )
}

export function apply(ctx) {
  // Registration must not depend on the optional pieces below: a churning
  // configForms service or a missing stylesheet host would otherwise remove
  // the whole settings row from the shell.
  let controller = null
  if (typeof ctx.inject === 'function') {
    ctx.inject(['configForms'], (scope) => {
      try {
        controller = createConfigController(scope)
      } catch (error) {
        console.warn('[dsh-acp-bridge] config controller unavailable', error)
      }
      return () => {
        const previous = controller
        controller = null
        previous?.form?.dispose()
      }
    })
  }
  try {
    const style = document.createElement('style')
    style.textContent = CSS
    document.head.appendChild(style)
    if (typeof ctx.effect === 'function') {
      ctx.effect(() => () => style.remove(), 'dsh-acp-bridge: settings surface teardown')
    }
  } catch (error) {
    console.warn('[dsh-acp-bridge] settings stylesheet skipped', error)
  }
  try {
    const pageProps = () => (controller ? { hooks: { acpConfig: controller.store }, ...controller.actions } : {})
    ctx.slots.inject('settings.section', () =>
      ctx.slots.register(
        { name: 'settings.section', id: SECTION_ID, order: 20, label: () => pickCopy().label, inject: pageProps },
        AcpSettingsPage,
      ),
    )
    ctx.slots.inject('settings.section.icon', () =>
      ctx.slots.register({ name: 'settings.section.icon', id: SECTION_ID }, (props) => h(BridgeIcon, props)),
    )
  } catch (error) {
    console.warn('[dsh-acp-bridge] settings section registration failed', error)
  }
}

