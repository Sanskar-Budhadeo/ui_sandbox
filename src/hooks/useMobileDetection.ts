
import { useState, useEffect, useCallback } from 'react';

type LayoutMode = 'auto' | 'desktop' | 'mobile';

const getStoredMode = (): LayoutMode => {
  try {
    const stored = localStorage.getItem('layout-mode-override');
    if (stored === 'desktop' || stored === 'mobile') return stored;
  } catch {}
  return 'auto';
};

export const useMobileDetection = () => {
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [layoutMode, setLayoutModeState] = useState<LayoutMode>(getStoredMode);

  const setLayoutMode = useCallback((mode: LayoutMode) => {
    localStorage.setItem('layout-mode-override', mode);
    setLayoutModeState(mode);
    window.dispatchEvent(new Event('layout-mode-change'));
  }, []);

  useEffect(() => {
    const checkDevice = () => {
      const currentMode = getStoredMode();
      setLayoutModeState(currentMode);

      const width = window.innerWidth;
      const height = window.innerHeight;
      setOrientation(width < height ? 'portrait' : 'landscape');

      // Hard guard: real phone widths must never render the desktop sidebar
      // regardless of any layout-mode-override. Override only applies at >= 768.
      if (width < 768) {
        setIsMobile(true);
        setIsTablet(false);
        return;
      }

      if (currentMode === 'desktop') {
        setIsMobile(false);
        setIsTablet(false);
        return;
      }
      if (currentMode === 'mobile') {
        setIsMobile(true);
        setIsTablet(false);
        return;
      }

      setIsMobile(width < 768);
      setIsTablet(width >= 768 && width < 1024);
    };

    checkDevice();

    window.addEventListener('resize', checkDevice);
    window.addEventListener('orientationchange', () => setTimeout(checkDevice, 100));
    window.addEventListener('layout-mode-change', checkDevice);

    return () => {
      window.removeEventListener('resize', checkDevice);
      window.removeEventListener('orientationchange', checkDevice);
      window.removeEventListener('layout-mode-change', checkDevice);
    };
  }, []);

  return {
    isMobile,
    isTablet,
    isDesktop: !isMobile && !isTablet,
    orientation,
    isPortrait: orientation === 'portrait',
    isLandscape: orientation === 'landscape',
    layoutMode,
    setLayoutMode,
  };
};
