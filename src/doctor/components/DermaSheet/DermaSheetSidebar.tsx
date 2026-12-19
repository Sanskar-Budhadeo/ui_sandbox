import React, { useState } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  HeartPulse,
  Keyboard,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DERMA_NAV_GROUPS,
  DERMA_SECTIONS,
  type DermaNavGroupId,
  type DermaSectionId,
} from './dermaSheetSections';

export interface SectionStatusMeta {
  hasData?: boolean;
  badgeCount?: number;
  badgeTone?: 'default' | 'warning' | 'success';
  isLive?: boolean;
}

interface DermaSheetSidebarProps {
  activeSection: DermaSectionId;
  onSelectSection: (section: DermaSectionId) => void;
  sectionMeta: Partial<Record<DermaSectionId, SectionStatusMeta>>;
  completedCoreCount: number;
  totalCoreCount: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenRecords?: () => void;
  recordsOpen?: boolean;
  onToggleShortcuts?: () => void;
  /** Render flat without collapse button inside mobile/tablet Sheet drawer */
  inDrawer?: boolean;
  /** Live vitals rail props for Desktop 3-column Cockpit (Vitals | SOAP | Journey) */
  vitalSigns?: Record<string, any>;
  onUpdateVitals?: (patch: Record<string, string>) => void;
  onOpenExtendedVitals?: () => void;
  locked?: boolean;
}

