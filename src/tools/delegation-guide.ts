import type { Context } from '@deepseek-ai/cordis';
import type { GenerateOptions, StreamChunk } from '@deepseek-ai/dsh-llm';
import { wrapDelegationGuide } from '../guide-marker.js';

/**
 * Track the provider chosen for each session's model requests. Used by the
 * delegation guide and the anti-nesting guard: when a session's main model is
 * the Antigravity route, delegating to another Antigravity subagent is pure
 * self-recursion and would monopolize the shared pool.
 */
export interface SessionModelTracker {
  providerOf(sessionId: string | undefined): string | undefined;
  isAgySession(sessionId: string | undefined): boolean;
  dispose(): void;
}

export function installSessionModelTracker(ctx: Context, agyProviderId: string): SessionModelTracker {
  const providers = new Map<string, string>();
  const off = ctx.on('llm/stream', (options: GenerateOptions, next: () => AsyncIterable<StreamChunk>) => {
    if (options.sessionId !== undefined) providers.set(String(options.sessionId), options.provider);
    return next();
  });
  return {
    providerOf: (sessionId) => (sessionId === undefined ? undefined : providers.get(sessionId)),
    isAgySession: (sessionId) =>
      sessionId !== undefined && providers.get(sessionId) === agyProviderId,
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
export function installDelegationGuide(
  ctx: Context,
  tracker: SessionModelTracker,
  agyProviderId: string,
): () => void {
  try {
    return ctx.systemPrompt.section({
      name: 'agy:delegation-guide',
      order: 0,
      text: (context) => {
        if (tracker.isAgySession(context.session?.id)) return '';
        const requestProvider = context.session?.requestContext?.()?.provider;
        if (requestProvider === agyProviderId) return '';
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
  } catch {
    return () => undefined;
  }
}
