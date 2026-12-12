export interface ZuiQuotaConfig {
  endpoint?: string;
  apiKeyRef?: string;
  apiKey?: string;
  minIntervalSec?: number;
}

type Settings = Required<Omit<ZuiQuotaConfig, 'apiKey'>> & Pick<ZuiQuotaConfig, 'apiKey'>;
type Issue = { message: string; path: string[] };
type Success = {
  ok: true;
  configured: true;
  quota: unknown;
  fetchedAt: number;
  cached: boolean;
  stale?: true;
  lastError?: string;
};
type Result = Success | { ok: false; configured: boolean; error: string; fetchedAt: number };
type State = { cached: Success | null; inflight: Promise<Result> | null };

export interface QuotaContext {
  get(name: 'connection'):
    | {
        fetch: {
          register(route: {
            path: string;
            methods: string[];
            requestBody: 'buffered';
            fetch: (request: Request) => Promise<Response>;
          }): () => void;
        };
      }
    | undefined;
  get(name: 'credentials'): { resolve(ref: string): Promise<{ value?: string } | undefined> } | undefined;
}

const TAG = 'dsh-zui';
const DEFAULT_ENDPOINT = 'https://open.bigmodel.cn';
const DEFAULT_API_KEY_REF = 'ZAI_CODING_CN_API_KEY';
const DEFAULT_MIN_INTERVAL_SEC = 60;
const MIN_INTERVAL_SEC = 30;
const REQUEST_TIMEOUT_MS = 20_000;
const ROUTE_PATH = '/api/dsh-zui/quota';
const UPSTREAM_PATH = '/api/monitor/usage/quota/limit';
const MAX_UPSTREAM_MESSAGE = 200;
const REDACTED = '[redacted]';
const REF_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

const NOOP = () => {};

export const Config = {
  '~standard': {
    version: 1 as const,
    vendor: TAG,
    validate: validateConfig,
  },
};

function validateConfig(input: unknown) {
  const value = input ?? {};
  if (typeof value !== 'object' || Array.isArray(value)) {
    return { issues: [{ message: 'config must be an object', path: [] }] };
  }
  const out: Settings = {
    endpoint: DEFAULT_ENDPOINT,
    apiKeyRef: DEFAULT_API_KEY_REF,
    minIntervalSec: DEFAULT_MIN_INTERVAL_SEC,
  };
  const issues: Issue[] = [];
  const optionalText = (key: keyof Settings) => {
    const raw = (value as Record<string, unknown>)[key];
    if (raw === undefined || raw === null) return { given: false, text: '' };
    if (typeof raw !== 'string' || raw.trim() === '') {
      issues.push({ message: `${key} must be a non-empty string`, path: [key] });
      return { given: false, text: '' };
    }
    return { given: true, text: raw.trim() };
  };

  const endpoint = optionalText('endpoint');
  if (endpoint.given && !isHttpUrl(endpoint.text)) {
    issues.push({
      message: `endpoint must be an http(s) URL such as ${DEFAULT_ENDPOINT}`,
      path: ['endpoint'],
    });
  } else if (endpoint.given) out.endpoint = endpoint.text.replace(/\/+$/, '');

  const apiKeyRef = optionalText('apiKeyRef');
  if (apiKeyRef.given && !REF_NAME.test(apiKeyRef.text)) {
    issues.push({
      message: `apiKeyRef must be an environment-variable-style name such as ${DEFAULT_API_KEY_REF}`,
      path: ['apiKeyRef'],
    });
  } else if (apiKeyRef.given) out.apiKeyRef = apiKeyRef.text;

  const apiKey = optionalText('apiKey');
  if (apiKey.given) out.apiKey = apiKey.text;

  const interval = 'minIntervalSec' in value ? value.minIntervalSec : undefined;
  if (interval != null && (typeof interval !== 'number' || !Number.isFinite(interval) || interval <= 0)) {
    issues.push({
      message: `minIntervalSec must be a positive number of seconds (${MIN_INTERVAL_SEC} or more takes effect)`,
      path: ['minIntervalSec'],
    });
  } else if (typeof interval === 'number') {
    out.minIntervalSec = Math.max(MIN_INTERVAL_SEC, interval);
  }

  return issues.length > 0 ? { issues } : { value: out };
}

