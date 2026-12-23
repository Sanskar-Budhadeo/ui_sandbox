import React, { useMemo, useState } from 'react';
import {
  Brain,
  ChevronDown,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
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
import { AiEmbeddingToolbar } from '@/clinic-admin/components/masters/AiEmbeddingToolbar';
import {
  ClinicAdminHeaderActionsProvider,
  useClinicAdminHeaderActions,
} from '@/clinic-admin/hooks/useClinicAdminHeaderActions';

interface ModernMastersHubViewProps {
  tabGroups: HubTabGroup[];
  activeGroup: string;
  activeTab: string;
  onSelectTab: (group: string, tab: string) => void;
  onOpenWizard: () => void;
  onSwitchToClassic: () => void;
  children: React.ReactNode;
}

const AI_SUPPORTED_TABS = new Set([
  'procedures',
  'medicines',
  'brands',
  'rx',
  'lab',
  'products',
]);

const ModernMastersHubShell: React.FC<ModernMastersHubViewProps> = ({
  tabGroups,
  activeGroup,
  activeTab,
  onSelectTab,
  onOpenWizard,
  onSwitchToClassic,
  children,
}) => {
  const { clinic } = useClinic();
  const { actions } = useClinicAdminHeaderActions();
  const [finderOpen, setFinderOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const { data: counts } = useQuery({
    queryKey: ['masters-overview-counts', clinic?.id],
    queryFn: async () => {
      if (!clinic?.id) return null;
      const q = (table: string, filterClinic = true) => {
        const query = (supabase.from as any)(table).select('id', { count: 'exact', head: true });
        return filterClinic ? query.eq('clinic_id', clinic.id) : query;
      };
      const [
        procedures,
        treatCats,
        serviceAreas,
        labTests,
        medications,
        brands,
        devices,
        resources,
        pricingTiers,
        prodCats,
        storage,
      ] = await Promise.all([
        q('clinic_procedures').eq('is_active', true),
        q('treatment_categories', false),
        q('service_areas'),
        q('lab_test_catalog'),
        q('medications'),
        q('brands'),
        q('device_master'),
        q('clinic_resources'),
        q('pricing_tiers'),
        q('product_categories', false),
        q('storage_locations'),
      ]);
      return {
        procedures: procedures.count ?? 0,
        treatCats: treatCats.count ?? 0,
        serviceAreas: serviceAreas.count ?? 0,
        labTests: labTests.count ?? 0,
        medicines: medications.count ?? 0,
        brands: brands.count ?? 0,
        devices: devices.count ?? 0,
        resources: resources.count ?? 0,
        pricingTiers: pricingTiers.count ?? 0,
        prodCats: prodCats.count ?? 0,
        storage: storage.count ?? 0,
      };
    },
    enabled: !!clinic?.id,
  });

  const configuredCount = counts
    ? Object.values(counts).filter((n) => (n as number) > 0).length
    : 0;
  const totalSetup = 11;
  const setupPct = Math.round((configuredCount / totalSetup) * 100);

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

  const ActiveIcon = activeMeta.tab?.icon ?? Layers;
  const headerTitle = activeMeta.tab?.label ?? 'Masters';
  const supportsAi = AI_SUPPORTED_TABS.has(activeTab);

  return (
    <div className="clinic-settings-report-theme min-w-0 space-y-3 bg-[#FCFCFB] p-2.5 sm:p-3.5 rounded-2xl">
      {/* Top Navigation & Quick-Jump Bar (Full-Width, Zero Table Squeeze) */}
      <div className="rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* 4 Domain Segmented Pills */}
          <div
            role="tablist"
            aria-label="Master domains"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-stone-100 p-1"
          >
            {tabGroups.map((g) => {
              const GroupIcon = g.tabs[0]?.icon ?? Layers;
              const isGroupActive = activeMeta.group === g.group;
              return (
                <button
                  key={g.group}
                  type="button"
                  role="tab"
                  aria-selected={isGroupActive}
                  onClick={() => onSelectTab(g.group, g.tabs[0].value)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150',
                    isGroupActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-stone-600 hover:bg-white/70 hover:text-slate-900',
                  )}
                >
                  <GroupIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{g.group}</span>
                  <span
                    className={cn(
                      'text-[10px] tabular-nums rounded px-1 py-0.2',
                      isGroupActive ? 'bg-white/15 text-white' : 'text-stone-500',
                    )}
                  >
                    {g.tabs.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right Utilities: Quick Jump + Setup Progress + Classic View */}
          <div className="flex flex-wrap items-center gap-2">
            <Popover open={finderOpen} onOpenChange={setFinderOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2.5 text-xs gap-1.5 border-stone-200 text-stone-700 hover:bg-stone-50"
                >
                  <Search className="h-3.5 w-3.5 text-stone-500" />
                  <span>Jump to master…</span>
                  <ChevronDown className="h-3 w-3 text-stone-400" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-72 p-0">
                <Command>
                  <CommandInput placeholder="Find any master…" />
                  <CommandList>
                    <CommandEmpty>No master found.</CommandEmpty>
                    {tabGroups.map((g) => (
                      <CommandGroup key={g.group} heading={g.group}>
                        {g.tabs.map((t) => {
                          const Icon = t.icon;
                          return (
                            <CommandItem
                              key={t.value}
                              value={`${t.label} ${g.group}`}
                              onSelect={() => {
                                onSelectTab(g.group, t.value);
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

            {/* Compact Setup Progress Pill */}
            <div className="hidden sm:flex items-center gap-2 rounded-lg border border-stone-200 bg-[#FCFCFB] px-2.5 py-1">
              <span className="text-[11px] font-medium text-stone-600 tabular-nums">
                <strong className="font-semibold text-slate-900">
                  {configuredCount}/{totalSetup}
                </strong>{' '}
                ready
              </span>
              <Progress value={setupPct} className="w-14 h-1.5 bg-stone-200" />
              <button
                type="button"
                onClick={onOpenWizard}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-800"
              >
                <Sparkles className="h-3 w-3" />
                Wizard
              </button>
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
        </div>

        {/* Active Domain Sub-Navigation Strip */}
        <div
          role="navigation"
          aria-label={`${activeMeta.group} masters`}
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

      {/* Main Content Card (Full Width for Tables) */}
      <div className="rounded-2xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        {/* Fixed-Position Section Header & Action Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[#FEFEFD] px-4 sm:px-5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0">
              <ActiveIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-stone-500 leading-none">
                <span>Masters</span>
                <span>/</span>
                <span>{activeMeta.group}</span>
              </div>
              <h1 className="text-base font-bold text-slate-900 truncate leading-tight mt-0.5">
                {headerTitle}
              </h1>
            </div>
          </div>

          <div
            data-testid="masters-fixed-actions"
            className="flex items-center gap-2 shrink-0 flex-wrap justify-end"
          >
            {supportsAi && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAiOpen((v) => !v)}
                aria-expanded={aiOpen}
                className={cn(
                  'h-8 px-2.5 text-xs gap-1.5 border-stone-200',
                  aiOpen
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'text-stone-700 hover:bg-stone-50',
                )}
              >
                <Brain className="h-3.5 w-3.5" />
                AI Search
              </Button>
            )}
            {actions}
          </div>
        </header>

        {/* Collapsible AI Search Strip (only when toggled open) */}
        {supportsAi && aiOpen && (
          <div className="border-b border-stone-100 bg-[#FCFCFB] px-4 sm:px-5 py-1">
            <AiEmbeddingToolbar activeTab={activeTab} />
          </div>
        )}

        {/* Active Master Table / Body */}
        <section key={activeTab} aria-label={headerTitle} className="min-w-0 p-4 sm:p-5">
          <Tabs value={activeTab} className="w-full">
            {children}
          </Tabs>
        </section>
      </div>
    </div>
  );
};

export const ModernMastersHubView: React.FC<ModernMastersHubViewProps> = (props) => {
  return (
    <ClinicAdminHeaderActionsProvider>
      <ModernMastersHubShell {...props} />
    </ClinicAdminHeaderActionsProvider>
  );
};
