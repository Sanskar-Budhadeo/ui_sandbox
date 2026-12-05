import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Horizontal, sliding strip for crowded header action rows.
 *
 * - Smoothly scrolls horizontally with the mouse wheel (translating vertical deltaY),
 *   touchpad horizontal gestures, clicking left/right chevron buttons, or dragging the scrollbar.
 * - Displays an elegant, slim, modern horizontal scrollbar (.navbar-scrollbar) so users
 *   clearly see overflow and can drag the scroll thumb.
 * - Chevron buttons appear when content overflows the viewport.
 */
export const ScrollableActionBar = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, children, ...props }, ref) => {
  const scrollerRef = React.useRef<HTMLDivElement | null>(null);
  const [canLeft, setCanLeft] = React.useState(false);
  const [canRight, setCanRight] = React.useState(false);

  const isDragging = React.useRef(false);
  const startX = React.useRef(0);
  const startScrollLeft = React.useRef(0);

  const update = React.useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(max > 4 && el.scrollLeft < max - 4);
  }, []);

  React.useEffect(() => {
    update();
    const el = scrollerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    Array.from(el.children).forEach((child) => ro.observe(child));
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [update, children]);

  // Translate vertical wheel scrolls to horizontal navigation on desktop
  React.useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      // If user is already scrolling horizontally via trackpad gesture, let it handle natively
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 0) return;

      el.scrollLeft += e.deltaY;
      e.preventDefault();
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, []);

  const nudge = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(160, el.clientWidth * 0.6), behavior: 'smooth' });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select, [role="button"], [role="combobox"]')) {
      return;
    }
    const el = scrollerRef.current;
    if (!el) return;
    isDragging.current = true;
    startX.current = e.pageX;
    startScrollLeft.current = el.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging.current) return;
    const el = scrollerRef.current;
    if (!el) return;
    const dx = e.pageX - startX.current;
    el.scrollLeft = startScrollLeft.current - dx;
  };

  const handleMouseUpOrLeave = () => {
    isDragging.current = false;
  };

  return (
    <div ref={ref} className={cn('relative flex items-center min-w-0 group/scrollable', className)} {...props}>
      {canLeft && (
        <div className="absolute left-0 top-0 bottom-0 z-20 flex items-center pr-3 bg-gradient-to-r from-background via-background/95 to-transparent">
          <button
            type="button"
            aria-label="Scroll actions left"
            onClick={() => nudge(-1)}
            className="h-7 w-7 rounded-full bg-background border border-border shadow-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      <div
        ref={scrollerRef}
        onScroll={update}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        className="min-w-0 overflow-x-auto navbar-scrollbar scroll-smooth pb-1 pt-0.5 px-0.5"
      >
        <div className="flex items-center gap-2 w-max py-0.5">{children}</div>
      </div>

      {canRight && (
        <div className="absolute right-0 top-0 bottom-0 z-20 flex items-center pl-3 bg-gradient-to-l from-background via-background/95 to-transparent">
          <button
            type="button"
            aria-label="Scroll actions right"
            onClick={() => nudge(1)}
            className="h-7 w-7 rounded-full bg-background border border-border shadow-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
});
ScrollableActionBar.displayName = 'ScrollableActionBar';
