import React from 'react';
import { cn } from '@/lib/utils';
import type { DermaSubTab } from '../dermaSheetSections';

interface ClinicalSectionHeaderProps {
  title: string;
  description?: string;
  subTabs?: DermaSubTab[];
  activeSubTab?: string;
  onSubTabChange?: (id: string) => void;
  actions?: React.ReactNode;
}

export const ClinicalSectionHeader: React.FC<ClinicalSectionHeaderProps> = ({
  title,
  description,
  subTabs,
  activeSubTab,
  onSubTabChange,
  actions,
}) => {
  const visibleSubTabs = (subTabs || []).filter((t) => !t.hidden);

  return (
    <div className="mb-5">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">{title}</h1>
          {description && (
            <p className="text-xs sm:text-[13px] text-muted-foreground mt-0.5">{description}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>

      {visibleSubTabs.length > 0 && onSubTabChange && (
        <div
          role="tablist"
          aria-label={`${title} views`}
          className="mt-4 flex items-center gap-1.5 border-b border-border/70 overflow-x-auto scrollbar-none pb-0.5"
        >
          {visibleSubTabs.map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSubTabChange(tab.id)}
                className={cn(
                  'relative inline-flex items-center gap-1.5 px-3.5 min-h-[44px] lg:min-h-[36px] text-[13px] whitespace-nowrap transition-colors border-b-2 -mb-px outline-none rounded-t-lg',
                  active
                    ? 'border-emerald-500 text-foreground font-semibold bg-emerald-500/5'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/40',
                )}
              >
                <span>{tab.label}</span>
                {tab.badgeCount != null && tab.badgeCount > 0 && (
                  <span
                    className={cn(
                      'inline-flex items-center justify-center min-w-[18px] h-[18px] px-1.5 rounded-full text-[10px] font-semibold tabular-nums',
                      tab.badgeTone === 'warning'
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : tab.badgeTone === 'success'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-muted text-muted-foreground',
                    )}
                  >
                    {tab.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
