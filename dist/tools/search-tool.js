import { defineTool } from '@deepseek-ai/dsh-tools';
const MAX_QUERIES = 3;
const MAX_RESULTS = 5;
function parseQueries(value) {
    if (!Array.isArray(value) || value.length === 0 || value.length > MAX_QUERIES) {
        throw new Error(`queries must contain 1-${MAX_QUERIES} non-empty queries`);
    }
    if (value.some((query) => typeof query !== 'string' || query.trim().length === 0)) {
        throw new Error('each query must be a non-empty string');
    }
    return [...new Set(value.map((query) => query.trim()))];
}
function toValue(result) {
    return {
        ...(result.content !== undefined ? { content: result.content } : {}),
        sources: result.sources.map((source) => ({
            url: source.url,
            ...(source.title !== undefined ? { title: source.title } : {}),
        })),
        truncated: result.truncated,
    };
}
function mergeResults(queries, results) {
    const seen = new Set();
    const sources = [];
    const maxRank = Math.max(...results.map((result) => result.sources.length), 0);
    let dropped = false;
    for (let rank = 0; rank < maxRank; rank++) {
        for (const result of results) {
            const source = result.sources[rank];
            if (source !== undefined && !seen.has(source.url)) {
                seen.add(source.url);
                if (sources.length === MAX_RESULTS) {
                    dropped = true;
                    break;
                }
                sources.push({
                    url: source.url,
                    ...(source.title !== undefined ? { title: source.title } : {}),
                });
            }
        }
        if (dropped)
            break;
    }
    const contents = results.flatMap((result, index) => result.content === undefined || result.content.length === 0
        ? []
        : [`### ${queries[index]}\n\n${result.content}`]);
    return {
        ...(contents.length > 0 ? { content: contents.join('\n\n') } : {}),
        sources,
        truncated: dropped || results.some((result) => result.truncated),
    };
}
/**
 * Register the `agy_web_search` deep-search tool. It always uses
 * `AgySearchProvider` → `AgyAcpAdapter.runText` → `AgyWorkerPool`, so every
 * query is subject to the global `poolSize` semaphore.
 */
export function registerAgySearchTool(ctx, provider) {
    let disposeTool;
    try {
        disposeTool = ctx.tools.register(defineTool({
            name: 'agy_web_search',
            description: 'Search the web with AGY (official Antigravity CLI) deep research. Provide 1-3 queries; each is researched ',
            parameters: {
                queries: {
                    type: 'array',
                    required: true,
                    items: { type: 'string' },
                    description: `Required search queries; accepts 1-${MAX_QUERIES} items and merges their results.`,
                },
            },
            output: {
                schema: {
                    type: 'object',
                    additionalProperties: false,
                    properties: {
                        content: { type: 'string' },
                        sources: {
                            type: 'array',
                            required: true,
                            items: {
                                type: 'object',
                                additionalProperties: false,
                                properties: {
                                    url: { type: 'string', required: true },
                                    title: { type: 'string' },
                                },
                            },
                        },
                        truncated: { type: 'boolean', required: true },
                    },
                },
                render: (_args, value) => [{
                        type: 'text',
                        text: [
                            ...(value.content !== undefined && value.content.length > 0 ? [value.content] : []),
                            value.sources.length > 0
                                ? `Sources:\n${value.sources
                                    .map((source) => `- [${source.title ?? source.url}](${source.url})`)
                                    .join('\n')}`
                                : 'No results found.',
                            'Cite the relevant URLs above as markdown links in your answer.',
                        ].join('\n\n'),
                    }],
            },
            isConcurrencySafe: () => true,
            async execute(args, exec) {
                const queries = parseQueries(args.queries);
                if (queries.length === 1) {
                    return toValue(await provider.search({ query: queries[0], maxResults: MAX_RESULTS }, exec.signal));
                }
                const results = await Promise.all(queries.map((query) => provider.search({ query, maxResults: MAX_RESULTS }, exec.signal)));
                return toValue(mergeResults(queries, results));
            },
        }));
    }
    catch {
        return undefined;
    }
    let disposeSection;
    try {
        disposeSection = ctx.systemPrompt.section({
            name: 'tool:agy_web_search',
            order: 111,
            text: (context) => ctx.tools.get('agy_web_search', context.scope) === undefined
                ? ''
                : 'Use agy_web_search for thorough current web information: it drives the official AGY deep-research agent, ' +
                    'reads the sources, and synthesizes a comprehensive cited answer. The required queries array accepts ' +
                    `1-${MAX_QUERIES} non-empty queries. Cite the returned source URLs as markdown links.`,
        });
    }
    catch {
        disposeSection = undefined;
    }
    return () => {
        try {
            disposeTool?.();
        }
        catch { /* already disposed */ }
        try {
            disposeSection?.();
        }
        catch { /* already disposed */ }
    };
}
//# sourceMappingURL=search-tool.js.map