import { useEffect, useState } from 'react';

const COARSE_QUERY = '(pointer: coarse)';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse =
    typeof window.matchMedia === 'function' && window.matchMedia(COARSE_QUERY).matches;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
  // A coarse (finger) pointer is the real signal. Stylus/touchscreen laptops expose
  // touch points but keep a precise pointer, so they stay on the desktop layout.
  const smallViewport = Math.min(window.innerWidth, window.innerHeight) <= 820;
  return Boolean(coarse || (hasTouch && smallViewport));
}

/** True on phones/tablets: switches the arena to edge-to-edge and the touch controller on. */
export function useIsTouchDevice(): boolean {
  const [isTouch, setIsTouch] = useState(detectTouchDevice);

  useEffect(() => {
    const update = () => setIsTouch(detectTouchDevice());
    update();
    const mql =
      typeof window.matchMedia === 'function' ? window.matchMedia(COARSE_QUERY) : null;
    mql?.addEventListener?.('change', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      mql?.removeEventListener?.('change', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return isTouch;
}
