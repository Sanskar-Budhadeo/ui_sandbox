import React from 'react';
import { Check, Loader2, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface GuidedRegion {
  id: string;
  name: string;
}

interface Props {
  regions: GuidedRegion[];
  /** region id -> captured image url (missing = not captured) */
  captured: Record<string, string | undefined>;
  activeId: string;
  onSelect: (id: string) => void;
  onRetake: (id: string) => void;
  /** Region currently being processed/uploaded — shows a spinner until done. */
  processingId?: string | null;
  hint?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Compact, fixed side rail for guided multi-region capture (facial + hair).
 * It never scrolls, so it can't drift over the Upload button or turn a scroll
 * gesture into an accidental capture. The parent positions it (left edge,
 * vertically centred) outside the area that gets captured.
 */
export const GuidedRegionPills: React.FC<Props> = ({
  regions, captured, activeId, onSelect, onRetake, processingId, hint, disabled, className,
}) => {
  const active = regions.find((r) => r.id === activeId);
  const activeDone = !!captured[activeId] && processingId !== activeId;
  return (
    <div
      className={cn('flex flex-col items-start gap-1.5', className)}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {regions.map((r, i) => {
        const url = captured[r.id];
        const isActive = r.id === activeId;
        const busy = processingId === r.id;
        return (
          <button
            key={r.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(r.id)}
            aria-label={`${r.name}${url ? ' (captured)' : ''}`}
            title={r.name}
            className={cn(
              'flex items-center gap-1.5 rounded-full p-0.5 pr-2 text-[10px] font-medium border backdrop-blur-sm transition-colors max-w-[7.5rem]',
              isActive
                ? 'bg-emerald-500 border-emerald-400 text-white'
                : url
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                  : 'bg-black/50 border-white/20 text-white/80',
            )}
          >
            {busy ? (
              <span className="w-6 h-6 shrink-0 rounded-full bg-black/40 flex items-center justify-center">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              </span>
            ) : url ? (
              <span className="relative shrink-0">
                <img src={url} alt="" className="w-6 h-6 rounded-full object-cover" />
                <Check className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 text-white p-[1px]" />
              </span>
            ) : (
              <span className="w-6 h-6 shrink-0 rounded-full bg-white/10 flex items-center justify-center">{i + 1}</span>
            )}
            <span className="truncate">{r.name}</span>
          </button>
        );
      })}
      {(hint || activeDone) && (
        <div className="flex flex-col items-start gap-1 text-[10px] text-white/85 drop-shadow max-w-[7.5rem]">
          {hint && <span className="leading-tight">{active?.name} · {hint}</span>}
          {activeDone && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onRetake(activeId)}
              className="flex items-center gap-1 rounded-full bg-black/60 border border-white/20 px-2 py-0.5 text-white"
            >
              <RotateCcw className="w-3 h-3" /> Retake
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default GuidedRegionPills;
