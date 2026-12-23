import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  Info,
  RotateCcw,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import { SETTINGS_GROUPS } from '@/clinic-admin/lib/settingsNavigation';
import { GROUP_HELP, SECTION_HELP } from '@/clinic-admin/lib/settingsHelp';
import {
  GROUP_META,
  SETTINGS_CATALOG,
  getSectionMeta,
} from '@/clinic-admin/lib/settingsCatalogMeta';

interface SettingsGroupEntry {
  id: string;
  label: string;
  sections: readonly (readonly [string, string])[];
}

interface ModernClinicSettingsViewProps {
  activeGroup: SettingsGroupEntry;
  activeSection: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  onSelectSection: (tab: string, sub: string) => void;
  onSwitchToClassic: () => void;
  renderContent: () => React.ReactNode;
}

export const ModernClinicSettingsView: React.FC<ModernClinicSettingsViewProps> = ({
  activeGroup,
  activeSection,
  clinicName,
  clinicLogoUrl,
  onSelectSection,
  onSwitchToClassic,
  renderContent,
}) => {
  const [filter, setFilter] = useState('');
  const [expandedGroup, setExpandedGroup] = useState<string | null>(activeGroup.id);

  useEffect(() => {
    setExpandedGroup(activeGroup.id);
  }, [activeGroup.id]);

  const currentKey = `${activeGroup.id}/${activeSection}`;
  const activeMeta = getSectionMeta(activeGroup.id, activeSection);
  const sectionLabel =
    activeMeta?.label || activeGroup.sections.find(([s]) => s === activeSection)?.[1] || '';
  const ActiveIcon = activeMeta?.icon ?? GROUP_META[activeGroup.id]?.icon ?? Settings;

  const isClinicProfile = currentKey === 'clinic/profile';
  const headerTitle = isClinicProfile ? 'Clinic Information' : sectionLabel;
  const headerSubtitle = isClinicProfile
    ? 'Update your clinic details, logo, and contact information'
    : SECTION_HELP[currentKey] || activeMeta?.summary || GROUP_HELP[activeGroup.id];

  const q = filter.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return SETTINGS_GROUPS.filter((g) => {
      if (!q) return true;
      if (g.label.toLowerCase().includes(q)) return true;
      return SETTINGS_CATALOG.some(
        (item) =>
          item.groupId === g.id &&
          (item.label.toLowerCase().includes(q) ||
            item.summary.toLowerCase().includes(q) ||
            item.keywords.some((kw) => kw.toLowerCase().includes(q))),
      );
    });
  }, [q]);

  const handleOpen = (groupId: string, section: string) => {
    setExpandedGroup(groupId);
    onSelectSection(groupId, section);
  };

  return (
    <div className="clinic-settings-report-theme flex min-w-0 flex-col gap-3.5 md:flex-row md:items-start bg-[#FCFCFB] p-2.5 sm:p-3.5 rounded-2xl">
      {/* Left Navigation Bar with Inline Expandable List View */}
      <aside className="md:w-[292px] lg:w-[304px] shrink-0 rounded-2xl border border-stone-200 bg-white p-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col gap-2 md:sticky md:top-3 md:max-h-[calc(100vh-7.5rem)]">
        <div className="relative shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-600 pointer-events-none" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter settings…"
            aria-label="Filter settings"
            className="h-9 pl-9 pr-8 text-sm bg-[#FCFCFB] border-stone-200 text-slate-900 placeholder:text-stone-600 focus-visible:ring-emerald-600"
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
          aria-label="Settings categories"
          className="flex flex-1 min-h-0 flex-col gap-1 overflow-y-auto pr-0.5"
        >
          {filteredGroups.map((g) => {
            const groupMeta = GROUP_META[g.id];
            const GroupIcon = groupMeta?.icon ?? Settings;
            const active = g.id === activeGroup.id;
            const groupItems = SETTINGS_CATALOG.filter((item) => item.groupId === g.id);
            const matchingItems = q
              ? groupItems.filter(
                  (item) =>
                    item.label.toLowerCase().includes(q) ||
                    item.summary.toLowerCase().includes(q) ||
                    item.keywords.some((kw) => kw.toLowerCase().includes(q)),
                )
              : [];
            const isExpanded = q ? matchingItems.length > 0 : expandedGroup === g.id;

            return (
              <div
                key={g.id}
                className={cn(
                  'rounded-xl border transition-colors duration-150',
                  active
                    ? 'bg-[#FEFEFD] border-stone-300 shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                    : 'bg-white border-stone-200/80 hover:border-stone-300',
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (q) {
                      handleOpen(g.id, (matchingItems[0] || groupItems[0]).section);
                    } else {
                      setExpandedGroup((prev) => (prev === g.id ? null : g.id));
                    }
                  }}
                  aria-current={active ? 'page' : undefined}
                  aria-expanded={isExpanded}
                  aria-controls={`settings-group-${g.id}`}
                  className="group/nav w-full flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-stone-50/80"
                >
                  <div
                    className={cn(
                      'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors border',
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-stone-100 text-stone-700 border-stone-200 group-hover/nav:bg-white group-hover/nav:text-slate-900',
                    )}
                  >
                    <GroupIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        'text-sm truncate leading-tight',
                        active ? 'font-semibold text-slate-900' : 'font-medium text-slate-800',
                      )}
                    >
                      {g.label}
                    </div>
                    {active && !isExpanded && (
                      <div className="text-[11px] font-medium text-stone-600 truncate mt-0.5 leading-tight">
                        {sectionLabel}
                      </div>
                    )}
                  </div>

                  <span className="text-[11px] font-semibold text-stone-600 bg-stone-100 border border-stone-200 rounded-md px-1.5 py-0.5 tabular-nums shrink-0">
                    {g.sections.length}
                  </span>

                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200',
                      isExpanded && 'rotate-180 text-emerald-700',
                    )}
                  />
                </button>

                {/* Inline Expandable Sub-options List */}
                {!q && (
                  <div
                    id={`settings-group-${g.id}`}
                    className={cn(
                      'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                      isExpanded
                        ? 'grid-rows-[1fr] opacity-100 visible'
                        : 'grid-rows-[0fr] opacity-0 invisible',
                    )}
                  >
                    <div className="overflow-hidden">
                      <div
                        role="region"
                        aria-label={`${g.label} options`}
                        className="px-2 pb-2 pt-1 space-y-0.5 border-t border-stone-100"
                      >
                        {groupItems.map((item) => {
                          const ItemIcon = item.icon;
                          const isSelected = active && item.section === activeSection;
                          return (
                            <button
                              key={item.section}
                              type="button"
                              onClick={() => handleOpen(g.id, item.section)}
                              aria-current={isSelected ? 'true' : undefined}
                              className={cn(
                                'w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-all duration-150',
                                isSelected
                                  ? 'bg-emerald-600 text-white font-medium shadow-sm'
                                  : 'text-stone-700 hover:bg-emerald-50 hover:text-emerald-800',
                              )}
                            >
                              <ItemIcon
                                className={cn(
                                  'h-3.5 w-3.5 shrink-0',
                                  isSelected ? 'text-white' : 'text-stone-500',
                                )}
                              />
                              <span className="flex-1 truncate">{item.label}</span>
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-white/95" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Inline Search Matches when filtering */}
                {q && matchingItems.length > 0 && (
                  <div
                    id={`settings-group-${g.id}`}
                    className="px-2 pb-2 pt-1 space-y-0.5 border-t border-stone-100"
                  >
                    {matchingItems.map((item) => {
                      const ItemIcon = item.icon;
                      const isSelected = active && item.section === activeSection;
                      return (
                        <button
                          key={`search-${item.groupId}/${item.section}`}
                          type="button"
                          onClick={() => handleOpen(item.groupId, item.section)}
                          className={cn(
                            'w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                            isSelected
                              ? 'bg-emerald-600 text-white font-medium shadow-sm'
                              : 'text-stone-700 hover:bg-emerald-50 hover:text-emerald-800',
                          )}
                        >
                          <ItemIcon
                            className={cn(
                              'h-3.5 w-3.5 shrink-0',
                              isSelected ? 'text-white' : 'text-stone-500',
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
              No settings match “{filter}”.
            </p>
          )}
        </nav>
      </aside>

      {/* Main Content Panel */}
      <div className="flex min-w-0 flex-1 flex-col rounded-2xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        {/* Top Header with Logo & Title */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[#FEFEFD] px-4 sm:px-5 py-3">
          <div className="flex items-center gap-3 min-w-0">
            {isClinicProfile && clinicLogoUrl ? (
              <div className="h-10 w-10 rounded-xl border border-stone-200 bg-white p-1 flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                <img
                  src={clinicLogoUrl}
                  alt={clinicName || 'Clinic Logo'}
                  className="h-full w-full object-contain"
                />
              </div>
            ) : (
              <div className="h-10 w-10 rounded-xl bg-stone-100 border border-stone-200 text-stone-700 flex items-center justify-center shrink-0">
                {isClinicProfile ? (
                  <Building2 className="h-5 w-5" />
                ) : (
                  <ActiveIcon className="h-4 w-4" />
                )}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-stone-600">
                <span>{activeGroup.label}</span>
                <span className="text-stone-500">/</span>
                <span>{sectionLabel}</span>
              </div>
              <h1 className="text-base font-bold text-slate-900 truncate leading-tight">
                {headerTitle}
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
                  <SheetTitle>{sectionLabel}</SheetTitle>
                  <SheetDescription>{activeGroup.label}</SheetDescription>
                </SheetHeader>
                <div className="mt-4 space-y-4 text-sm">
                  {(SECTION_HELP[currentKey] || activeMeta?.summary) && (
                    <p>{SECTION_HELP[currentKey] || activeMeta?.summary}</p>
                  )}
                  <p className="text-muted-foreground">{GROUP_HELP[activeGroup.id]}</p>
                  <div>
                    <p className="mb-2 font-medium">Related settings</p>
                    <div className="flex flex-wrap gap-2">
                      {activeGroup.sections
                        .filter(([v]) => v !== activeSection)
                        .map(([v, l]) => (
                          <Button
                            key={v}
                            size="sm"
                            variant="secondary"
                            onClick={() => handleOpen(activeGroup.id, v)}
                          >
                            {l}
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

        {/* Active Setting Body */}
        <section
          key={currentKey}
          aria-label={sectionLabel}
          className="min-w-0 flex-1 space-y-4 p-4 sm:p-5 bg-[#FCFCFB]/40"
        >
          {renderContent()}
        </section>
      </div>
    </div>
  );
};
