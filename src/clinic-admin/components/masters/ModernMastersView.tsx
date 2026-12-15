import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Database,
  Info,
  MoreVertical,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import {
  MASTER_GROUPS,
  MASTER_GROUP_META,
  MASTERS_CATALOG,
  getMasterItemMeta,
  type MasterGroupDefinition,
} from '@/clinic-admin/lib/mastersCatalogMeta';

interface ModernMastersViewProps {
  activeGroup: string;
  activeTab: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  onSelectTab: (group: string, tab: string) => void;
  onSwitchToClassic: () => void;
  topSlot?: React.ReactNode;
  renderContent: () => React.ReactNode;
}

export const ModernMastersView: React.FC<ModernMastersViewProps> = ({
  activeGroup,
  activeTab,
  clinicName,
  clinicLogoUrl,
  onSelectTab,
  onSwitchToClassic,
  topSlot,
  renderContent,
}) => {
  const [filter, setFilter] = useState('');
  const [openMenuGroup, setOpenMenuGroup] = useState<string | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenMenuGroup(null);
      closeTimerRef.current = null;
    }, 180);
  };

  useEffect(() => () => cancelCloseTimer(), []);

  const currentGroupDef: MasterGroupDefinition =
    MASTER_GROUPS.find((g) => g.group === activeGroup) ?? MASTER_GROUPS[0];
  const groupMeta = MASTER_GROUP_META[currentGroupDef.group];
  const activeMeta = getMasterItemMeta(currentGroupDef.group, activeTab);
  const activeLabel =
    activeMeta?.label ??
    currentGroupDef.tabs.find((t) => t.value === activeTab)?.label ??
    'Masters';
  const ActiveIcon = activeMeta?.icon ?? groupMeta?.icon ?? Database;
  const headerSubtitle = activeMeta?.summary || groupMeta?.description || '';

  const q = filter.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return MASTER_GROUPS.filter((g) => {
      if (!q) return true;
      if (g.group.toLowerCase().includes(q)) return true;
      return MASTERS_CATALOG.some(
        (item) =>
          item.group === g.group &&
          (item.label.toLowerCase().includes(q) ||
            item.summary.toLowerCase().includes(q) ||
            item.keywords.some((kw) => kw.toLowerCase().includes(q))),
      );
    });
  }, [q]);

  const handleOpen = (group: string, tab: string) => {
    cancelCloseTimer();
    setOpenMenuGroup(null);
    onSelectTab(group, tab);
  };

  return (
    <div className="clinic-settings-report-theme flex min-w-0 flex-col gap-3.5 md:flex-row md:items-start bg-[#FCFCFB] p-2.5 sm:p-3.5 rounded-2xl">
      {/* Left Navigation Sidebar with 3-Dots Hover Submenus */}
      <aside className="md:w-[292px] lg:w-[312px] shrink-0 rounded-2xl border border-stone-200 bg-white p-3 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col gap-3 md:sticky md:top-3 md:min-h-[calc(100vh-7.5rem)] md:max-h-[calc(100vh-7.5rem)]">
        <div className="relative shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-600 pointer-events-none" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter masters…"
            aria-label="Filter masters"
            className="h-10 pl-9 pr-8 text-sm bg-[#FCFCFB] border-stone-200 text-slate-900 placeholder:text-stone-600 focus-visible:ring-emerald-600"
          />
          {filter && (
            <button
              type="button"
              onClick={() => setFilter('')}
              aria-label="Clear filter"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-600 hover:text-stone-900"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav
          aria-label="Master data categories"
          className="flex flex-1 min-h-0 flex-col gap-2.5 overflow-y-auto pr-0.5"
        >
          {filteredGroups.map((g) => {
            const meta = MASTER_GROUP_META[g.group];
            const GroupIcon = meta?.icon ?? Database;
            const active = g.group === currentGroupDef.group;
            const groupItems = MASTERS_CATALOG.filter((item) => item.group === g.group);
            const matchingItems = q
              ? groupItems.filter(
                  (item) =>
                    item.label.toLowerCase().includes(q) ||
                    item.summary.toLowerCase().includes(q) ||
                    item.keywords.some((kw) => kw.toLowerCase().includes(q)),
                )
              : [];
            const isMenuOpen = openMenuGroup === g.group;

            return (
              <div key={g.group} className="space-y-1.5">
                <Popover
                  open={isMenuOpen}
                  onOpenChange={(open) => {
                    if (!open) setOpenMenuGroup((prev) => (prev === g.group ? null : prev));
                  }}
                >
                  <PopoverAnchor asChild>
                    <div
                      className={cn(
                        'group/nav flex items-center gap-1.5 rounded-xl border px-2.5 py-2.5 transition-all duration-150',
                        active
                          ? 'bg-[#FEFEFD] border-stone-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                          : 'bg-white border-stone-200/80 hover:bg-stone-50/80 hover:border-stone-300',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          handleOpen(g.group, (matchingItems[0] || groupItems[0]).value)
                        }
                        aria-current={active ? 'page' : undefined}
                        className="flex flex-1 min-w-0 items-center gap-2.5 text-left py-0.5 pl-0.5"
                      >
                        <div
                          className={cn(
                            'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors border',
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-stone-100 text-stone-700 border-stone-200 group-hover/nav:bg-white group-hover/nav:text-slate-900',
                          )}
                        >
                          <GroupIcon className="h-[17px] w-[17px]" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className={cn(
                              'text-sm truncate leading-snug',
                              active ? 'font-semibold text-slate-900' : 'font-medium text-slate-800',
                            )}
                          >
                            {meta?.label ?? g.group}
                          </div>
                          <div className="text-xs font-medium text-stone-600 truncate mt-0.5">
                            {active
                              ? activeLabel
                              : `${groupItems[0]?.label ?? ''}${groupItems[1] ? `, ${groupItems[1].label}` : ''}`}
                          </div>
                        </div>
                      </button>

                      <span className="text-xs font-semibold text-stone-700 bg-stone-100 border border-stone-200 rounded-md px-1.5 py-0.5 tabular-nums shrink-0">
                        {g.tabs.length}
                      </span>

                      {/* 3-Dots Hover Menu Trigger */}
                      <button
                        type="button"
                        aria-label={`${g.group} options`}
                        aria-expanded={isMenuOpen}
                        aria-haspopup="menu"
                        onMouseEnter={() => {
                          cancelCloseTimer();
                          setOpenMenuGroup(g.group);
                        }}
                        onMouseLeave={scheduleClose}
                        onClick={(e) => {
                          e.stopPropagation();
                          cancelCloseTimer();
                          setOpenMenuGroup((prev) => (prev === g.group ? null : g.group));
                        }}
                        className={cn(
                          'h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-150',
                          isMenuOpen
                            ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/20'
                            : 'text-stone-600 hover:bg-emerald-600 hover:text-white',
                        )}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </div>
                  </PopoverAnchor>

                  <PopoverContent
                    side="right"
                    align="start"
                    sideOffset={8}
                    onMouseEnter={cancelCloseTimer}
                    onMouseLeave={scheduleClose}
                    onOpenAutoFocus={(e) => e.preventDefault()}
                    role="menu"
                    aria-label={`${g.group} menu`}
                    className="clinic-settings-report-theme w-64 p-1.5 bg-white border border-stone-200 rounded-xl shadow-lg"
                  >
                    <div className="px-2.5 py-1.5 mb-1 border-b border-stone-200 flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                        {meta?.label ?? g.group}
                      </span>
                      <span className="text-xs font-semibold text-stone-700 bg-stone-100 border border-stone-200 rounded px-1.5 py-0.5 tabular-nums">
                        {groupItems.length}
                      </span>
                    </div>
                    <div className="max-h-80 overflow-y-auto space-y-0.5">
                      {groupItems.map((item) => {
                        const ItemIcon = item.icon;
                        const isSelected = active && item.value === activeTab;
                        return (
                          <button
                            key={item.value}
                            type="button"
                            role="menuitem"
                            onClick={() => handleOpen(g.group, item.value)}
                            className={cn(
                              'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-all duration-150',
                              isSelected
                                ? 'bg-emerald-600 text-white font-medium shadow-sm'
                                : 'text-stone-700 hover:bg-emerald-50 hover:text-emerald-800 hover:translate-x-[1px]',
                            )}
                          >
                            <ItemIcon
                              className={cn(
                                'h-4 w-4 shrink-0',
                                isSelected ? 'text-white' : 'text-stone-600',
                              )}
                            />
                            <span className="flex-1 truncate">{item.label}</span>
                            {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-white/95" />}
                          </button>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>

                {/* Inline Search Matches when filtering */}
                {q && matchingItems.length > 0 && (
                  <div className="pl-3 pr-1 py-0.5 space-y-1">
                    {matchingItems.map((item) => {
                      const ItemIcon = item.icon;
                      const isSelected = active && item.value === activeTab;
                      return (
                        <button
                          key={`search-${item.group}/${item.value}`}
                          type="button"
                          onClick={() => handleOpen(item.group, item.value)}
                          className={cn(
                            'w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                            isSelected
                              ? 'bg-emerald-600 text-white font-medium'
                              : 'text-stone-700 hover:bg-emerald-50 hover:text-emerald-800',
                          )}
                        >
                          <ItemIcon
                            className={cn(
                              'h-3.5 w-3.5 shrink-0',
                              isSelected ? 'text-white' : 'text-stone-600',
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {filteredGroups.length === 0 && (
            <p className="px-3 py-4 text-xs text-stone-600 text-center">
              No masters match “{filter}”.
            </p>
          )}

          {/* Active group quick-jump list when idle so left rail feels well populated */}
          {!q && (
            <div className="mt-2 pt-2.5 border-t border-stone-200 flex-1 min-h-0 flex flex-col">
              <div className="px-1.5 pb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                  {currentGroupDef.group} Masters
                </span>
                <span className="text-[11px] font-medium text-stone-500 tabular-nums">
                  {currentGroupDef.tabs.length}
                </span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto space-y-0.5 pr-0.5">
                {currentGroupDef.tabs.map((tab) => {
                  const TabIcon = tab.icon;
                  const isSelected = tab.value === activeTab;
                  return (
                    <button
                      key={`quick-${tab.value}`}
                      type="button"
                      onClick={() => handleOpen(currentGroupDef.group, tab.value)}
                      className={cn(
                        'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-all duration-150',
                        isSelected
                          ? 'bg-emerald-600 text-white font-medium shadow-sm'
                          : 'text-stone-700 hover:bg-emerald-50 hover:text-emerald-800',
                      )}
                    >
                      <TabIcon
                        className={cn(
                          'h-3.5 w-3.5 shrink-0',
                          isSelected ? 'text-white' : 'text-stone-600',
                        )}
                      />
                      <span className="flex-1 truncate">{tab.label}</span>
                      {isSelected && <Check className="h-3 w-3 shrink-0 text-white/95" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </nav>

        <div className="shrink-0 pt-2 border-t border-stone-200 px-1 flex items-center justify-between text-[11px] text-stone-600">
          <span>Hover ⋮ for quick switch</span>
          <span className="font-semibold text-stone-700 tabular-nums">
            {MASTERS_CATALOG.length} masters
          </span>
        </div>
      </aside>

      {/* Main Content Panel */}
      <div className="flex min-w-0 flex-1 flex-col rounded-2xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        {/* Top Panel Header with Icon/Logo & Title */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[#FEFEFD] px-4 sm:px-5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-stone-100 border border-stone-200 text-slate-800 flex items-center justify-center shrink-0">
              <ActiveIcon className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
                {clinicLogoUrl && (
                  <img
                    src={clinicLogoUrl}
                    alt={clinicName || 'Clinic Logo'}
                    className="h-4 w-4 rounded object-contain border border-stone-200 bg-white shrink-0"
                  />
                )}
                <span>{currentGroupDef.group}</span>
                <span className="text-stone-500">/</span>
                <span>{activeLabel}</span>
              </div>
              <h1 className="text-base font-bold text-slate-900 truncate leading-tight">
                {activeLabel}
              </h1>
              {headerSubtitle && (
                <p className="text-xs text-stone-600 truncate mt-0.5">{headerSubtitle}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Sheet>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="Help"
                  className="h-8 px-2.5 text-xs gap-1.5 border-stone-200 text-stone-700 hover:bg-stone-100 hover:text-slate-900 transition-all duration-150"
                >
                  <Info className="h-3.5 w-3.5" />
                  Help
                </Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>{activeLabel}</SheetTitle>
                  <SheetDescription>{currentGroupDef.group}</SheetDescription>
                </SheetHeader>
                <div className="mt-4 space-y-4 text-sm">
                  {headerSubtitle && <p>{headerSubtitle}</p>}
                  {groupMeta?.description && (
                    <p className="text-muted-foreground">{groupMeta.description}</p>
                  )}
                  <div>
                    <p className="mb-2 font-medium">Related {currentGroupDef.group.toLowerCase()} masters</p>
                    <div className="flex flex-wrap gap-2">
                      {currentGroupDef.tabs
                        .filter((t) => t.value !== activeTab)
                        .map((t) => (
                          <Button
                            key={t.value}
                            size="sm"
                            variant="secondary"
                            onClick={() => handleOpen(currentGroupDef.group, t.value)}
                          >
                            {t.label}
                          </Button>
                        ))}
                    </div>
                  </div>
                </div>
              </SheetContent>
            </Sheet>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSwitchToClassic}
              className="h-8 px-2.5 text-xs gap-1.5 border-stone-200 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 hover:shadow-sm transition-all duration-150"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Classic View
            </Button>
          </div>
        </header>

        {/* Master Body */}
        <section
          key={`${currentGroupDef.group}/${activeTab}`}
          aria-label={activeLabel}
          className="min-w-0 flex-1 space-y-3.5 p-4 sm:p-5 bg-[#FCFCFB]/40"
        >
          {topSlot}
          <div className="masters-compact-tables min-w-0">
            {renderContent()}
          </div>
        </section>
      </div>
    </div>
  );
};