function isHttpUrl(text: string) {
  try {
    const { protocol } = new URL(text);
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

export const inject = ['connection', 'credentials'] as const;

export function apply(ctx: QuotaContext, config?: unknown) {
  const validated = validateConfig(config);
  if (validated.issues) {
    throw new Error(`${TAG}: invalid config: ${validated.issues.map((issue) => issue.message).join('; ')}`);
  }
  const settings = validated.value;

  const connection = ctx?.get?.('connection');
  if (typeof connection?.fetch?.register !== 'function') {
    console.warn(`${TAG}: connection service is unavailable; GET ${ROUTE_PATH} is not served (the UI is unaffected)`);
    return NOOP;
  }
  if (settings.apiKey) {
    console.warn(`${TAG}: config.apiKey is set in plain config; prefer a credential reference (apiKeyRef)`);
  }
  const state: State = { cached: null, inflight: null };
  return connection.fetch.register({
    path: ROUTE_PATH,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: (request) => serve(ctx, settings, state, request),
  });
}

async function serve(ctx: QuotaContext, settings: Settings, state: State, request: Request) {
  let payload;
  try {
    payload = await getQuota(ctx, settings, state, wantsForce(request));
  } catch (error) {
    payload = {
      ok: false,
      configured: true,
      error: redact(`internal error: ${describe(error)}`, settings.apiKey),
      fetchedAt: Date.now(),
    };
  }
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function wantsForce(request: Request) {
  try {
    return new URL(request.url).searchParams.get('force') === '1';
  } catch {
    return false;
  }
}

function getQuota(ctx: QuotaContext, settings: Settings, state: State, force: boolean): Promise<Result> {
  const cached = state.cached;
  if (!force && cached && Date.now() - cached.fetchedAt < settings.minIntervalSec * 1000) {
    return Promise.resolve({ ...cached, cached: true });
  }
  if (state.inflight === null) {
    state.inflight = refresh(ctx, settings, state).finally(() => {
      state.inflight = null;
    });
  }
  return state.inflight;
}

async function refresh(ctx: QuotaContext, settings: Settings, state: State): Promise<Result> {
  let key;
  try {
    key = await resolveKey(ctx, settings);
  } catch (error) {
    return { ok: false, configured: false, error: describe(error), fetchedAt: Date.now() };
  }
  try {
    const quota = await fetchQuota(settings.endpoint, key);
    const payload: Success = { ok: true, configured: true, quota, fetchedAt: Date.now(), cached: false };
    state.cached = payload;
    return payload;
  } catch (error) {
    const message = clip(redact(describe(error), key));
    if (state.cached !== null) return { ...state.cached, cached: true, stale: true, lastError: message };
    return { ok: false, configured: true, error: message, fetchedAt: Date.now() };
  }
}

async function resolveKey(ctx: QuotaContext, settings: Settings) {
  if (settings.apiKey) return settings.apiKey;
  const credentials = ctx.get('credentials');
  if (typeof credentials?.resolve !== 'function') throw new Error('credentials service is unavailable');
  const ref = settings.apiKeyRef;
  let resolved;
  try {
    resolved = await credentials.resolve(ref);
  } catch (error) {
    throw new Error(`credential "${ref}" could not be resolved: ${describe(error)}`);
  }
  const value = typeof resolved?.value === 'string' ? resolved.value.trim() : '';
  if (value === '') throw new Error(`credential "${ref}" is not configured`);
  return value;
}

async function fetchQuota(endpoint: string, key: string) {
  const fail = (text: string) => new Error(text);
  let response;
  try {
    response = await fetch(endpoint + UPSTREAM_PATH, {
      headers: { Authorization: key, accept: 'application/json' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw fail(`upstream request failed: ${describe(error instanceof Error ? (error.cause ?? error) : error)}`);
  }
  if (!response.ok) throw fail(`upstream HTTP ${response.status}`);
  let body: Record<string, unknown> | null;
  try {
    body = await response.json();
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw fail(`upstream request failed: ${describe(error)}`);
    }
    throw fail('upstream returned a non-JSON body');
  }
  const object = body !== null && typeof body === 'object' ? body : undefined;
  if (!object || object.code !== 200 || object.success === false) {
    const code = object && object.code !== undefined ? String(object.code) : '?';
    const msg = object && typeof object.msg === 'string' ? object.msg : 'unknown';
    throw fail(`upstream error ${code}: ${msg}`);
  }
  return scrubJson(object.data ?? null, key);
}

function scrubJson(value: unknown, key: string): unknown {
  if (value === null || value === undefined) return null;
  const needle = JSON.stringify(key).slice(1, -1);
  return JSON.parse(JSON.stringify(value).split(needle).join(REDACTED));
}

function redact(text: string, secret: string | undefined) {
  return secret && text ? text.split(secret).join(REDACTED) : text;
}

function clip(text: string) {
  return text.length > MAX_UPSTREAM_MESSAGE ? text.slice(0, MAX_UPSTREAM_MESSAGE) + '…' : text;
}

function describe(error: unknown): string {
  if (error === undefined || error === null) return 'unknown error';
  if (typeof error !== 'object') return String(error);
  const { message: detail, errors, name: kind } = error as Record<string, unknown>;
  const message = typeof detail === 'string' ? detail : '';
  if (message === '' && Array.isArray(errors) && errors.length > 0) return describe(errors[0]);
  const name = typeof kind === 'string' && kind !== 'Error' ? `${kind}: ` : '';
  return name + (message || String(error));
}
