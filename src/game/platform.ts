/** Lightweight platform probes shared by the shell, HUD and settings. */

export const isAndroid =
  typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

export const isIOS =
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1));

export const isStandaloneApp = (): boolean => {
  if (typeof window === 'undefined') return false;
  const standalone = window.matchMedia?.('(display-mode: standalone)').matches;
  const navigatorStandalone = Boolean(
    (navigator as Navigator & { standalone?: boolean }).standalone
  );
  return Boolean(standalone || navigatorStandalone);
};

/** Android-only haptics: phones feel the shot, desktop obviously has no motor. */
export function androidHaptic(durationMs = 8): void {
  if (!isAndroid) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(durationMs);
  } catch {
    // Vibration can be blocked outside a user gesture; not worth surfacing.
  }
}

/** Adds `os-android` / `pwa-standalone` classes so CSS can target the shell. */
export function applyPlatformClasses(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('os-android', isAndroid);
  root.classList.toggle('os-ios', isIOS);
  root.classList.toggle('pwa-standalone', isStandaloneApp());
}
