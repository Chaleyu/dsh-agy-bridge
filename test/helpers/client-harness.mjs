// A small DOM/React harness for executing the prebuilt client.js in node:test.
//
// It is deliberately permissive: the goal is to prove the bundle registers the
// package id and that its factory mounts all three inner halves, not to model
// the real browser. Anything the inner halves touch structurally (slots,
// locale, effects) is recorded.

function styleStub() {
  return { setProperty() {}, removeProperty() {}, getPropertyValue: () => '', cssText: '' };
}

function elementStub(tag = 'div') {
  const node = {
    tagName: String(tag).toUpperCase(), style: styleStub(), dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    children: [], childNodes: [], attributes: {}, textContent: '', innerHTML: '', value: '',
    checked: false, disabled: false, hidden: false,
    appendChild(child) { this.children.push(child); return child; },
    append(...children) { this.children.push(...children); },
    prepend() {}, insertBefore(child) { this.children.push(child); return child; },
    removeChild() {}, remove() {}, replaceChildren() {},
    setAttribute(key, value) { this.attributes[key] = value; },
    getAttribute(key) { return this.attributes[key] ?? null; },
    removeAttribute() {}, hasAttribute: () => false,
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
    focus() {}, blur() {}, click() {},
    querySelector: () => null, querySelectorAll: () => [], closest: () => null,
    matches: () => false, contains: () => false,
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 }),
    scrollIntoView() {}, getAnimations: () => [], select() {}, setSelectionRange() {},
    insertAdjacentHTML() {},
    offsetWidth: 0, offsetHeight: 0, clientWidth: 0, clientHeight: 0, scrollTop: 0, scrollHeight: 0,
  };
  Object.defineProperty(node, 'firstChild', { get() { return this.children[0] ?? null; } });
  Object.defineProperty(node, 'lastChild', { get() { return this.children.at(-1) ?? null; } });
  return node;
}

class ComponentStub {
  constructor(props) { this.props = props ?? {}; this.state = {}; this.context = {}; }
  setState(next) { Object.assign(this.state, typeof next === 'function' ? next(this.state, this.props) : next); }
  forceUpdate() {}
  componentDidMount() {}
  componentWillUnmount() {}
  shouldComponentUpdate() { return true; }
}

function reactStub() {
  return {
    Component: ComponentStub, PureComponent: ComponentStub,
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
    cloneElement: (element) => element, isValidElement: () => true, createRef: () => ({ current: null }),
    Fragment: 'Fragment', StrictMode: 'StrictMode', Suspense: 'Suspense', version: '19.0.0',
    useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
    useEffect() {}, useLayoutEffect() {}, useInsertionEffect() {},
    useMemo: (fn) => fn(), useCallback: (fn) => fn, useRef: (value) => ({ current: value }),
    useContext: () => ({}), createContext: (value) => ({ Provider: 'Provider', Consumer: 'Consumer', value }),
    forwardRef: (fn) => fn, memo: (fn) => fn, useId: () => 'id', useReducer: (_reducer, initial) => [initial, () => {}],
    useTransition: () => [false, (fn) => fn()], useDeferredValue: (value) => value,
    startTransition: (fn) => fn(), useSyncExternalStore: (_subscribe, get) => get(),
    useImperativeHandle() {},
    Children: { map: (children, fn) => [].concat(children ?? []).map(fn), toArray: (children) => [].concat(children ?? []) },
  };
}

