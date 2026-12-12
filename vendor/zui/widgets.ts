import type { Anchor, Translate } from './types';

export type Widgets = ReturnType<typeof createWidgets>;

export function createWidgets(React: typeof import('react'), ReactDOM: typeof import('react-dom'), makeT: (t: Translate | null, lang: string) => Translate) {
  const h = React.createElement;
  const { useState, useRef, useEffect, useLayoutEffect } = React;
  function useTicker(active: boolean) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
      if (!active) return undefined;
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 1000);
      return () => clearInterval(timer);
    }, [active]);
    return now;
  }

  function cls(...parts: (string | false | null | undefined)[]) {
    let out = '';
    for (let index = 0; index < parts.length; index += 1) {
      const part = parts[index];
      if (part) out = out ? out + ' ' + part : part;
    }
    return out;
  }

  function localeOf(lang: string) {
    return lang === 'zh' ? 'zh-CN' : 'en-US';
  }

  function useAnchoredPosition({
    open,
    anchorRef,
    panelRef,
    enabled,
    freeze,
    align,
  }: Anchor & { panelRef: React.RefObject<HTMLDivElement | null>; enabled: boolean; freeze: boolean }) {
    const [placed, setPlaced] = useState(false);
    useLayoutEffect(() => {
      if (!open || !enabled) {
        setPlaced(false);
        return undefined;
      }
      let frozenLeft: number | null = null;
      let previous: DOMRect | null = null;
      let pinnedWidth: number | null = null;
      let lastLeft: number | null = null;
      let lastTop: number | null = null;
      let settled = false;
      const place = () => {
        const anchor = anchorRef.current?.getBoundingClientRect();
        const panel = panelRef.current;
        if (!anchor || !panel) return;
        const box = panel.getBoundingClientRect();

        if (pinnedWidth === null) {
          pinnedWidth = box.width;
          panel.style.width = pinnedWidth + 'px';
        }
        const margin = 12;
        const limit = window.innerWidth - margin - box.width;
        if (!freeze || frozenLeft === null) {
          frozenLeft = anchor.left + anchor.width / 2 - box.width / 2;
        } else if (previous) {
          if (align === 'right') frozenLeft += anchor.right - previous.right;
          else if (align === 'left') frozenLeft += anchor.left - previous.left;
          else frozenLeft += (anchor.left - previous.left + anchor.right - previous.right) / 2;
        }
        previous = anchor;

        const left = Math.max(margin, Math.min(frozenLeft, limit));
        const top = Math.max(margin, anchor.top - 8 - box.height);
        if (left !== lastLeft) {
          panel.style.left = left + 'px';
          lastLeft = left;
        }
        if (top !== lastTop) {
          panel.style.top = top + 'px';
          lastTop = top;
        }
        if (!settled) {
          settled = true;
          setPlaced(true);
        }
      };
      place();

      let frame = 0;
      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(() => {
          frame = 0;
          place();
        });
      };
      const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
      if (panelRef.current) observer?.observe(panelRef.current);
      for (let item: HTMLElement | null = anchorRef.current; item; item = item.parentElement) observer?.observe(item);
      const moves = typeof MutationObserver === 'function' ? new MutationObserver(schedule) : null;
      const row = anchorRef.current?.closest('.dsc-row');
      if (row) moves?.observe(row, { subtree: true, childList: true, characterData: true });
      window.addEventListener('resize', schedule);
      window.addEventListener('scroll', schedule, true);
      document.addEventListener('transitionend', schedule, true);
      document.addEventListener('animationend', schedule, true);
      return () => {
        if (frame) cancelAnimationFrame(frame);
        moves?.disconnect();
        observer?.disconnect();
        window.removeEventListener('resize', schedule);
        window.removeEventListener('scroll', schedule, true);
        document.removeEventListener('transitionend', schedule, true);
        document.removeEventListener('animationend', schedule, true);
      };
    }, [open, enabled, anchorRef, panelRef, freeze, align]);
    return placed;
  }

  function svg(props: React.SVGProps<SVGSVGElement> & Record<`data-${string}`, string>, children: React.ReactNode) {
    return h(
      'svg',
      { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true, focusable: false, ...props },
      children,
    );
  }

  const STROKE: React.SVGProps<SVGSVGElement> = {
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  const ICON = {
    checks() {
      return svg({ ...STROKE }, [
        h('path', { key: 'a', d: 'M2.5 4.2l1.2 1.2 2.3-2.4' }),
        h('path', { key: 'b', d: 'M2.5 11.2l1.2 1.2 2.3-2.4' }),
        h('path', { key: 'c', d: 'M8.6 4.6h4.9' }),
        h('path', { key: 'd', d: 'M8.6 11.6h4.9' }),
      ]);
    },

    done(props?: React.SVGProps<SVGSVGElement>) {
      return svg({ ...STROKE, ...props }, [
        h('circle', { key: 'c', cx: 8, cy: 8, r: 6.1 }),
        h('path', { key: 'p', d: 'M5.2 8.1l1.9 1.9 3.7-3.9' }),
      ]);
    },

    pulse() {
      return svg({ ...STROKE }, [h('path', { key: 'p', d: 'M1.8 8.4h2.9l1.7-4.4 2.6 8 1.9-4.2 1 1.2h2.3' })]);
    },

    terminal() {
      return svg({ ...STROKE }, [
        h('rect', { key: 'r', x: 2, y: 3, width: 12, height: 10, rx: 2 }),
        h('path', { key: 'a', d: 'M4.8 6.4l2.1 1.7-2.1 1.7' }),
        h('path', { key: 'b', d: 'M8.6 10.2h2.7' }),
      ]);
    },
    workflow() {
      return svg({ ...STROKE }, [
        h('circle', { key: 'a', cx: 4, cy: 4, r: 2.1 }),
        h('circle', { key: 'b', cx: 4, cy: 12, r: 2.1 }),
        h('circle', { key: 'c', cx: 12, cy: 8, r: 2.1 }),
        h('path', { key: 'd', d: 'M5.8 5l4.4 2.2M5.8 11l4.4-2.2' }),
      ]);
    },
    chevronRight() {
      return svg({ ...STROKE }, [h('path', { key: 'p', d: 'M6 3.8L10.2 8 6 12.2' })]);
    },
    chevronLeft() {
      return svg({ ...STROKE }, [h('path', { key: 'p', d: 'M10 3.8L5.8 8 10 12.2' })]);
    },
    chevronDown() {
      return svg({ ...STROKE }, [h('path', { key: 'p', d: 'M3.8 6L8 10.2 12.2 6' })]);
    },
    stop() {
      return svg({ width: 12, height: 12 }, [
        h('rect', { key: 'r', x: 3, y: 3, width: 10, height: 10, rx: 2.5, fill: 'currentColor' }),
      ]);
    },

    refresh() {
      return svg({ ...STROKE }, [
        h('path', { key: 'a', d: 'M14 8a6 6 0 1 1-6-6c1.68 0 3.29.67 4.49 1.83L14 5.33' }),
        h('path', { key: 'b', d: 'M14 2v3.33h-3.33' }),
      ]);
    },
  };

  const EXTLINK_ICON = h(
    'svg',
    { viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true, focusable: false, ...STROKE },
    [
      h('path', {
        key: 'a',
        d: 'M6.8 3.5H4.4a1.9 1.9 0 0 0-1.9 1.9v6.2a1.9 1.9 0 0 0 1.9 1.9h6.2a1.9 1.9 0 0 0 1.9-1.9V9.2',
      }),
      h('path', { key: 'b', d: 'M9.4 2.5h4.1v4.1M13.2 2.8 7.6 8.4' }),
    ],
  );

  function todoGlyph(status: string) {
    if (status === 'completed') {
      return svg({}, [
        h('circle', { key: 'c', cx: 8, cy: 8, r: 6.6, fill: 'currentColor' }),
        h('path', {
          key: 'p',
          d: 'M4.9 8.2l2 2 3.2-3.4',
          fill: 'none',
          stroke: 'var(--dsw-alias-label-on-accent,#fff)',
          strokeWidth: 1.5,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      ]);
    }

    if (status === 'in_progress') {
      return svg({ className: 'dsc-todo-spin' }, [
        h('circle', {
          key: 'track',
          cx: 8,
          cy: 8,
          r: 5.4,
          fill: 'none',
          stroke: 'currentColor',
          strokeOpacity: 0.25,
          strokeWidth: 2,
        }),
        h('path', {
          key: 'arc',
          d: 'M8 2.6a5.4 5.4 0 0 1 5.4 5.4',
          fill: 'none',
          stroke: 'var(--dsw-alias-state-business-primary)',
          strokeWidth: 2,
          strokeLinecap: 'round',
        }),
      ]);
    }
    return svg({}, [
      h('circle', { key: 'c', cx: 8, cy: 8, r: 4.4, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4 }),
    ]);
  }

  function statusGlyph(status: string) {
    const className =
      status === 'completed'
        ? 'dsc-glyph dsc-glyph--success'
        : status === 'in_progress'
          ? 'dsc-glyph dsc-glyph--strong dsc-glyph--spin'
          : 'dsc-glyph';
    return h('span', { className }, todoGlyph(status));
  }

  function Popover({
    open,
    anchorRef,
    onClose,
    label,
    wide,
    align,
    children,
  }: Anchor & { onClose(): void; label: string; wide?: boolean; children?: React.ReactNode }) {
    const panelRef = useRef<HTMLDivElement | null>(null);
    const placed = useAnchoredPosition({ open, anchorRef, panelRef, enabled: open, freeze: true, align });
    useEffect(() => {
      if (!open) return undefined;
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      };
      const onPointer = (event: PointerEvent) => {
        if (
          event.target instanceof Node &&
          !anchorRef.current?.contains(event.target) &&
          !panelRef.current?.contains(event.target)
        )
          onClose();
      };
      document.addEventListener('keydown', onKey);
      document.addEventListener('pointerdown', onPointer, true);
      return () => {
        document.removeEventListener('keydown', onKey);
        document.removeEventListener('pointerdown', onPointer, true);
      };
    }, [open, onClose, anchorRef]);

    const focusMoved = useRef(false);
    useEffect(() => {
      if (!open) {
        focusMoved.current = false;
        return undefined;
      }
      const opener = anchorRef.current;
      const panel = panelRef.current;
      if (placed && !focusMoved.current && panel && opener && opener.contains(document.activeElement)) {
        focusMoved.current = true;
        panel.focus();
      }
      return undefined;
    }, [open, placed, anchorRef]);

    useEffect(() => {
      if (!open) return undefined;
      const opener = anchorRef.current;
      return () => {
        const active = document.activeElement;
        if (
          opener &&
          typeof opener.focus === 'function' &&
          (!active || active === document.body || panelRef.current?.contains(active))
        )
          opener.focus();
      };
    }, [open, anchorRef]);
    if (!open) return null;

    return ReactDOM.createPortal(
      h(
        'div',
        {
          ref: panelRef,
          className: cls('dsc-popover', wide && 'dsc-popover--wide'),
          role: 'dialog',
          'aria-label': label,
          tabIndex: -1,
          'data-window-drag-exclude': '',
          style: { visibility: placed ? 'visible' : 'hidden' },
        },
        children,
      ),
      document.body,
    );
  }

  function SwitchToast({ text, onDone }: { text: string; onDone(): void }) {
    const done = useRef(onDone);
    done.current = onDone;
    useEffect(() => {
      const timer = setTimeout(() => done.current(), 3000);
      return () => clearTimeout(timer);
    }, []);
    return ReactDOM.createPortal(h('div', { className: 'dsc-switchtoast', role: 'status' }, text), document.body);
  }

  return { React, h, useTicker, makeT, cls, localeOf, svg, ICON, EXTLINK_ICON, todoGlyph, statusGlyph, Popover, SwitchToast };
}
