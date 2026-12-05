import React from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import type { RailTabItem, ScribeStatus } from './VerticalSoapRail';

interface BottomSoapNavProps {
  tabs: RailTabItem[];
  activeTab: string;
  onTabChange: (value: string) => void;
  /** Per-tab scribe status. Only rendered when value !== 'idle'. */
  scribeStatus?: Record<string, ScribeStatus>;
  /** Patient the sheet belongs to — kept visible next to the workflow tabs. */
  patientName?: string;
  /** Optional case sheet number shown under the patient name. */
  caseSheetNumber?: string;
}

/**
 * Fixed horizontal workflow bar for the full-screen DermaSheet.
 * Replaces the collapsible left rail so the working area never shifts.
 */
export const BottomSoapNav: React.FC<BottomSoapNavProps> = ({
  tabs,
  activeTab,
  onTabChange,
  scribeStatus = {},
  patientName,
  caseSheetNumber,
}) => {
  const visible = tabs.filter((t) => !t.hidden);

  const completable = visible.filter(
    (t) => !['billing', 'counselling', 'ai-counselling', 'procedure', 'lab', 'rx'].includes(t.value),
  );
  const completed = completable.filter((t) => t.hasData).length;
  const pct = completable.length > 0 ? Math.round((completed / completable.length) * 100) : 0;

  return (
    <nav className="shrink-0 border-t border-border bg-muted/95 backdrop-blur">
      <div className="flex items-stretch">
        {patientName && (
          <div className="shrink-0 hidden sm:flex flex-col justify-center border-r border-border px-3 max-w-[180px]">
            <span className="text-[11px] font-semibold truncate">{patientName}</span>
            {caseSheetNumber && (
              <span className="text-[9px] text-muted-foreground truncate">{caseSheetNumber}</span>
            )}
          </div>
        )}
        <div className="flex-1 min-w-0 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-1 px-2 py-1.5 w-max">
            {visible.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.value;
              const status = scribeStatus[tab.value] ?? 'idle';
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => onTabChange(tab.value)}
                  className={cn(
                    'group relative flex flex-col items-center justify-center gap-1 rounded-md px-3 py-1.5 min-w-[68px] outline-none transition-colors',
                    isActive
                      ? 'bg-card shadow-sm border border-border text-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-card/60 border border-transparent',
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="dermasheet-bottom-bar"
                      className="absolute inset-x-1.5 -top-px h-[3px] rounded-b-full bg-primary"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <span className="relative flex items-center">
                    <Icon className={cn('h-[15px] w-[15px]', isActive && 'text-primary')} />
                    {status === 'live' && (
                      <span className="absolute -right-2 -top-1 flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-scoring-excellent opacity-75 animate-ping" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-scoring-excellent" />
                      </span>
                    )}
                    {status === 'done' && (
                      <Check className="absolute -right-2.5 -top-1.5 h-2.5 w-2.5 text-scoring-excellent" strokeWidth={3} />
                    )}
                    {status === 'idle' && tab.hasData && !tab.badge && (
                      <span className="absolute -right-2 -top-1 h-1.5 w-1.5 rounded-full bg-scoring-excellent" />
                    )}
                    {tab.badge && tab.badge.count > 0 && (
                      <Badge
                        className={cn(
                          'absolute -right-3 -top-2 h-3.5 min-w-[14px] px-1 text-[8px] font-bold leading-none rounded-full border tabular-nums',
                          tab.badge.variant === 'pending'
                            ? 'bg-scoring-average/15 text-scoring-average border-scoring-average/30'
                            : 'bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30',
                        )}
                      >
                        {tab.badge.count}
                      </Badge>
                    )}
                  </span>
                  <span
                    className={cn(
                      'text-[10px] font-semibold leading-none whitespace-nowrap',
                      isActive && 'text-primary',
                    )}
                  >
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Completion ring */}
        <div className="shrink-0 flex items-center gap-2 border-l border-border px-3">
          <div className="relative h-8 w-8 flex items-center justify-center">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36">
              <circle cx="18" cy="18" r="15" className="fill-none stroke-muted/60" strokeWidth="3" />
              <circle
                cx="18"
                cy="18"
                r="15"
                className={cn(
                  'fill-none transition-all duration-500',
                  pct >= 75
                    ? 'stroke-scoring-excellent'
                    : pct >= 50
                      ? 'stroke-scoring-good'
                      : pct >= 25
                        ? 'stroke-scoring-average'
                        : 'stroke-muted-foreground/50',
                )}
                strokeWidth="3"
                strokeDasharray="94.2"
                strokeDashoffset={94.2 - (pct / 100) * 94.2}
                strokeLinecap="round"
              />
            </svg>
            <span className="text-[9px] font-bold tabular-nums">{pct}%</span>
          </div>
          <div className="hidden md:flex flex-col leading-tight">
            <span className="text-[10px] font-semibold">{completed}/{completable.length}</span>
            <span className="text-[9px] text-muted-foreground uppercase tracking-tight">Done</span>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default BottomSoapNav;
