import React, { useCallback, useEffect, useMemo, useState } from 'react'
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

const FIELDS = ['poolSize', 'idleMinutes']

const ACCENT_SWATCHES = ['', '#4176e6', '#7c5cff', '#2bb673', '#f59e0b', '#e2557f', '#ef4444']

const COPY = {
  zh: {
    label: 'ACP Bridge',
    bridgeConfigTitle: '桥接配置',
    poolSize: ['并发上限', '所有 ACP 后端共享，可设为 1 至 8。'],
    idleMinutes: ['空闲回收（分钟）', '超过此时间后关闭空闲会话，填 0 保持常驻。'],
    unavailable: '当前部署没有提供该配置命名空间。',
    readOnly: '该部署的设置为只读。',
    save: '保存',
    saving: '保存中…',
    saveFailed: '保存未被接受，请检查标记的字段。',
    reset: '恢复默认',
    overridden: '已覆盖',
    invalidNumber: '请输入数字，留空表示使用默认值。',
    agentsTitle: '本地 ACP Agent',
    agentsRefresh: '重试',
    agentsEmpty: '当前没有已挂载的 ACP 提供方。',
    agentsError: '无法加载已挂载的提供方',
    loading: '加载中…',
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
    bridgeConfigTitle: 'Bridge settings',
    poolSize: ['Concurrency limit', 'Allow 1 to 8 simultaneous requests across all ACP backends.'],
    idleMinutes: ['Idle timeout (minutes)', 'Close idle sessions after this interval. Set to 0 to keep them open.'],
    unavailable: 'This deployment does not serve that configuration namespace.',
    readOnly: 'Settings are read-only on this deployment.',
    save: 'Save',
    saving: 'Saving…',
    saveFailed: 'The deployment rejected these values; the marked fields were kept for fixing.',
    reset: 'Reset to default',
    overridden: 'Overridden',
    invalidNumber: 'Enter a number, or leave it empty for the default.',
    agentsTitle: 'Local ACP agents',
    agentsRefresh: 'Retry',
    agentsEmpty: 'No ACP providers are mounted.',
    agentsError: 'Could not load mounted providers',
    loading: 'Loading…',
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
  if (typeof P.settingsNumberField !== 'function') return null
  const form = new P.SettingsFormModel(formScope, FIELDS.map(key => P.settingsNumberField(key)))
  const store = form.bind(() => {
    const projection = { ...form.shell(), fields: {} }
    for (const key of FIELDS) {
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
  for (const key of FIELDS) {
    const [label, hint] = t[key]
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

function Section({ title, children }) {
  return h('section', { className: 'acpb-section' },
    h('h3', { className: 'acpb-sectionTitle' }, title), children)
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

function AgentsSection({ t }) {
  const [agents, setAgents] = useState(null)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch(AGENTS_ROUTE, { signal: controller.signal, headers: { accept: 'application/json' } })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (controller.signal.aborted) return
        if (!data?.ok || !Array.isArray(data.agents)) throw new Error('Invalid provider list')
        setAgents(data.agents.filter(agent => agent?.provider))
      })
      .catch(() => { if (!controller.signal.aborted) setAgents(false) })
    return () => controller.abort()
  }, [attempt])
  let content
  if (agents === false) {
    content = h('div', { role: 'alert', className: 'acpb-error' }, t.agentsError,
      h(P.Button, { variant: 'outline', size: 'sm', onClick: () => { setAgents(null); retry(attempt + 1) } }, t.agentsRefresh))
  } else if (!agents?.length) {
    content = h('p', { className: 'acpb-sectionIntro', role: 'status' }, agents ? t.agentsEmpty : t.loading)
  } else {
    content = h('ul', { className: 'acpb-agentList' }, agents.map(agent =>
      h('li', { key: agent.id, className: 'acpb-agent' },
        h('span', { className: 'acpb-agentName' }, agent.name),
        h('code', { className: 'acpb-agentId' }, agent.provider))))
  }
  return h(Section, { title: t.agentsTitle }, content)
}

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

function AppearanceSettings({ t }) {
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
  return h('div', { className: 'acpb-root' },
    h(AgentsSection, { t }),
    h(Section, { title: t.bridgeConfigTitle }, h(ConfigPanel, { ...props, t })),
    h(AppearanceSettings, { t }))
}

const CSS = [
  '.acpb-root{min-width:0;overflow-wrap:anywhere;display:flex;flex-direction:column;gap:20px;max-width:720px;color:var(--dsw-alias-label-primary)}',
  '.acpb-section{display:flex;flex-direction:column;min-width:0}',
  '.acpb-sectionTitle{margin:0 0 8px;font-size:16px;line-height:24px;font-weight:500;color:var(--dsw-alias-label-primary)}',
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
  '.acpb-error{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:12px;line-height:18px;color:var(--dsw-alias-state-error-primary)}',
  '.acpb-agentList{list-style:none;margin:4px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,12rem),1fr));gap:8px}',
  '.acpb-agent{min-width:0;border:0.5px solid var(--dsw-alias-settings-card-stroke);background:var(--dsw-alias-settings-card-fill);border-radius:var(--dsw-radius-xl);padding:12px 14px}',
  '.acpb-agentName{font-size:14px;line-height:22px;font-weight:500}',
  '.acpb-agentId{display:block;margin-top:2px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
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