export const DermaSheetSidebar: React.FC<DermaSheetSidebarProps> = ({
  activeSection,
  onSelectSection,
  sectionMeta,
  completedCoreCount,
  totalCoreCount,
  collapsed,
  onToggleCollapse,
  onOpenRecords,
  recordsOpen,
  onToggleShortcuts,
  inDrawer = false,
  vitalSigns,
  onUpdateVitals,
  onOpenExtendedVitals,
  locked = false,
}) => {
  const [openGroups, setOpenGroups] = useState<Record<DermaNavGroupId, boolean>>({
    clinical: true,
    orders: true,
    administration: true,
  });
  const [vitalsExpanded, setVitalsExpanded] = useState(true);

  const toggleGroup = (id: DermaNavGroupId) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const pct = totalCoreCount > 0 ? Math.round((completedCoreCount / totalCoreCount) * 100) : 0;
  const isCompact = !inDrawer && collapsed;

  const vitalsFields = [
    { key: 'bp', label: 'BP', placeholder: '120/80', unit: 'mmHg' },
    { key: 'pulse', label: 'Pulse', placeholder: '72', unit: 'bpm' },
    { key: 'temperature', label: 'Temp', placeholder: '98.6', unit: '°F' },
    { key: 'spo2', label: 'SpO₂', placeholder: '98', unit: '%' },
    { key: 'weight', label: 'Wt', placeholder: '70', unit: 'kg' },
    { key: 'bmi', label: 'BMI', placeholder: '22.5', unit: 'kg/m²' },
  ];

  return (
    <aside
      aria-label="Case sheet navigation"
      className={cn(
        'h-full flex flex-col bg-card border-r border-border/70 transition-[width] duration-200 ease-out shrink-0 select-none',
        inDrawer ? 'w-full border-r-0' : isCompact ? 'w-[64px]' : 'w-[272px]',
      )}
    >
      {/* Top sidebar control */}
      {!inDrawer && (
        <div
          className={cn(
            'h-11 flex items-center border-b border-border/70 px-3 shrink-0 bg-muted/20',
            isCompact ? 'justify-center px-1' : 'justify-between',
          )}
        >
          {!isCompact && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-foreground">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Vitals &amp; SOAP
            </span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-lg"
            title={isCompact ? 'Expand navigation' : 'Collapse navigation'}
            aria-label={isCompact ? 'Expand navigation' : 'Collapse navigation'}
          >
            {isCompact ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto">
        {/* Live Vitals Cockpit Widget (Left Column of Desktop 3-Column Cockpit) */}
        {!isCompact && onUpdateVitals && (
          <div className="mx-2.5 mt-3 rounded-xl bg-[#0a0a0a] text-white border border-emerald-500/25 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-2 border-b border-emerald-500/15">
              <button
                type="button"
                onClick={() => setVitalsExpanded((v) => !v)}
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>Live Vitals</span>
                <ChevronDown
                  className={cn(
                    'h-3 w-3 transition-transform',
                    !vitalsExpanded && '-rotate-90',
                  )}
                />
              </button>
              {onOpenExtendedVitals && (
                <button
                  type="button"
                  onClick={onOpenExtendedVitals}
                  disabled={locked}
                  className="text-[10px] font-medium text-white/70 hover:text-emerald-300 inline-flex items-center gap-1 disabled:opacity-50"
                  title="Open extended vitals capture"
                >
                  <HeartPulse className="h-3 w-3 text-emerald-400" />
                  More
                </button>
              )}
            </div>

            {vitalsExpanded && (
              <div className="p-2.5 grid grid-cols-2 gap-1.5">
                {vitalsFields.map((f) => (
                  <div
                    key={f.key}
                    className="rounded-lg bg-white/[0.04] border border-white/10 px-2 py-1.5 focus-within:border-emerald-500/60"
                  >
                    <div className="flex items-center justify-between text-[10px] text-white/60 leading-none mb-1">
                      <span className="font-medium">{f.label}</span>
                      <span className="text-[9px] text-emerald-400/75">{f.unit}</span>
                    </div>
                    <Input
                      value={String(vitalSigns?.[f.key] ?? '')}
                      onChange={(e) => onUpdateVitals({ [f.key]: e.target.value })}
                      placeholder={f.placeholder}
                      disabled={locked}
                      className="h-6 px-0 py-0 border-0 bg-transparent text-xs font-semibold text-white placeholder:text-white/25 tabular-nums focus-visible:ring-0 focus-visible:ring-offset-0"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Navigation groups */}
        <nav className={cn('py-3 space-y-4', isCompact ? 'px-1.5' : 'px-2.5')}>
          {DERMA_NAV_GROUPS.map((group) => {
            const items = DERMA_SECTIONS.filter((s) => s.group === group.id);
            const groupOpen = isCompact || openGroups[group.id];

            return (
              <div key={group.id}>
                {!isCompact && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors"
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-150',
                        !groupOpen && '-rotate-90',
                      )}
                    />
                  </button>
                )}

                {groupOpen && (
                  <div className={cn('space-y-1', !isCompact && 'mt-1')}>
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeSection === item.id;
                      const meta = sectionMeta[item.id];

                      const button = (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectSection(item.id)}
                          aria-current={isActive ? 'page' : undefined}
                          className={cn(
                            'group relative w-full flex items-center rounded-xl text-[13px] transition-all outline-none',
                            isCompact
                              ? 'justify-center min-h-[44px] px-0'
                              : 'gap-2.5 px-3 min-h-[48px] lg:min-h-[38px] py-1.5',
                            isActive
                              ? 'bg-[#0a0a0a] text-white font-medium border border-emerald-500/35 shadow-xs'
                              : 'text-foreground/75 hover:text-foreground hover:bg-muted/70 border border-transparent',
                          )}
                        >
                          <Icon
                            className={cn(
                              'h-4 w-4 shrink-0 transition-colors',
                              isActive
                                ? 'text-emerald-400'
                                : 'text-muted-foreground group-hover:text-foreground',
                            )}
                          />
                          {!isCompact && (
                            <span className="truncate flex-1 text-left">{item.label}</span>
                          )}

                          {!isCompact && (
                            <span className="flex items-center gap-1.5 shrink-0">
                              {meta?.isLive && (
                                <span className="relative flex h-2 w-2" title="Voice recording active">
                                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                                </span>
                              )}
                              {meta?.badgeCount != null && meta.badgeCount > 0 && (
                                <span
                                  className={cn(
                                    'inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded-full text-[10px] font-semibold tabular-nums',
                                    meta.badgeTone === 'warning'
                                      ? 'bg-amber-500/20 text-amber-400'
                                      : meta.badgeTone === 'success'
                                        ? 'bg-emerald-500/20 text-emerald-400'
                                        : 'bg-muted text-muted-foreground',
                                  )}
                                >
                                  {meta.badgeCount}
                                </span>
                              )}
                              {!meta?.isLive && meta?.hasData && (
                                <span
                                  className={cn(
                                    'h-2 w-2 rounded-full',
                                    isActive ? 'bg-emerald-400' : 'bg-emerald-500/75',
                                  )}
                                  title="Completed"
                                />
                              )}
                            </span>
                          )}

                          {isCompact && meta?.hasData && (
                            <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          )}
                        </button>
                      );

                      if (isCompact) {
                        return (
                          <Tooltip key={item.id} delayDuration={150}>
                            <TooltipTrigger asChild>{button}</TooltipTrigger>
                            <TooltipContent side="right" className="text-xs">
                              {item.label}
                            </TooltipContent>
                          </Tooltip>
                        );
                      }

                      return button;
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* Footer: completion meter + records drawer trigger */}
      <div
        className={cn(
          'border-t border-border/70 p-3 space-y-2.5 bg-muted/20 shrink-0',
          isCompact && 'p-2 space-y-1.5',
        )}
      >
        {!isCompact ? (
          <div className="space-y-1.5 px-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground font-medium">SOAP Progress</span>
              <span className="font-semibold text-foreground tabular-nums">
                {completedCoreCount}/{totalCoreCount} · {pct}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ) : (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <div className="text-center text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums py-0.5 cursor-default">
                {pct}%
              </div>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-xs">
              {completedCoreCount} of {totalCoreCount} core sections documented
            </TooltipContent>
          </Tooltip>
        )}

        <div className={cn('flex items-center gap-1', isCompact ? 'flex-col' : 'justify-between')}>
          {onOpenRecords && (
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={recordsOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={onOpenRecords}
                  className={cn(
                    'min-h-[44px] lg:min-h-[34px] text-xs text-muted-foreground hover:text-foreground rounded-xl',
                    isCompact ? 'w-10 px-0 justify-center' : 'flex-1 justify-start gap-2 px-2.5',
                  )}
                >
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  {!isCompact && <span>Patient Records</span>}
                </Button>
              </TooltipTrigger>
              {isCompact && <TooltipContent side="right">Patient Records</TooltipContent>}
            </Tooltip>
          )}
          {onToggleShortcuts && (
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={onToggleShortcuts}
                  className="min-h-[44px] min-w-[44px] lg:min-h-[34px] lg:min-w-[34px] text-muted-foreground hover:text-foreground shrink-0 rounded-xl"
                  title="Keyboard shortcuts (?)"
                  aria-label="Keyboard shortcuts"
                >
                  <Keyboard className="h-3.5 w-3.5" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side={isCompact ? 'right' : 'top'} className="text-xs">
                Keyboard shortcuts (?)
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
    </aside>
  );
};
