import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Sizes an element so its bottom edge sits exactly at the bottom of the screen,
 * whatever headers/action rows sit above it. Keeps inner horizontal scrollbars
 * (e.g. calendar staff columns, KAN-106) visible without scrolling the page.
 */
export function useFitToViewport<T extends HTMLElement>(bottomGap = 16, minHeight = 420) {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const top = el.getBoundingClientRect().top;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      setHeight(Math.max(minHeight, Math.floor(vh - top - bottomGap)));
    };
    update();
    const ro = new ResizeObserver(update);
    if (el.parentElement) ro.observe(el.parentElement);
    document.querySelectorAll('header').forEach((h) => ro.observe(h));
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [bottomGap, minHeight]);

  return { ref, height };
}
