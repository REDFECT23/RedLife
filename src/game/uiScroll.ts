import { useEffect, type RefObject } from 'react';

/**
 * Gamepad-driven scrolling for every scrollable screen: the title menu, settings,
 * the codex, the body map and the run summary. The gamepad loop fires one event
 * per frame with a pixel delta, and exactly one list moves per event, so a nested
 * panel never scrolls twice as fast as the page under it.
 */
export const UI_SCROLL_EVENT = 'redlife:ui-scroll';

/** Visible, registered scroll containers, oldest first (outer panels first). */
const targets: HTMLElement[] = [];

function isVisible(el: HTMLElement): boolean {
  return el.isConnected && el.getClientRects().length > 0;
}

function scrollElement(el: HTMLElement, dy: number): boolean {
  const max = el.scrollHeight - el.clientHeight;
  if (max <= 1) return false;
  const next = Math.max(0, Math.min(max, el.scrollTop + dy));
  if (next === el.scrollTop) return false;
  el.scrollTop = next;
  return true;
}

function scrollDocument(dy: number): boolean {
  const scroller = (document.scrollingElement ?? document.documentElement) as HTMLElement | null;
  if (!scroller) return false;
  return scrollElement(scroller, dy);
}

/**
 * Move exactly one scrollable surface. The most recently opened panel wins, so
 * the body map scrolls its chip pack instead of the pause screen behind it; with
 * no panel open (title menu) the whole page scrolls.
 */
export function dispatchUiScroll(dy: number): void {
  if (!Number.isFinite(dy) || Math.abs(dy) < 0.4) return;
  for (let i = targets.length - 1; i >= 0; i -= 1) {
    const el = targets[i];
    if (!isVisible(el)) continue;
    // A newer panel is on screen: scroll it (or stop at its edge), never the
    // page behind it.
    scrollElement(el, dy);
    return;
  }
  scrollDocument(dy);
}

/** Register an element on mount so the gamepad stick can scroll it. */
export function useUiScroll<T extends HTMLElement>(ref: RefObject<T | null>): void {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    targets.push(el);
    return () => {
      const index = targets.indexOf(el);
      if (index >= 0) targets.splice(index, 1);
    };
  }, [ref]);
}

/** A wheel-like listener for hosts that cannot use the hook (kept for parity). */
export function listenUiScroll(el: HTMLElement): () => void {
  targets.push(el);
  return () => {
    const index = targets.indexOf(el);
    if (index >= 0) targets.splice(index, 1);
  };
}
