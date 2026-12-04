import { useEffect, type RefObject } from 'react';

/**
 * Gamepad-driven scrolling for open menus. The gamepad loop fires one event per
 * frame with a pixel delta; every visible list listens here, so the stick that
 * the player picked in Settings scrolls whichever panel is actually scrollable.
 */
export const UI_SCROLL_EVENT = 'redlife:ui-scroll';

export function dispatchUiScroll(dy: number): void {
  if (!Number.isFinite(dy) || Math.abs(dy) < 0.4) return;
  window.dispatchEvent(new CustomEvent<number>(UI_SCROLL_EVENT, { detail: dy }));
}

export function useUiScroll<T extends HTMLElement>(ref: RefObject<T | null>): void {
  useEffect(() => {
    const onScroll = (event: Event) => {
      const dy = (event as CustomEvent<number>).detail ?? 0;
      const el = ref.current;
      if (!el || Math.abs(dy) < 0.4) return;
      const max = el.scrollHeight - el.clientHeight;
      if (max <= 1) return;
      el.scrollTop = Math.max(0, Math.min(max, el.scrollTop + dy));
    };
    window.addEventListener(UI_SCROLL_EVENT, onScroll);
    return () => window.removeEventListener(UI_SCROLL_EVENT, onScroll);
  }, [ref]);
}
