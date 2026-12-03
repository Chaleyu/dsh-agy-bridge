import { wrapDelegationGuide } from '../guide-marker.js';
export function installSessionModelTracker(ctx, agyProviderId) {
    const providers = new Map();
    const off = ctx.on('llm/stream', (options, next) => {
        if (options.sessionId !== undefined)
            providers.set(String(options.sessionId), options.provider);
        return next();
    });
    return {
        providerOf: (sessionId) => (sessionId === undefined ? undefined : providers.get(sessionId)),
        isAgySession: (sessionId) => sessionId !== undefined && providers.get(sessionId) === agyProviderId,
        dispose: () => {
            off();
            providers.clear();
        },
    };
}
/**
 * Inject the global subagent delegation guide. The provider function reads the
 * assembly's session and suppresses the guide entirely for Antigravity main
 * sessions (anti-nesting), so a reasoning model never sees instructions to
 * delegate to itself.
 */
export function installDelegationGuide(ctx, tracker, agyProviderId) {
    try {
        return ctx.systemPrompt.section({
            name: 'agy:delegation-guide',
            order: 0,
            text: (context) => {
                if (tracker.isAgySession(context.session?.id))
                    return '';
                const requestProvider = context.session?.requestContext?.()?.provider;
                if (requestProvider === agyProviderId)
                    return '';
                return wrapDelegationGuide([
                    'Tool use policy:',
                    '- Use subagent_agy_ui only for frontend/UI implementation tasks.',
                    '- Split complex tasks into independent subagents; run them in parallel.',
                    '- Do not poll background subagents; the runtime notifies you when they settle.',
                    '- Provide full context (paths, goals, constraints, acceptance criteria) for every delegation.',
                    '- Never delegate a task to an Antigravity subagent when this session already runs on Antigravity.',
                ].join('\n'));
            },
        });
    }
    catch {
        return () => undefined;
    }
}
//# sourceMappingURL=delegation-guide.js.map