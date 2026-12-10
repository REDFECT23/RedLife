/**
 * Gamepad navigation for every menu in the game: the D-pad walks a visible
 * focus ring across buttons and sliders, A presses the focused control and B
 * backs out of the open panel. Mouse and touch keep working exactly as before.
 */

import { sound } from './sound';

const FOCUS_OUTLINE = '3px solid #FBBF24';
const FOCUS_OFFSET = '2px';

let focusedEl: HTMLElement | null = null;
let savedOutline = '';
let savedOffset = '';

function isVisible(el: HTMLElement): boolean {
  return el.isConnected && el.getClientRects().length > 0;
}

function focusables(scope: HTMLElement): HTMLElement[] {
  const nodes = Array.from(
    scope.querySelectorAll<HTMLElement>('button, [role="button"], input, a[href]')
  );
  return nodes.filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
    if (el.getAttribute('tabindex') === '-1') return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    return isVisible(el);
  });
}

function overlayRoots(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('.fixed.inset-0'))
    .filter(isVisible)
    .sort((a, b) => {
      const za = Number.parseInt(getComputedStyle(a).zIndex || '0', 10) || 0;
      const zb = Number.parseInt(getComputedStyle(b).zIndex || '0', 10) || 0;
      return za - zb;
    });
}

/** The topmost panel on screen, or the title screen when nothing is open. */
export function uiScope(): HTMLElement | null {
  const roots = overlayRoots();
  for (let i = roots.length - 1; i >= 0; i -= 1) {
    if (focusables(roots[i]).length > 0) return roots[i];
  }
  const root = document.querySelector<HTMLElement>('#root > *');
  return root && focusables(root).length > 0 ? root : null;
}

function restoreFocusStyle(el: HTMLElement): void {
  el.style.outline = savedOutline;
  el.style.outlineOffset = savedOffset;
  el.removeAttribute('data-pad-focus');
}

export function clearUiFocus(): void {
  if (focusedEl) restoreFocusStyle(focusedEl);
  focusedEl = null;
  savedOutline = '';
  savedOffset = '';
}

function setFocus(el: HTMLElement): void {
  if (el === focusedEl) return;
  if (focusedEl) restoreFocusStyle(focusedEl);
  focusedEl = el;
  savedOutline = el.style.outline;
  savedOffset = el.style.outlineOffset;
  el.style.outline = FOCUS_OUTLINE;
  el.style.outlineOffset = FOCUS_OFFSET;
  el.setAttribute('data-pad-focus', '1');
  // Same blip a mouse hover would earn, so the pad feels alive too.
  sound.playUiFocus();
  try {
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  } catch {
    // Older WebViews may not accept options.
  }
}

/** Focus the first control of the panel that just opened. */
export function primeUiFocus(): void {
  const scope = uiScope();
  if (!scope) return;
  if (focusedEl && scope.contains(focusedEl) && isVisible(focusedEl)) return;
  const items = focusables(scope);
  if (items.length) setFocus(items[0]);
}

/** Walk the focus ring in one direction, skipping hidden controls. */
export function moveUiFocus(dx: number, dy: number): boolean {
  const scope = uiScope();
  if (!scope) return false;
  const items = focusables(scope);
  if (!items.length) return false;
  if (!focusedEl || !items.includes(focusedEl)) {
    setFocus(items[0]);
    return true;
  }

  const base = focusedEl.getBoundingClientRect();
  const bx = base.left + base.width / 2;
  const by = base.top + base.height / 2;
  let best: HTMLElement | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const el of items) {
    if (el === focusedEl) continue;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const vx = cx - bx;
    const vy = cy - by;
    const primary = dx !== 0 ? vx * dx : vy * dy;
    if (primary <= 6) continue;
    const perpendicular = dx !== 0 ? Math.abs(vy) : Math.abs(vx);
    const score = primary + perpendicular * 2.2;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }

  if (best) {
    setFocus(best);
    return true;
  }

  // No control in that direction: walk the reading order instead, so no
  // button is ever unreachable when the layout puts it on an edge.
  const ordered = [...items].sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    return Math.abs(ra.top - rb.top) > 8 ? ra.top - rb.top : ra.left - rb.left;
  });
  const index = ordered.indexOf(focusedEl);
  if (index < 0) return false;
  const forward = dx > 0 || dy > 0;
  const next = (index + (forward ? 1 : -1) + ordered.length) % ordered.length;
  setFocus(ordered[next]);
  return true;
}

/** Left/right on a focused slider nudges its value instead of leaving it. */
export function adjustFocusedRange(dir: number): boolean {
  const el = focusedEl;
  if (!el || !(el instanceof HTMLInputElement) || el.type !== 'range') return false;
  const step = Number(el.step) || 1;
  const min = Number(el.min) || 0;
  const max = Number(el.max) || 100;
  const next = Math.max(min, Math.min(max, Number(el.value) + dir * step * 4));
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  if (setter) setter.call(el, String(next));
  else el.value = String(next);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

/** A presses the focused button (or toggles the focused control). */
export function activateUiFocus(): boolean {
  const el = focusedEl;
  if (!el || !isVisible(el)) {
    primeUiFocus();
    return false;
  }
  if (el instanceof HTMLInputElement && el.type === 'range') return true;
  sound.playUiSelect();
  el.click();
  return true;
}

/** B backs out: Escape closes the panel the same way the keyboard does. */
export function pressUiBack(): void {
  sound.playUiBack();
  window.dispatchEvent(
    new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })
  );
}