export async function mountClientBundle(file, options = {}) {
  const source = await (await import('node:fs/promises')).readFile(file, 'utf8');
  const code = options.inspectZui
    ? source.replace('function parseQuota(payload)', 'window.inspectZui = { parseQuota, QuotaPanel, orderProviders, makeT, scopeActivity, deriveActivity, createForeignSlots, renderForeign, renderModelOption, VendorLogo }; function parseQuota(payload)')
    : source;

  const document = {
    head: elementStub('head'), body: elementStub('body'), documentElement: elementStub('html'),
    fonts: { add() {}, ready: Promise.resolve() }, adoptedStyleSheets: [],
    createElement: (tag) => elementStub(tag), createElementNS: (_ns, tag) => elementStub(tag),
    createTextNode: (text) => ({ nodeType: 3, textContent: text }),
    createComment: (text) => ({ nodeType: 8, textContent: text }),
    createDocumentFragment: () => elementStub('fragment'),
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
    addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true,
    activeElement: null, visibilityState: 'visible', hasFocus: () => true,
  };
  document.activeElement = document.body;

  const store = new Map(Object.entries(options.storage ?? {}));
  const listeners = new Map();
  const window = {
    document,
    localStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
      clear: () => store.clear(),
      key: (index) => [...store.keys()][index] ?? null,
      get length() { return store.size; },
    },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}, queueMicrotask,
    getComputedStyle: () => styleStub(),
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    location: { href: 'http://localhost/', origin: 'http://localhost', pathname: '/', search: '', hash: '' },
    performance: { now: () => Date.now() },
    devicePixelRatio: 1, innerWidth: 1440, innerHeight: 900,
    addEventListener: (type, fn) => {
      const bucket = listeners.get(type) ?? [];
      bucket.push(fn);
      listeners.set(type, bucket);
    },
    removeEventListener: (type, fn) => {
      const bucket = listeners.get(type) ?? [];
      const at = bucket.indexOf(fn);
      if (at >= 0) bucket.splice(at, 1);
    },
    dispatchEvent: (event) => {
      for (const fn of (listeners.get(event.type) ?? []).slice()) fn(event);
      return true;
    },
  };

  const loads = [];
  window.__ModuleLoader__ = Object.freeze({ load: (registration) => { loads.push(registration); } });

  const noop = () => {};
  const globals = {
    window, document,
    localStorage: window.localStorage,
    matchMedia: window.matchMedia,
    getComputedStyle: window.getComputedStyle,
    requestAnimationFrame: window.requestAnimationFrame,
    cancelAnimationFrame: window.cancelAnimationFrame,
    MutationObserver: class { observe() {} disconnect() {} takeRecords() { return []; } },
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } },
    CSS: { supports: () => false, escape: (value) => String(value) },
    fetch: window.fetch,
    requestIdleCallback: (fn) => { fn({ didTimeout: false, timeRemaining: () => 0 }); return 1; },
    cancelIdleCallback: noop,
    HTMLElement: class {}, HTMLStyleElement: class {}, Element: class {}, Node: class {},
    Event: class { constructor(type) { this.type = type; } },
    KeyboardEvent: class { constructor(type, init) { Object.assign(this, init, { type }); } },
    CustomEvent: class { constructor(type, init) { Object.assign(this, init, { type }); } },
  };
  const previous = new Map();
  for (const [key, value] of Object.entries(globals)) {
    previous.set(key, globalThis[key]);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }

  const React = reactStub();
  const ReactDOM = { createRoot: () => ({ render() {}, unmount() {} }), createPortal: (node) => node, flushSync: (fn) => fn() };
  // The settings page builds a SettingsFormModel over ctx.configForms; give it a
  // constructible stub so apply() can mount without the real renderer.
  class SettingsFormModelStub {
    constructor(scope, fields) { this.scope = scope; this.fields = fields; }
    bind() { return { getSnapshot: () => null, subscribe: () => () => {} }; }
    shell() { return { status: 'ready', writable: true, dirty: false, saving: false }; }
    field() { return {}; }
    actions() { return { save: noop, discard: noop, edit: noop, resetField: noop }; }
    dispose() {}
  }
  const primitives = new Proxy({}, {
    get: (_target, key) => (key === 'SettingsFormModel' ? SettingsFormModelStub : () => null),
  });
  const require = (name) => {
    if (name === 'react') return React;
    if (name === 'react-dom') return ReactDOM;
    if (name === 'react/jsx-runtime' || name === 'react/jsx-dev-runtime') {
      return { jsx: React.createElement, jsxs: React.createElement, jsxDEV: React.createElement, Fragment: 'Fragment' };
    }
    if (name === 'react-dom/client') return ReactDOM;
    if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives;
    throw new Error('unexpected require: ' + name);
  };

  const registered = [];
  let activeOwned = null;
  const failures = [];
  const configNamespaces = [];
  const teamCalls = [];
  const injectCalls = [];
  const services = new Proxy(
    {},
    { get: () => () => undefined },
  );
  const ctx = {
    slots: {
      inject: (slot, setup) => {
        const owned = [];
        const register = (entry) => {
          const record = { slot, name: entry?.name ?? null, id: entry?.id ?? null, key: entry?.key ?? null, live: true, disposed: false };
          registered.push(record);
          owned.push(record);
          return () => { record.disposed = true; record.live = false; };
        };
        activeOwned = owned;
        try {
          setup(register);
        } catch (error) {
          failures.push(slot + ': ' + error.message);
        } finally {
          activeOwned = null;
        }
        // Mirrors the loader: the inject callback's disposer withdraws every
        // registration it made.
        return () => { for (const record of owned) { record.disposed = true; record.live = false; } };
      },
      register: (entry, Component) => {
        const record = { Component, slot: 'direct', inject: entry?.inject, name: entry?.name ?? null, id: entry?.id ?? null, key: entry?.key ?? null, live: true, disposed: false };
        registered.push(record);
        // A register made while an inject callback runs belongs to that
        // callback's disposer, exactly like the real loader.
        if (activeOwned) activeOwned.push(record);
        return () => { record.disposed = true; record.live = false; };
      },
    },
    locale: { register: () => () => {}, bind: () => (key) => key, current: 'zh', get: () => 'zh', getSnapshot: () => ({ active: 'zh' }), subscribe: () => () => {} },
    effect: (fn) => {
      try { return fn(); } catch (error) { failures.push('effect: ' + error.message); return () => {}; }
    },
    on: options.on ?? (() => () => {}), emit() {}, get: () => undefined,
    inject: (services, callback) => {
      injectCalls.push([...services]);
      if (services.some((name) => options.missingServices?.includes(name))) return undefined;
      const result = callback(ctx);
      // Mirrors cordis fiber._execute: only a disposer, nothing, a promise
      // or an iterable is a valid effect body; anything else fails the fiber.
      if (
        result === null || result === undefined || typeof result === 'function' ||
        typeof result.then === 'function' || typeof result[Symbol.iterator] === 'function'
      ) return result;
      failures.push('Invalid effect: ' + Object.prototype.toString.call(result));
      return undefined;
    },
    configForms: {
      get: (ns) => {
        configNamespaces.push(ns);
        return { ns };
      },
    },
    uiSession: { adapter: { current: options.main } },
    accountUi: options.accountUi,
    modelDirectories: options.modelDirectories,
    sessions: options.sessions ?? services, uiWorkspace: services, layout: services, connection: services,
    remote: {
      account: options.account,
      subagents: options.subagents,
      agentTeams: {
        setEnabled: async (sessionId, enabled) => {
          teamCalls.push([sessionId, enabled]);
          return { ok: true };
        },
      },
    },
  };

  // The inner halves touch document at factory time and again inside apply, so
  // both run while the stubs are installed.
  let module;
  try {
    new Function('window', 'document', 'require', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', code)(
      window, document, require, window.setTimeout, window.clearTimeout, window.setInterval, window.clearInterval,
    );
    module = loads[0].factory(require);
    module.apply(ctx);
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete globalThis[key];
      else Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    }
  }

  return { registered, failures, configNamespaces, teamCalls, injectCalls, registrations: loads, module, window };
}
