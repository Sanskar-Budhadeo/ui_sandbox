import React, { useMemo } from 'react';
import { RotateCcw, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import type { HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';

interface ModernPatientsHubViewProps {
  tabGroups: HubTabGroup[];
  activeGroup: string;
  activeTab: string;
  onSelectTab: (group: string, tab: string) => void;
  onSwitchToClassic: () => void;
  children: React.ReactNode;
}

const GROUP_SUMMARIES: Record<string, string> = {
  'Patients & Insights': 'Patient directory, demographics, engagement dashboard, and feedback',
  'Import & Cleanup': 'Bulk CSV imports, duplicate merging, and data integrity checks',
  'Historical Docs': 'Legacy prescription imports and historical document reconciliation',
};

export const ModernPatientsHubView: React.FC<ModernPatientsHubViewProps> = ({
  tabGroups,
  activeGroup,
  activeTab,
  onSelectTab,
  onSwitchToClassic,
  children,
}) => {
  const activeGroupEntry = useMemo(
    () => tabGroups.find((g) => g.group === activeGroup) ?? tabGroups[0],
    [tabGroups, activeGroup],
  );

  const activeMeta = useMemo(() => {
    for (const g of tabGroups) {
      const found = g.tabs.find((t) => t.value === activeTab);
      if (found) return { group: g.group, tab: found };
    }
    return { group: activeGroup, tab: activeGroupEntry?.tabs[0] };
  }, [tabGroups, activeTab, activeGroup, activeGroupEntry]);

  const ActiveIcon = activeMeta.tab?.icon ?? Users;
  const headerTitle = activeMeta.tab?.label ?? 'Patients Hub';
  const headerSubtitle =
    GROUP_SUMMARIES[activeMeta.group] ?? 'Manage clinic patients, imports, and records';

  return (
    <div className="clinic-settings-report-theme min-w-0 space-y-2.5 bg-[#FCFCFB] p-2.5 sm:p-3 rounded-2xl">
      {/* Compact Top Bar: 3 Domain Pills + Classic View + Clean Sub-Navigation */}
      <div className="rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Patient domains"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-stone-100 p-1"
          >
            {tabGroups.map((g) => {
              const GroupIcon = g.tabs[0]?.icon ?? Users;
              const isGroupActive = activeMeta.group === g.group;
              return (
                <button
                  key={g.group}
                  type="button"
                  role="tab"
                  aria-selected={isGroupActive}
                  onClick={() => onSelectTab(g.group, g.tabs[0].value)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-150',
                    isGroupActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-stone-600 hover:bg-white/70 hover:text-slate-900',
                  )}
                >
                  <GroupIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{g.group}</span>
                  <span
                    className={cn(
                      'text-[10px] tabular-nums rounded px-1',
                      isGroupActive ? 'bg-white/15 text-white' : 'text-stone-500',
                    )}
                  >
                    {g.tabs.length}
                  </span>
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSwitchToClassic}
            className="h-8 px-2.5 text-xs gap-1.5 border-stone-200 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all duration-150"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Classic View
          </Button>
        </div>

        {/* Single-Line Sub-Navigation (2–4 items per domain) */}
        <div
          role="navigation"
          aria-label={`${activeMeta.group} sections`}
          className="flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-2"
        >
          {activeGroupEntry?.tabs.map((tab) => {
            const TabIcon = tab.icon;
            const isSelected = tab.value === activeTab;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => onSelectTab(activeGroupEntry.group, tab.value)}
                aria-current={isSelected ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-all duration-150',
                  isSelected
                    ? 'bg-emerald-600 text-white font-medium shadow-sm'
                    : 'bg-stone-50 text-stone-700 border border-stone-200/70 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200',
                )}
              >
                <TabIcon
                  className={cn(
                    'h-3.5 w-3.5 shrink-0',
                    isSelected ? 'text-white' : 'text-stone-500',
                  )}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Card */}
      <div className="rounded-2xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-[#FEFEFD] px-4 sm:px-5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0">
              <ActiveIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-stone-500 leading-none">
                <span>Patients</span>
                <span>/</span>
                <span>{activeMeta.group}</span>
              </div>
              <h1 className="text-sm font-bold text-slate-900 truncate leading-tight mt-0.5">
                {headerTitle}
              </h1>
            </div>
          </div>

          <p className="hidden md:block text-xs text-stone-500 truncate">{headerSubtitle}</p>
        </header>

        <section key={activeTab} aria-label={headerTitle} className="min-w-0 p-3 sm:p-4">
          <Tabs value={activeTab} className="w-full">
            {children}
          </Tabs>
        </section>
      </div>
    </div>
  );
};
