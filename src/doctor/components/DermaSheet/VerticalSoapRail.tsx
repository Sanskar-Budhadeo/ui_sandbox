import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export type ScribeStatus = 'idle' | 'queued' | 'live' | 'done';

export interface RailTabItem {
  value: string;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  hasData?: boolean;
  isAI?: boolean;
  badge?: { count: number; variant: 'pending' | 'completed' };
  hidden?: boolean;
}

interface VerticalSoapRailProps {
  tabs: RailTabItem[];
  activeTab: string;
  onTabChange: (value: string) => void;
  /** Per-tab scribe status. Only rendered when value !== 'idle'. */
  scribeStatus?: Record<string, ScribeStatus>;
}

const GROUPS: { id: string; label: string; values: string[] }[] = [
  { id: 'soap', label: 'SOAP', values: ['subjective', 'objective', 'assessment', 'scoring'] },
  { id: 'plan', label: 'Plan', values: ['plan', 'rx', 'counselling', 'ai-counselling'] },
  { id: 'ops', label: 'Ops', values: ['consent', 'billing', 'procedure', 'lab', 'patient-files', 'templates', 'questionnaires'] },
];

const StatusBadge: React.FC<{ status: ScribeStatus; isActive: boolean; expanded: boolean }> = ({ status, isActive, expanded }) => {
  if (status === 'live') {
    return (
      <span className="flex items-center gap-1">
        <span className="relative flex h-1.5 w-1.5">
          <span className="absolute inline-flex h-full w-full rounded-full bg-scoring-excellent opacity-75 animate-ping" />
          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-scoring-excellent" />
        </span>
        {expanded && <span className="text-[8px] font-black tracking-wider text-scoring-excellent uppercase">Live</span>}
      </span>
    );
  }
  if (status === 'done') {
    return (
      <span className="flex items-center gap-0.5 text-scoring-excellent">
        <Check className="h-2.5 w-2.5" strokeWidth={3} />
        {expanded && <span className="text-[8px] font-black tracking-wider uppercase">Done</span>}
      </span>
    );
  }
  if (status === 'queued' && expanded) {
    return (
      <span
        className={cn(
          'text-[8px] font-black tracking-wider uppercase transition-colors',
          isActive ? 'text-scoring-excellent' : 'text-muted-foreground/40 group-hover:text-scoring-excellent',
        )}
      >
        Scribe
      </span>
    );
  }
  return null;
};

export const VerticalSoapRail: React.FC<VerticalSoapRailProps> = ({
  tabs,
  activeTab,
  onTabChange,
  scribeStatus = {},
}) => {
  const [expanded, setExpanded] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onEnter = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setExpanded(true);
  };
  const onLeave = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setExpanded(false), 150);
  };

  const visible = tabs.filter((t) => !t.hidden);
  const byValue = new Map(visible.map((t) => [t.value, t]));

  const completable = visible.filter(
    (t) => !['billing', 'counselling', 'ai-counselling', 'procedure', 'lab', 'rx'].includes(t.value),
  );
  const completed = completable.filter((t) => t.hasData).length;
  const pct = completable.length > 0 ? Math.round((completed / completable.length) * 100) : 0;

  const renderItem = (tab: RailTabItem) => {
    const Icon = tab.icon;
    const isActive = activeTab === tab.value;
    const status = scribeStatus[tab.value] ?? 'idle';

    const btn = (
      <button
        key={tab.value}
        type="button"
        onClick={() => onTabChange(tab.value)}
        className={cn(
          'group relative w-full flex items-center rounded-md outline-none transition-colors',
          expanded ? 'gap-2 pl-3 pr-2.5 py-2' : 'justify-center py-2',
          isActive
            ? 'bg-card shadow-sm border border-border text-foreground'
            : 'text-muted-foreground hover:text-foreground hover:bg-card/60 border border-transparent',
        )}
      >
        {isActive && (
          <motion.span
            layoutId="dermasheet-rail-bar"
            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-primary"
            transition={{ type: 'spring', stiffness: 400, damping: 32 }}
          />
        )}
        <Icon className={cn('h-[14px] w-[14px] shrink-0', isActive && 'text-primary')} />
        {expanded && (
          <span className={cn('text-[11px] font-semibold leading-none truncate', isActive && 'text-primary')}>
            {tab.label}
          </span>
        )}
        <span
          className={cn(
            'flex items-center gap-1 shrink-0',
            expanded ? 'ml-auto' : 'absolute top-1 right-1',
          )}
        >
          <StatusBadge status={status} isActive={isActive} expanded={expanded} />
          {status === 'idle' && tab.hasData && !tab.badge && (
            <span className="h-1.5 w-1.5 rounded-full bg-scoring-excellent" />
          )}
          {tab.badge && tab.badge.count > 0 && (
            <Badge
              className={cn(
                'px-1 text-[9px] font-bold rounded-full leading-none border tabular-nums',
                expanded ? 'h-4 min-w-[16px]' : 'h-3.5 min-w-[14px] text-[8px]',
                tab.badge.variant === 'pending'
                  ? 'bg-scoring-average/15 text-scoring-average border-scoring-average/30'
                  : 'bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30',
              )}
            >
              {tab.badge.count}
            </Badge>
          )}
        </span>
      </button>
    );

    if (expanded) return btn;
    return (
      <Tooltip key={tab.value} delayDuration={200}>
        <TooltipTrigger asChild>{btn}</TooltipTrigger>
        <TooltipContent side="right" className="text-xs">
          {tab.label}
        </TooltipContent>
      </Tooltip>
    );
  };

  return (
    <div className="relative w-12 shrink-0">
      <nav
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        className={cn(
          'absolute inset-y-0 left-0 z-30 border-r border-border bg-muted/95 backdrop-blur flex flex-col transition-[width] duration-200 ease-out',
          expanded ? 'w-52 shadow-lg' : 'w-12',
        )}
      >
        <div className={cn('flex-1 overflow-y-auto py-2 scrollbar-none', expanded ? 'px-2' : 'px-1.5')}>
          {GROUPS.map((group, gi) => {
            const items = group.values
              .map((v) => byValue.get(v))
              .filter((t): t is RailTabItem => !!t);
            if (items.length === 0) return null;
            return (
              <div
                key={group.id}
                className={cn('py-1', gi > 0 && 'border-t border-border/60 mt-2 pt-2')}
              >
                {expanded && (
                  <div className="px-3 pb-1.5 text-[9px] font-bold uppercase tracking-widest text-muted-foreground/70">
                    {group.label}
                  </div>
                )}
                <div className="flex flex-col gap-0.5">
                  {items.map(renderItem)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer: completion ring */}
        <div className={cn('border-t border-border bg-card/60 py-2', expanded ? 'px-3' : 'px-1.5 flex justify-center')}>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-2 cursor-default">
                <div className="relative h-8 w-8 flex items-center justify-center shrink-0">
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
                {expanded && (
                  <div className="flex flex-col leading-tight">
                    <span className="text-[10px] font-semibold">{completed}/{completable.length}</span>
                    <span className="text-[9px] text-muted-foreground uppercase tracking-tight">Done</span>
                  </div>
                )}
              </div>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {completed} of {completable.length} core sections complete
            </TooltipContent>
          </Tooltip>
        </div>
      </nav>
    </div>
  );
};
