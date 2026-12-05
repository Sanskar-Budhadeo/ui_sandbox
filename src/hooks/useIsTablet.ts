import { useEffect, useState } from 'react';

/**
 * Returns true when the viewport is in the tablet range (768px–1279px),
 * covering both iPad portrait (768–834) and landscape (1024–1279).
 * Kept independent of `useMobileDetection` so shared components can
 * consume it without pulling in the layout-mode override machinery.
 */
export function useIsTablet(): boolean {
  const [isTablet, setIsTablet] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const w = window.innerWidth;
    return w >= 768 && w < 1280;
  });

  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px) and (max-width: 1279px)');
    const update = () => setIsTablet(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, []);

  return isTablet;
}
