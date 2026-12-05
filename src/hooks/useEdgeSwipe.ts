import { useEffect, useRef } from 'react';

interface EdgeSwipeOptions {
  /** Called when the user drags in from the left edge. */
  onOpen?: () => void;
  /** Called when the user drags left while the panel is open. */
  onClose?: () => void;
  /** Whether the panel is currently open (drives which gesture fires). */
  isOpen?: boolean;
  /** Only listen while true (e.g. on phones). */
  enabled?: boolean;
  /** How close to the left edge the drag must start, in px. */
  edgeWidth?: number;
  /** Horizontal distance needed before the gesture counts, in px. */
  threshold?: number;
}

/**
 * Swipe-in / swipe-out gesture for a left drawer: drag from the left edge to
 * open the menu, drag left to close it. Vertical scrolling is left untouched.
 */
export const useEdgeSwipe = ({
  onOpen,
  onClose,
  isOpen = false,
  enabled = true,
  edgeWidth = 28,
  threshold = 60,
}: EdgeSwipeOptions) => {
  const start = useRef<{ x: number; y: number; fromEdge: boolean } | null>(null);
  const openRef = useRef(isOpen);
  openRef.current = isOpen;

  useEffect(() => {
    if (!enabled) return;

    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      start.current = { x: t.clientX, y: t.clientY, fromEdge: t.clientX <= edgeWidth };
    };

    const onTouchEnd = (e: TouchEvent) => {
      const s = start.current;
      start.current = null;
      const t = e.changedTouches[0];
      if (!s || !t) return;

      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (Math.abs(dx) < threshold || Math.abs(dy) > Math.abs(dx)) return;

      if (dx > 0 && s.fromEdge && !openRef.current) onOpen?.();
      else if (dx < 0 && openRef.current) onClose?.();
    };

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchend', onTouchEnd);
    };
  }, [enabled, edgeWidth, threshold, onOpen, onClose]);
};
