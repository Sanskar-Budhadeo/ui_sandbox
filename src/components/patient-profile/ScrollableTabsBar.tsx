import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ScrollTab {
  key: string;
  label: string;
  icon: React.ElementType;
}

interface Props {
  tabs: ScrollTab[];
  activeKey: string;
  onChange: (key: string) => void;
}

export const ScrollableTabsBar: React.FC<Props> = ({ tabs, activeKey, onChange }) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    updateArrows();
    el.addEventListener('scroll', updateArrows, { passive: true });
    const ro = new ResizeObserver(updateArrows);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', updateArrows);
      ro.disconnect();
    };
  }, [updateArrows]);

  // Auto-scroll active tab into view
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const btn = el.querySelector<HTMLButtonElement>(`[data-tab-key="${activeKey}"]`);
    if (btn) {
      const elRect = el.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      if (btnRect.left < elRect.left || btnRect.right > elRect.right) {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [activeKey]);

  const scrollBy = (dir: 1 | -1) => {
    scrollerRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  const handleKey = (e: React.KeyboardEvent) => {
    const idx = tabs.findIndex((t) => t.key === activeKey);
    if (e.key === 'ArrowRight' && idx < tabs.length - 1) {
      e.preventDefault();
      onChange(tabs[idx + 1].key);
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      onChange(tabs[idx - 1].key);
    }
  };

  return (
    <div className="relative border-b bg-background shrink-0" onKeyDown={handleKey} tabIndex={0}>
      {/* Left arrow */}
      {canLeft && (
        <button
          type="button"
          aria-label="Scroll tabs left"
          onClick={() => scrollBy(-1)}
          className="absolute left-1 top-1/2 -translate-y-1/2 z-20 h-7 w-7 rounded-full bg-background border border-border shadow-sm flex items-center justify-center hover:bg-accent"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}

      {/* Edge fades */}
      {canLeft && (
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 z-10 bg-gradient-to-r from-background to-transparent" />
      )}
      {canRight && (
        <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 z-10 bg-gradient-to-l from-background to-transparent" />
      )}

      <div
        ref={scrollerRef}
        className="overflow-x-auto scrollbar-none px-10"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        <div className="flex items-stretch gap-0 min-w-max">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeKey === tab.key;
            return (
              <button
                key={tab.key}
                data-tab-key={tab.key}
                onClick={() => onChange(tab.key)}
                className={cn(
                  'relative flex items-center gap-1.5 px-4 py-2.5 text-xs whitespace-nowrap transition-colors shrink-0 border-b-2',
                  isActive
                    ? 'text-primary font-semibold border-primary'
                    : 'text-muted-foreground font-medium border-transparent hover:text-foreground hover:bg-muted/50'
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right arrow */}
      {canRight && (
        <button
          type="button"
          aria-label="Scroll tabs right"
          onClick={() => scrollBy(1)}
          className="absolute right-1 top-1/2 -translate-y-1/2 z-20 h-7 w-7 rounded-full bg-background border border-border shadow-sm flex items-center justify-center hover:bg-accent"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
};
