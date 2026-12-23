import React, { useMemo, useState } from 'react';
import { ChevronDown, Package, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { cn } from '@/lib/utils';
import type { HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';
import {
  ClinicAdminHeaderActionsProvider,
  useClinicAdminHeaderActions,
} from '@/clinic-admin/hooks/useClinicAdminHeaderActions';

interface ModernInventoryHubViewProps {
  tabGroups: HubTabGroup[];
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onSwitchToClassic: () => void;
  children: React.ReactNode;
}

const GROUP_SUMMARIES: Record<string, string> = {
  'Stock & Operations': 'Live stock levels, adjustments, and automated treatment consumption',
  Procurement: 'Purchase orders, goods received notes, branch transfers, and suppliers',
  'Control & Audits': 'Low-stock alerts, physical audits, stock ledger, and integrity checks',
  Traceability: 'Batch recall lookup and end-to-end product lifecycle journey',
};

const ModernInventoryHubShell: React.FC<ModernInventoryHubViewProps> = ({
  tabGroups,
  activeTab,
  onSelectTab,
  onSwitchToClassic,
  children,
}) => {
  const { actions } = useClinicAdminHeaderActions();
  const [finderOpen, setFinderOpen] = useState(false);

  const activeMeta = useMemo(() => {
    for (const g of tabGroups) {
      const found = g.tabs.find((t) => t.value === activeTab);
      if (found) return { group: g.group, groupEntry: g, tab: found };
    }
    const firstGroup = tabGroups[0];
    return {
      group: firstGroup?.group ?? 'Stock & Operations',
      groupEntry: firstGroup,
      tab: firstGroup?.tabs[0],
    };
  }, [tabGroups, activeTab]);

  const ActiveIcon = activeMeta.tab?.icon ?? Package;
  const headerTitle = activeMeta.tab?.label ?? 'Inventory Hub';
  const headerSubtitle =
    GROUP_SUMMARIES[activeMeta.group] ?? 'Manage clinic stock, suppliers, and audits';

  return (
    <div className="clinic-settings-report-theme min-w-0 space-y-2.5 bg-[#FCFCFB] p-2.5 sm:p-3 rounded-2xl">
      {/* Compact Top Bar: 4 Domain Pills + Jump Search + Classic View + Single-Line Sub-Nav */}
      <div className="rounded-2xl border border-stone-200 bg-white px-3.5 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Inventory domains"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-stone-100 p-1"
          >
            {tabGroups.map((g) => {
              const GroupIcon = g.tabs[0]?.icon ?? Package;
              const isGroupActive = activeMeta.group === g.group;
              return (
                <button
                  key={g.group}
                  type="button"
                  role="tab"
                  aria-selected={isGroupActive}
                  onClick={() => {
                    const first = g.tabs[0];
                    if (first) onSelectTab(first.value);
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-150',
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

          <div className="flex flex-wrap items-center gap-1.5">
            <Popover open={finderOpen} onOpenChange={setFinderOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs gap-1.5 border-stone-200 text-stone-700 hover:bg-stone-50"
                >
                  <Search className="h-3.5 w-3.5 text-stone-500" />
                  <span>Jump to section…</span>
                  <ChevronDown className="h-3 w-3 text-stone-400" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-0">
                <Command>
                  <CommandInput placeholder="Find inventory section…" />
                  <CommandList>
                    <CommandEmpty>No section found.</CommandEmpty>
                    {tabGroups.map((g) => (
                      <CommandGroup key={g.group} heading={g.group}>
                        {g.tabs.map((t) => {
                          const Icon = t.icon;
                          return (
                            <CommandItem
                              key={t.value}
                              value={`${t.label} ${g.group}`}
                              onSelect={() => {
                                onSelectTab(t.value);
                                setFinderOpen(false);
                              }}
                            >
                              <Icon className="h-3.5 w-3.5 mr-2 text-stone-500" />
                              <span>{t.label}</span>
                            </CommandItem>
                          );
                        })}
                      </CommandGroup>
                    ))}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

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
        </div>

        {/* Single-Line Sub-Navigation (2–5 items per domain) */}
        <div
          role="navigation"
          aria-label={`${activeMeta.group} sections`}
          className="flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-2"
        >
          {activeMeta.groupEntry?.tabs.map((tab) => {
            const TabIcon = tab.icon;
            const isSelected = tab.value === activeTab;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => onSelectTab(tab.value)}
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

      {/* Main Content Card (Full Width for Stock, PO, GRN & Ledger Tables) */}
      <div className="rounded-2xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-[#FEFEFD] px-4 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0">
              <ActiveIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-stone-500 leading-none">
                <span>Inventory</span>
                <span>/</span>
                <span>{activeMeta.group}</span>
              </div>
              <h1 className="text-sm font-bold text-slate-900 truncate leading-tight mt-0.5">
                {headerTitle}
              </h1>
            </div>
            <span className="hidden lg:inline text-xs text-stone-400">·</span>
            <span className="hidden lg:inline text-xs text-stone-500 truncate">
              {headerSubtitle}
            </span>
          </div>

          <div
            data-testid="inventory-fixed-actions"
            className="flex items-center gap-2 shrink-0 flex-wrap justify-end"
          >
            {actions}
          </div>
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

export const ModernInventoryHubView: React.FC<ModernInventoryHubViewProps> = (props) => {
  return (
    <ClinicAdminHeaderActionsProvider>
      <ModernInventoryHubShell {...props} />
    </ClinicAdminHeaderActionsProvider>
  );
};
