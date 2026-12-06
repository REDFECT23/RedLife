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

/* ------------------------------------------------------------------
 * Smooth mouse-wheel scrolling for every panel in the game.
 *
 * A raw wheel event jumps the list by ~100px per notch. We intercept it
 * (only when something can actually scroll under the cursor), remember a
 * target offset and ease towards it each frame, so menus, the codex and the
 * pause screen glide instead of snapping. Ctrl/Cmd/shift/alt are left alone
 * (zoom, horizontal scroll, browser gestures), and surfaces that handle the
 * wheel themselves (the level editor canvas and palette) mark the event as
 * handled and are skipped.
 * ------------------------------------------------------------------ */

const WHEEL_EASE = 0.26;
const WHEEL_MAX_STEP = 180;

interface WheelScroll {
  el: HTMLElement;
  target: number;
  raf: number;
}

let wheelScroll: WheelScroll | null = null;

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

function wheelDelta(event: WheelEvent): number {
  const unit =
    event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight * 0.9 : 1;
  const raw = event.deltaY * unit;
  return Math.max(-WHEEL_MAX_STEP, Math.min(WHEEL_MAX_STEP, raw));
}

/** The closest scrollable box under the pointer, falling back to the page. */
function scrollableUnder(target: EventTarget | null): HTMLElement | null {
  let node: Element | null = target instanceof Element ? target : null;
  while (node && node !== document.body) {
    if (node instanceof HTMLElement) {
      if (node.hasAttribute('data-native-wheel')) return null;
      const overflowY = getComputedStyle(node).overflowY;
      const canScroll = overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay';
      if (canScroll && node.scrollHeight - node.clientHeight > 1) return node;
    }
    node = node.parentElement;
  }
  const doc = (document.scrollingElement ?? document.documentElement) as HTMLElement | null;
  if (doc && doc.scrollHeight - doc.clientHeight > 1) return doc;
  return null;
}

function stepWheel(): void {
  if (!wheelScroll) return;
  const { el, target } = wheelScroll;
  const diff = target - el.scrollTop;
  if (Math.abs(diff) < 0.6) {
    el.scrollTop = target;
    wheelScroll = null;
    return;
  }
  el.scrollTop += diff * WHEEL_EASE;
  wheelScroll.raf = requestAnimationFrame(stepWheel);
}

function stopWheel(): void {
  if (!wheelScroll) return;
  cancelAnimationFrame(wheelScroll.raf);
  wheelScroll = null;
}

function onWheel(event: WheelEvent): void {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
    return;
  }
  if (event.deltaY === 0) return;
  const el = scrollableUnder(event.target);
  if (!el) return;

  const max = Math.max(0, el.scrollHeight - el.clientHeight);
  const delta = wheelDelta(event);
  if (delta < 0 ? el.scrollTop <= 0 : el.scrollTop >= max) {
    const keepGoing = wheelScroll && wheelScroll.el === el && wheelScroll.target !== el.scrollTop;
    if (!keepGoing) return;
  }

  event.preventDefault();

  if (prefersReducedMotion()) {
    stopWheel();
    el.scrollTop = Math.max(0, Math.min(max, el.scrollTop + delta));
    return;
  }

  const active = wheelScroll;
  const base = active && active.el === el ? active.target : el.scrollTop;
  if (active) cancelAnimationFrame(active.raf);
  wheelScroll = {
    el,
    target: Math.max(0, Math.min(max, base + delta)),
    raf: requestAnimationFrame(stepWheel),
  };
}

/** Install the smooth wheel handler once for the whole app. */
export function installSmoothWheel(): () => void {
  window.addEventListener('wheel', onWheel, { passive: false });
  return () => {
    window.removeEventListener('wheel', onWheel);
    stopWheel();
  };
}
