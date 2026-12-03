import type { WebSearchProvider, WebSearchRequest, WebSearchResult, WebSearchSource } from '@deepseek-ai/dsh-web';
import type { AgyAcpAdapter } from '../adapter.js';
import { resolveAgyBinary } from '../binary.js';

/** Registered web-search provider id. */
export const AGY_SEARCH_PROVIDER_ID = 'agy';

const URL_RE = /https?:\/\/[^\s\)\]\}<>"']+/g;

function titleOf(line: string, url: string): string | undefined {
  const match = line.match(/[标题|title][：:]\s*([^\n|]+)/i);
  if (match) {
    const title = match[1]!.trim();
    if (title.length > 0 && title !== url) return title;
  }
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

function extractSources(text: string): WebSearchSource[] {
  const sources: WebSearchSource[] = [];
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    for (const url of line.match(URL_RE) ?? []) {
      if (seen.has(url)) continue;
      seen.add(url);
      const title = titleOf(line, url);
      sources.push({ url, ...(title !== undefined ? { title } : {}) });
    }
  }
  return sources;
}

/**
 * AGY deep-search provider. Every search is one auxiliary ACP turn executed
 * through `AgyWorkerPool`, so it shares the global `poolSize` limit and the
 * official `agy acp --stdio` transport (no private Google API is ever called).
 */
export class AgySearchProvider implements WebSearchProvider {
  readonly id = AGY_SEARCH_PROVIDER_ID;
  readonly title = 'Antigravity (AGY deep search)';

  constructor(private readonly getAdapter: () => AgyAcpAdapter) {}

  /** Cheap local check only: the official `agy` binary exists. */
  available(): boolean {
    try {
      resolveAgyBinary(this.getAdapter().config.agyPath);
      return true;
    } catch {
      return false;
    }
  }

  async search(request: WebSearchRequest, signal?: AbortSignal): Promise<WebSearchResult> {
    const query = request.query.trim();
    if (!query) throw new Error('agy search: query must be a non-empty string');
    const prompt = [
      `Search the web for: "${query}"`,
      'Open and read the most relevant sources, then answer comprehensively and accurately.',
      'Cite every claim with its source URL.',
    ].join('\n');
    const text = await this.getAdapter().runText({
      prompt,
      // Official, read-only built-ins only. File/terminal actions never run in
      // the auxiliary session; those stay behind the DSH MCP bridge.
      builtinTools: ['search_web'],
      allowedBuiltinTools: ['search_web', 'read_url_content'],
      ...(signal ? { signal } : {}),
    });
    return {
      content: text,
      sources: extractSources(text),
      truncated: false,
    };
  }
}
