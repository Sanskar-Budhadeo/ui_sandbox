import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FlaskConical,
  LayoutGrid,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import type { HubTabGroup } from '@/clinic-admin/components/StickyHubTabs';
import type { CatalogueEntry } from '@/clinic-admin/components/reports/ReportCatalogue';

export const REPORTS_SAMPLE_PREVIEW_EVENT = 'medikno:reports-sample-preview';
export const REPORTS_SAMPLE_PREVIEW_KEY = 'medikno.clinicAdmin.reportsSamplePreview';

export function readReportsSamplePreview(): boolean {
  try {
    const raw = localStorage.getItem(REPORTS_SAMPLE_PREVIEW_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

interface ModernReportsHubViewProps {
  tabGroups: HubTabGroup[];
  entries: CatalogueEntry[];
  activeGroup: string;
  activeTab: string;
  favourites: string[];
  recents: string[];
  onOpenReport: (value: string) => void;
  onSelectCatalogue: () => void;
  onToggleFavourite: (value: string) => void;
  onSwitchToClassic: () => void;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

type CatalogueFilterMode = 'all' | 'favourites' | 'recents';

const PAGE_SIZE = 8;

const GROUP_SUMMARIES: Record<string, string> = {
  Overview: 'Executive dashboards, branch comparisons, and clinical quality',
  Money: 'Sales, MIS, GST, tax summaries, expenses, and receivables',
  Patients: 'Appointments, no-shows, retention, feedback, and packages',
  Treatments: 'Procedures billed, completion rates, outcomes, and costing',
  Stock: 'Inventory levels, expiry, valuation, purchases, and transfers',
  Team: 'Staff productivity, attendance, and room & machine utilization',
};

export const ModernReportsHubView: React.FC<ModernReportsHubViewProps> = ({
  tabGroups,
  entries,
  activeGroup,
  activeTab,
  favourites,
  recents,
  onOpenReport,
  onSelectCatalogue,
  onToggleFavourite,
  onSwitchToClassic,
  headerRight,
  children,
}) => {
  const [query, setQuery] = useState('');
  const [railOpen, setRailOpen] = useState(true);
  const [catalogueMode, setCatalogueMode] = useState<CatalogueFilterMode>('all');
  const [catalogueCategory, setCatalogueCategory] = useState<string>('All');
  const [page, setPage] = useState(1);
  const [samplePreview, setSamplePreview] = useState<boolean>(readReportsSamplePreview);

  const toggleSamplePreview = () => {
    const next = !samplePreview;
    setSamplePreview(next);
    try {
      localStorage.setItem(REPORTS_SAMPLE_PREVIEW_KEY, String(next));
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event(REPORTS_SAMPLE_PREVIEW_EVENT));
  };

  const reportGroups = useMemo(
    () => tabGroups.filter((g) => g.group !== 'Catalogue'),
    [tabGroups],
  );

  const activeGroupEntry = useMemo(
    () => reportGroups.find((g) => g.group === activeGroup) ?? null,
    [reportGroups, activeGroup],
  );

  const activeEntry = useMemo(
    () => entries.find((e) => e.value === activeTab),
    [entries, activeTab],
  );

  const isCatalogue = activeTab === 'catalogue';
  const ActiveIcon = isCatalogue ? BarChart3 : activeEntry?.icon ?? BarChart3;
  const headerTitle = isCatalogue ? 'All Reports' : activeEntry?.label ?? 'Reports';
  const headerSubtitle = isCatalogue
    ? 'Browse structured clinic analytics by category, favourites, or recent runs'
    : GROUP_SUMMARIES[activeGroup] ?? 'Clinic analytics & operational insights';

  const q = query.trim().toLowerCase();

  // Directory filtering & pagination
  const favouriteSet = useMemo(() => new Set(favourites), [favourites]);
  const recentOrder = useMemo(() => {
    const map = new Map<string, number>();
    recents.forEach((v, idx) => map.set(v, idx));
    return map;
  }, [recents]);

  const directoryItems = useMemo(() => {
    let list = entries;
    if (catalogueMode === 'favourites') {
      list = list.filter((e) => favouriteSet.has(e.value));
    } else if (catalogueMode === 'recents') {
      list = list
        .filter((e) => recentOrder.has(e.value))
        .sort((a, b) => (recentOrder.get(a.value) ?? 99) - (recentOrder.get(b.value) ?? 99));
    }
    if (catalogueCategory !== 'All') {
      list = list.filter((e) => e.group === catalogueCategory);
    }
    if (q) {
      list = list.filter(
        (e) => e.label.toLowerCase().includes(q) || e.group.toLowerCase().includes(q),
      );
    }
    return list;
  }, [entries, catalogueMode, catalogueCategory, q, favouriteSet, recentOrder]);

  useEffect(() => {
    setPage(1);
  }, [catalogueMode, catalogueCategory, q]);

  const totalPages = Math.max(1, Math.ceil(directoryItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(
    () => directoryItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [directoryItems, safePage],
  );

  // Domain rail items (filtered if user types in search)
  const railTabs = useMemo(() => {
    if (!activeGroupEntry) return [];
    if (!q) return activeGroupEntry.tabs;
    return activeGroupEntry.tabs.filter((t) => t.label.toLowerCase().includes(q));
  }, [activeGroupEntry, q]);

  const summaryCards = [
    { key: 'all' as const, label: 'All Reports', count: entries.length, icon: BarChart3 },
    { key: 'favourites' as const, label: 'Favourites', count: favourites.length, icon: Star },
    { key: 'recents' as const, label: 'Recently Run', count: recents.length, icon: Clock },
    { key: 'categories' as const, label: 'Categories', count: reportGroups.length, icon: Layers },
  ];

  return (
    <div className="clinic-settings-report-theme min-w-0 space-y-2.5 bg-[#FCFCFB] p-2.5 sm:p-3 rounded-2xl">
      {/* Single Compact Top Bar — Never Wraps Into Multiple Pill Rows */}
      <div className="rounded-2xl border border-stone-200 bg-white px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Report domains"
          className="flex flex-wrap items-center gap-0.5 rounded-xl bg-stone-100 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isCatalogue}
            onClick={() => {
              onSelectCatalogue();
              setCatalogueMode('all');
              setCatalogueCategory('All');
            }}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-all duration-150',
              isCatalogue
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-stone-600 hover:bg-white/70 hover:text-slate-900',
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
            <span>All</span>
            <span
              className={cn(
                'text-[10px] tabular-nums rounded px-1',
                isCatalogue ? 'bg-white/15 text-white' : 'text-stone-500',
              )}
            >
              {entries.length}
            </span>
          </button>

          {reportGroups.map((g) => {
            const GroupIcon = g.tabs[0]?.icon ?? BarChart3;
            const isGroupActive = !isCatalogue && activeGroup === g.group;
            return (
              <button
                key={g.group}
                type="button"
                role="tab"
                aria-selected={isGroupActive}
                onClick={() => {
                  const first = g.tabs[0];
                  if (first) onOpenReport(first.value);
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-all duration-150',
                  isGroupActive
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-stone-600 hover:bg-white/70 hover:text-slate-900',
                )}
              >
                <GroupIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{g.group}</span>
              </button>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative w-44 sm:w-52">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-500 pointer-events-none" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search reports…"
              aria-label="Search reports"
              className="h-8 pl-8 pr-7 text-xs bg-[#FCFCFB] border-stone-200 focus-visible:ring-emerald-600"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-900"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleSamplePreview}
            aria-pressed={samplePreview}
            className={cn(
              'h-8 px-2.5 text-xs gap-1.5 border-stone-200 transition-colors',
              samplePreview
                ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 hover:text-white'
                : 'text-stone-700 hover:bg-stone-50',
            )}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            {samplePreview ? 'Sample Data: On' : 'Sample Data'}
          </Button>

          {headerRight}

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

      {/* Body: Either All Reports Directory OR Slim Collapsible Domain Rail + Full Report */}
      {isCatalogue ? (
        <div className="space-y-2.5">
          {/* Top Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {summaryCards.map((card) => {
              const Icon = card.icon;
              const isCardActive =
                card.key === 'categories'
                  ? catalogueCategory !== 'All'
                  : catalogueMode === card.key && catalogueCategory === 'All';

              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => {
                    if (card.key === 'categories') {
                      setCatalogueMode('all');
                      setCatalogueCategory(reportGroups[0]?.group ?? 'All');
                    } else {
                      setCatalogueMode(card.key);
                      setCatalogueCategory('All');
                    }
                  }}
                  className={cn(
                    'text-left rounded-xl border px-3.5 py-2.5 transition-all duration-150 hover:-translate-y-[1px] hover:shadow-sm flex items-center justify-between',
                    isCardActive
                      ? 'bg-slate-900 text-white border-transparent shadow-sm ring-2 ring-slate-900'
                      : 'bg-white hover:bg-stone-50 text-slate-900 border-stone-200',
                  )}
                >
                  <div>
                    <p
                      className={cn(
                        'text-xs font-medium',
                        isCardActive ? 'text-white/80' : 'text-stone-500',
                      )}
                    >
                      {card.label}
                    </p>
                    <p className="text-xl font-bold tracking-tight mt-0.5 tabular-nums">
                      {card.count}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'w-9 h-9 rounded-lg flex items-center justify-center',
                      isCardActive ? 'bg-white/15 text-white' : 'bg-stone-100 text-stone-700',
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-stone-200/90 rounded-xl px-3 py-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs text-stone-600 mr-1">
                <Sparkles className="w-3.5 h-3.5 text-stone-700" />
                <span className="font-medium text-stone-800">
                  Showing {directoryItems.length}{' '}
                  {directoryItems.length === 1 ? 'report' : 'reports'}
                </span>
              </div>

              <div className="flex items-center gap-1 bg-stone-100 rounded-lg p-0.5 flex-wrap">
                {['All', ...reportGroups.map((g) => g.group)].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatalogueCategory(cat)}
                    className={cn(
                      'px-2 py-1 rounded-md text-xs font-medium transition-colors',
                      catalogueCategory === cat
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-stone-600 hover:text-slate-900',
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 text-xs text-stone-600">
                <span className="tabular-nums">
                  Page {safePage} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Previous page"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-7 w-7 border-stone-200"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Next page"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-7 w-7 border-stone-200"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>

          {/* Structured Directory Table */}
          <div className="rounded-xl border border-stone-200 bg-white overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            {pagedItems.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-600">
                {catalogueMode === 'favourites'
                  ? 'No favourite reports yet. Star any report below to pin it here.'
                  : catalogueMode === 'recents'
                    ? 'No recently opened reports yet.'
                    : `No reports match “${query}”.`}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-stone-200 bg-[#FCFCFB] text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    <th className="py-2.5 px-3.5">Report</th>
                    <th className="py-2.5 px-3.5">Category</th>
                    <th className="py-2.5 px-3.5 text-center w-24">Favourite</th>
                    <th className="py-2.5 px-3.5 text-right w-28">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {pagedItems.map((entry) => {
                    const EntryIcon = entry.icon ?? BarChart3;
                    const isFav = favouriteSet.has(entry.value);
                    return (
                      <tr
                        key={entry.value}
                        onClick={() => onOpenReport(entry.value)}
                        className="cursor-pointer transition-colors hover:bg-stone-50/80"
                      >
                        <td className="py-2 px-3.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0">
                              <EntryIcon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-slate-900 truncate">
                                {entry.label}
                              </div>
                              <div className="text-[11px] text-stone-500 truncate">
                                {GROUP_SUMMARIES[entry.group] ?? entry.group}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2 px-3.5">
                          <span className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-xs font-medium text-stone-700">
                            {entry.group}
                          </span>
                        </td>
                        <td className="py-2 px-3.5 text-center">
                          <button
                            type="button"
                            aria-label={
                              isFav
                                ? `Remove ${entry.label} from favourites`
                                : `Add ${entry.label} to favourites`
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFavourite(entry.value);
                            }}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-slate-900 transition-colors"
                          >
                            <Star
                              className={cn(
                                'h-4 w-4',
                                isFav ? 'fill-emerald-600 text-emerald-600' : 'text-stone-400',
                              )}
                            />
                          </button>
                        </td>
                        <td className="py-2 px-3.5 text-right">
                          <Button
                            type="button"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenReport(entry.value);
                            }}
                            className="h-7 px-2.5 text-xs gap-1.5 bg-slate-900 text-white hover:bg-slate-800 rounded-lg"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Open
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col md:flex-row md:items-start gap-2.5">
          {/* Slim Collapsible Domain-Only Report Rail (208px) */}
          {railOpen && activeGroupEntry && (
            <aside
              aria-label={`${activeGroupEntry.group} reports`}
              className="md:w-52 shrink-0 rounded-2xl border border-stone-200 bg-white p-2 shadow-[0_1px_2px_rgba(0,0,0,0.02)] md:sticky md:top-3 md:max-h-[calc(100vh-8rem)] flex flex-col gap-1"
            >
              <div className="flex items-center justify-between px-2 py-1 border-b border-stone-100">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  {activeGroupEntry.group} ({activeGroupEntry.tabs.length})
                </span>
                <button
                  type="button"
                  onClick={() => setRailOpen(false)}
                  aria-label="Collapse report list"
                  className="text-stone-400 hover:text-slate-900 p-0.5 rounded"
                >
                  <PanelLeftClose className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="overflow-y-auto space-y-0.5 pr-0.5">
                {railTabs.map((tab) => {
                  const TabIcon = tab.icon;
                  const isSelected = tab.value === activeTab;
                  return (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => onOpenReport(tab.value)}
                      aria-current={isSelected ? 'page' : undefined}
                      className={cn(
                        'w-full flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors',
                        isSelected
                          ? 'bg-emerald-600 text-white font-medium shadow-sm'
                          : 'text-stone-700 hover:bg-emerald-50 hover:text-emerald-800',
                      )}
                    >
                      <TabIcon
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          isSelected ? 'text-white' : 'text-stone-500',
                        )}
                      />
                      <span className="flex-1 truncate">{tab.label}</span>
                      {isSelected && <Check className="h-3 w-3 shrink-0 text-white" />}
                    </button>
                  );
                })}
              </div>
            </aside>
          )}

          {/* Report Content Panel */}
          <div className="flex-1 min-w-0 rounded-2xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-[#FEFEFD] px-4 py-2">
              <div className="flex items-center gap-2 min-w-0">
                {!railOpen && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Expand report list"
                    onClick={() => setRailOpen(true)}
                    className="h-7 w-7 border-stone-200 shrink-0"
                  >
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  </Button>
                )}
                <div className="h-7 w-7 rounded-lg bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0">
                  <ActiveIcon className="h-3.5 w-3.5" />
                </div>
                <h1 className="text-sm font-bold text-slate-900 truncate">{headerTitle}</h1>
                <span className="text-xs text-stone-400">·</span>
                <span className="text-xs text-stone-500 truncate hidden sm:inline">
                  {headerSubtitle}
                </span>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onSelectCatalogue}
                className="h-7 px-2 text-xs gap-1 text-stone-600 hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All Reports
              </Button>
            </header>

            <section key={activeTab} aria-label={headerTitle} className="min-w-0 p-4">
              <Tabs value={activeTab} className="w-full">
                {children}
              </Tabs>
            </section>
          </div>
        </div>
      )}
    </div>
  );
};
