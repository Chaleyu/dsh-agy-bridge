import type { Agent, FaceProps } from './types';
import type { Widgets } from './widgets';

export type Faces = ReturnType<typeof createFaces>;

export function createFaces({ React, h, svg }: Widgets) {
  const { useRef, useEffect } = React;
  const FACE_COLORS = ['#54B9A6', '#F19D38', '#6464EF', '#885CF5', '#3C82F6', '#ED712E', '#EB4699', '#5BC67A', '#EA4045'];

  function nameHash(name?: string) {
    let hash = 0;
    for (const char of String(name ?? '')) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
    return hash;
  }

  function agentColorKey(agent: Agent) {
    return (agent && (agent.id || agent.title || agent.label)) || '';
  }

  const FACE_BASE = { waiting: 'dots', scanning: 'pill' };
  const FACE_SPECIAL: Record<keyof typeof FACE_BASE, string[]> = { waiting: [], scanning: ['focused', 'confused'] };

  function startFaceMotion(face: SVGSVGElement, state: keyof typeof FACE_BASE) {
    const media =
      typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : undefined;
    let timer: number | undefined;
    let visible = true;
    let rounds = 0;
    let lookingLeft = false;
    let previous: string | undefined;
    const random = (min: number, max: number) => min + Math.random() * (max - min);
    const later = (delay: number, action: () => void) => {
      timer = setTimeout(action, delay);
    };
    const motion = (value: string) => {
      face.dataset.motion = value;
    };
    const base = () => {
      face.dataset.expression = FACE_BASE[state];
      motion('idle');
      face.style.setProperty('--dsc-face-x', '0px');
      face.style.setProperty('--dsc-face-y', '0px');
    };
    const pause = () => {
      motion('idle');
      later(state === 'waiting' ? random(1500, 3000) : random(1000, 2000), cycle);
    };

    const morph = (expression: string, next: () => void) => {
      motion('morph');
      later(80, () => {
        face.dataset.expression = expression;
        later(100, () => {
          motion('idle');
          next();
        });
      });
    };
    const maybeExpression = () => {
      rounds += 1;
      if (rounds < 2 || Math.random() >= 0.45) {
        pause();
        return;
      }
      const choices = FACE_SPECIAL[state].filter((item) => item !== previous);

      const pool = choices.length ? choices : FACE_SPECIAL[state];
      const expression = pool[Math.floor(Math.random() * pool.length)]!;
      previous = expression;
      rounds = 0;
      const hold = expression === 'confused' ? random(2200, 3800) : random(800, 1800);
      morph(expression, () => later(hold, () => morph(FACE_BASE[state], pause)));
    };
    const glance = () => {
      motion('glance');

      lookingLeft = !lookingLeft;
      face.style.setProperty('--dsc-face-x', lookingLeft ? '-4px' : '0px');
      later(360, maybeExpression);
    };
    function cycle() {
      if (state === 'waiting') {
        motion('dots-wave');
        later(900, pause);
        return;
      }
      const blinks = Math.random() < 0.5 ? 2 : 3;
      const duration = random(200, 260);
      face.style.setProperty('--dsc-face-blinks', String(blinks));
      face.style.setProperty('--dsc-face-blink-time', duration + 'ms');
      motion('blink');
      later(duration * blinks, glance);
    }
    const restart = () => {
      clearTimeout(timer);
      timer = undefined;
      rounds = 0;
      lookingLeft = false;
      base();
      if (!document.hidden && !media?.matches && visible) later(random(1200, 2800), cycle);
    };
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? undefined
        : new IntersectionObserver((entries) => {
            const next = entries[0]?.isIntersecting ?? true;
            if (next !== visible) {
              visible = next;
              restart();
            }
          });
    observer?.observe(face);
    document.addEventListener('visibilitychange', restart);
    media?.addEventListener?.('change', restart);
    restart();
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', restart);
      media?.removeEventListener?.('change', restart);
      base();
    };
  }

  const FACE_EYES: Record<string, React.ReactNode> = {
    dots: [5, 10, 15].map((cx) => h('circle', { key: cx, cx, cy: 10, r: 1.5 })),
    pill: [7, 13].map((x) => h('rect', { key: x, x, y: 6, width: 4, height: 6, rx: 2 })),
    happy: [7, 13].map((x) => h('path', { key: x, transform: `translate(${x} 0)`, d: 'M0 11 V8 A2 2 0 0 1 4 8 V11 Z' })),
    focused: [7, 13].map((x, index) =>
      h('path', {
        key: x,
        transform: `translate(${x} 0)`,
        d: index === 0 ? 'M0 6 L4 8 V10 A2 2 0 0 1 0 10 Z' : 'M0 8 L4 6 V10 A2 2 0 0 1 0 10 Z',
      }),
    ),

    sad: [7, 13].map((x, index) =>
      h('path', {
        key: x,
        transform: `translate(${x} 0)`,
        d: index === 0 ? 'M0 8 L4 6 V10 A2 2 0 0 1 0 10 Z' : 'M0 6 L4 8 V10 A2 2 0 0 1 0 10 Z',
      }),
    ),
    confused: [7, 13].map((x, index) => {
      const short = index === 1;
      return h('rect', { key: x, x, y: short ? 8 : 6, width: 4, height: short ? 4 : 6, rx: 2 });
    }),
  };

  function Face({ name, state = 'idle', size = 16, mono }: FaceProps) {
    const ref = useRef<SVGSVGElement | null>(null);
    const hash = nameHash(name);
    const body = mono ? 'var(--dsw-alias-label-tertiary)' : FACE_COLORS[hash % FACE_COLORS.length];
    const ink = mono ? 'var(--dsw-specific-menu)' : 'var(--dsc-face-eye)';
    const waiting = mono || state === 'idle';
    const expression = waiting ? 'dots' : state === 'done' ? 'happy' : state === 'failed' ? 'sad' : 'pill';
    const motionState = !mono && state === 'running' ? 'scanning' : !mono && state === 'idle' ? 'waiting' : null;
    useEffect(() => {
      const face = ref.current;
      if (!face) return undefined;
      if (!motionState) {
        face.dataset.expression = expression;
        face.dataset.motion = 'idle';
        face.style.removeProperty('--dsc-face-x');
        face.style.removeProperty('--dsc-face-y');
        return undefined;
      }
      return startFaceMotion(face, motionState);
    }, [motionState, expression]);
    return svg(
      {
        ref,
        viewBox: '0 0 20 20',
        className: 'dsc-face',
        'data-state': waiting ? 'idle' : state,
        'data-expression': expression,
        'data-motion': 'idle',
        width: size,
        height: size,
        style: { color: body },
      },
      [
        h('rect', {
          key: 'body',
          className: 'dsc-face-body',
          fill: body,
          x: 0,
          y: 0,
          width: 20,
          height: 20,
          rx: 7,
          stroke: 'var(--dsc-face-ring)',
          strokeWidth: 2,
          paintOrder: 'stroke fill',
        }),
        h('g', { key: 'eyes', className: 'dsc-face-eyes', fill: ink }, [
          h(
            'g',
            { key: 'lids', className: 'dsc-face-lids' },
            Object.keys(FACE_EYES).map((item) => h('g', { key: item, 'data-eye-expression': item }, FACE_EYES[item])),
          ),

          h(
            'g',
            { key: 'closed', className: 'dsc-face-closed' },
            [7, 13].map((x) => h('rect', { key: x, x, y: 8, width: 4, height: 2, rx: 1 })),
          ),
        ]),
        state === 'done' || state === 'ended' || state === 'failed'
          ? h('g', { key: 'badge', fill: 'none' }, [
              h('circle', { key: 'halo', cx: 5, cy: 15, r: 5, fill: 'var(--dsc-face-ring)' }),
              h('circle', {
                key: 'disc',
                cx: 5,
                cy: 15,
                r: 5,
                fill:
                  state === 'done'
                    ? 'var(--dsw-alias-state-success-primary)'
                    : state === 'failed'
                      ? 'var(--dsw-alias-state-error-primary)'
                      : 'var(--dsw-alias-label-tertiary)',
                stroke: 'var(--dsc-face-ring)',
                strokeWidth: 1.5,
              }),
              state === 'done'
                ? h('path', {
                    key: 'check',
                    d: 'M2.6 15.2l1.5 1.5 3-3.1',
                    stroke: 'var(--dsw-alias-label-on-accent,#fff)',
                    strokeWidth: 1.5,
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                  })
                : state === 'failed'
                  ? h('g', { key: 'bang', fill: 'var(--dsw-alias-label-on-accent,#fff)' }, [
                      h('rect', { key: 'bar', x: 4.3, y: 12, width: 1.4, height: 3.6, rx: 0.7 }),
                      h('circle', { key: 'dot', cx: 5, cy: 17.2, r: 0.75 }),
                    ])
                  : h('rect', {
                      key: 'square',
                      x: 3.2,
                      y: 13.2,
                      width: 3.6,
                      height: 3.6,
                      rx: 0.6,
                      fill: 'var(--dsw-specific-menu)',
                    }),
            ])
          : null,
      ],
    );
  }

  function AvatarStack({ agents }: { agents: Agent[] }) {
    return h(
      'span',
      { className: 'dsc-capsule-icon dsc-stack', 'aria-hidden': true },
      agents.map((agent, index) =>
        h(
          'span',
          { key: agent.id, className: 'dsc-stack-slot', style: { zIndex: index + 1 } },
          h(Face, { name: agentColorKey(agent), state: agent.state, size: 16 }),
        ),
      ),
    );
  }

  return { Face, AvatarStack, agentColorKey };
}
