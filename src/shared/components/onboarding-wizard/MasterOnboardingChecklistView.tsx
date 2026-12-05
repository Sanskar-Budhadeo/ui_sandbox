import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Circle, AlertTriangle, RefreshCw, Plus, ArrowRight, Lock, Globe, Download, Loader2, ChevronDown } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { toast } from 'sonner';
import { downloadChecklistWorkbook } from '@/clinic-admin/lib/workbookTemplateSources';
import { MINIMAL_MASTER_COLUMNS } from '@/clinic-admin/lib/masterEnrichment';
import { useMasterOnboardingStatus } from '@/clinic-admin/hooks/useMasterOnboardingStatus';
import { ONBOARDING_CHECKLIST, type ChecklistItem } from '@/shared/lib/onboarding/onboardingChecklist';
import { ChecklistItemSetupDialog } from '@/clinic-admin/components/ChecklistItemSetupDialog';
import { GroupWorkbookImportButton } from '@/clinic-admin/components/GroupWorkbookImportButton';
import { WorkbookImportAllButton } from '@/clinic-admin/components/WorkbookImportAllButton';
import { ClinicOwnerDialog } from '@/clinic-admin/components/ClinicOwnerDialog';
import { QuickStartWizard } from '@/clinic-admin/components/onboarding/QuickStartWizard';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';


interface MasterOnboardingChecklistViewProps {
  clinicId: string | null;
  clinicName?: string | null;
  /** Hide all add/import affordances (view-only audit mode). */
  readOnly?: boolean;
  /** Acting on a clinic other than the active session's clinic (Super Admin / deployment officer). */
  crossClinic?: boolean;
  /** Initial mode: 'quick' (wizard) or 'full' (checklist audit) */
  initialMode?: 'quick' | 'full';
}

export function MasterOnboardingChecklistView({
  clinicId,
  clinicName,
  readOnly = false,
  crossClinic = false,
  initialMode,
}: MasterOnboardingChecklistViewProps) {
  const status = useMasterOnboardingStatus(clinicId);
  const allItems = ONBOARDING_CHECKLIST.flatMap((g) => g.items);
  /** Prerequisite items (from `dependsOn`) that still have no records. */
  const missingPrerequisites = (item: ChecklistItem) =>
    (item.dependsOn ?? [])
      .map((depId) => allItems.find((i) => i.id === depId))
      .filter((dep): dep is ChecklistItem => !!dep && !status.counts[dep.id]?.done)
      .map((dep) => ({ id: dep.id, label: dep.label }));
  const [activeItem, setActiveItem] = useState<ChecklistItem | null>(null);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [workbookBusy, setWorkbookBusy] = useState(false);
  /** Quick Start shows only the 10 go-live essentials; Full Setup shows every master. */
  const modeKey = `medikno.onboarding.mode.${clinicId ?? 'default'}`;
  const readMode = (): 'quick' | 'full' =>
    initialMode ||
    (localStorage.getItem(modeKey) as 'quick' | 'full') ||
    (localStorage.getItem('medikno.onboarding.mode') as 'quick' | 'full') ||
    'quick';
  const [mode, setMode] = useState<'quick' | 'full'>(readMode);
  const [scopeFilter, setScopeFilter] = useState<'missing' | 'essential' | 'all'>('missing');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  // Switching clinics (deployment manager working a queue) or initialMode restores that clinic's mode.
  useEffect(() => {
    if (initialMode) {
      setMode(initialMode);
    } else {
      setMode(readMode());
    }
  }, [clinicId, initialMode]);

  const switchMode = (next: 'quick' | 'full') => {
    setMode(next);
    localStorage.setItem(modeKey, next);
  };



  /** Downloads the onboarding workbook, pre-filled or as a blank template. */
  const handleWorkbookDownload = async (
    prefill: boolean,
    scope?: { items: ChecklistItem[]; label: string; minimal?: boolean }
  ) => {
    setWorkbookBusy(true);
    try {
      const summary = await downloadChecklistWorkbook(
        scope?.items ?? allItems,
        clinicId,
        scope
          ? `${clinicName || 'clinic'} — ${scope.label}${prefill ? '' : ' template'}`
          : `${clinicName || 'clinic'} onboarding${prefill ? '' : ' template'}`,
        { prefill, minimal: scope?.minimal }
      );
      if (!prefill) {
        toast.success(
          'Blank workbook downloaded — linked columns have dropdowns fed by this clinic and the other tabs'
        );
      } else {
        toast.success(
          `Workbook downloaded: ${summary.clinicRows} clinic row(s) + ${summary.globalRows} global master row(s) pre-filled — add new records below the grey rows`,
          {
            description: [
              summary.emptySheets.length
                ? `${summary.emptySheets.length} tab(s) have no data yet: ${summary.emptySheets.slice(0, 6).join(', ')}${summary.emptySheets.length > 6 ? '…' : ''}`
                : null,
              summary.unassignedCells
                ? `${summary.unassignedCells} linked cell(s) are blank because nothing is assigned on the source record.`
                : null,
              summary.unresolved.length
                ? `Could not resolve: ${summary.unresolved
                    .map((u) => `${u.sheet} (${u.columns.join(', ')})`)
                    .slice(0, 4)
                    .join('; ')}`
                : null,
            ]
              .filter(Boolean)
              .join(' '),
          }
        );
      }
    } catch (e: any) {
      toast.error(e?.message || 'Could not build the workbook.');
    } finally {
      setWorkbookBusy(false);
    }
  };


  /** `clinic_owner` is a role assignment, not a bulk-loadable master. */
  const openItem = (item: ChecklistItem) => {
    if (item.id === 'clinic_owner') setOwnerOpen(true);
    else setActiveItem(item);
  };

  if (!clinicId) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-muted-foreground">
          Select a clinic to review its onboarding readiness.
        </CardContent>
      </Card>
    );
  }

  const remaining = status.requiredTotal - status.requiredDone;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-base">
              Go-live readiness{clinicName ? ` — ${clinicName}` : ''}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Tabs value={mode} onValueChange={(v) => switchMode(v as 'quick' | 'full')}>
                <TabsList className="h-8">
                  <TabsTrigger value="quick" className="text-xs">
                    Onboarding Wizard
                  </TabsTrigger>
                  <TabsTrigger value="full" className="text-xs">
                    Checklist Audit
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              <Badge variant={status.isReady ? 'default' : 'secondary'}>
                {status.completionPercentage}%
              </Badge>
              {!readOnly && (

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" disabled={workbookBusy}>
                      {workbookBusy ? (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="mr-1.5 h-4 w-4" />
                      )}
                      Download workbook
                      <ChevronDown className="ml-1.5 h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-72">
                    <DropdownMenuLabel>Onboarding workbook</DropdownMenuLabel>
                    <DropdownMenuItem onClick={() => handleWorkbookDownload(true)}>
                      <div className="space-y-0.5">
                        <p className="text-body-sm font-medium">With existing data</p>
                        <p className="text-body-xs text-muted-foreground">
                          Global masters and this clinic's rows shown in grey as a guide
                        </p>
                      </div>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleWorkbookDownload(false)}>
                      <div className="space-y-0.5">
                        <p className="text-body-sm font-medium">Blank template</p>
                        <p className="text-body-xs text-muted-foreground">
                          Empty tabs with headers, dropdowns and the fill guide
                        </p>
                      </div>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}

              {!readOnly && (
                <WorkbookImportAllButton clinicId={clinicId} onComplete={status.refetch} />
              )}

              <Button variant="outline" size="sm" onClick={status.refetch} disabled={status.loading}>
                <RefreshCw className={`h-4 w-4 mr-1.5 ${status.loading ? 'animate-spin' : ''}`} />
                Re-check
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress value={status.completionPercentage} className="h-2" />
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span>
              Mandatory masters:{' '}
              <strong className="text-foreground">
                {status.requiredDone}/{status.requiredTotal}
              </strong>
            </span>
            <span>
              All masters:{' '}
              <strong className="text-foreground">
                {status.totalDone}/{status.totalItems}
              </strong>
            </span>
          </div>
          {status.isReady ? (
            <p className="text-sm text-primary font-medium">
              All mandatory masters are loaded — the clinic is ready to go live.
            </p>
          ) : (
            !status.loading && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-muted/40 p-3">
                <span className="text-sm">
                  {remaining} mandatory master{remaining === 1 ? '' : 's'} still empty.
                </span>
                {!readOnly && status.firstIncomplete && (
                  <Button
                    size="sm"
                    className="h-8 text-xs"
                    onClick={() => openItem(status.firstIncomplete!)}
                  >
                    Set up {status.firstIncomplete.label}
                    <ArrowRight className="ml-1.5 h-3 w-3" />
                  </Button>
                )}
              </div>
            )
          )}
        </CardContent>
      </Card>

      {mode === 'quick' ? (
        <QuickStartWizard
          clinicId={clinicId}
          clinicName={clinicName}
          readOnly={readOnly}
          counts={status.counts}
          loading={status.loading}
          onOpenItem={openItem}
          onDownload={(prefill, scope) => handleWorkbookDownload(prefill, scope)}
          downloadBusy={workbookBusy}
          onComplete={status.refetch}
        />
      ) : (
      <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {scopeFilter === 'missing'
            ? 'Showing only missing items needed for clinic readiness. Click any item to configure.'
            : 'Every master, grouped by area. Start with the mandatory ones.'}
        </p>
        <ToggleGroup
          type="single"
          value={scopeFilter}
          onValueChange={(v) => v && setScopeFilter(v as 'missing' | 'essential' | 'all')}
          className="h-8"
        >
          <ToggleGroupItem value="missing" className="h-8 px-3 text-xs">
            Missing only
          </ToggleGroupItem>
          <ToggleGroupItem value="essential" className="h-8 px-3 text-xs">
            Mandatory only
          </ToggleGroupItem>
          <ToggleGroupItem value="all" className="h-8 px-3 text-xs">
            Everything
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {ONBOARDING_CHECKLIST.map((group) => {
          const done = group.items.filter((i) => status.counts[i.id]?.done).length;
          const groupImportable = group.items.filter((i) => !!i.importKey);
          const hasMinimal = groupImportable.some(
            (i) => !!i.importKey && !!MINIMAL_MASTER_COLUMNS[i.importKey]
          );
          const visibleItems =
            scopeFilter === 'missing'
              ? group.items.filter((i) => !status.counts[i.id]?.done)
              : scopeFilter === 'essential'
                ? group.items.filter((i) => i.required)
                : group.items;
          if (!visibleItems.length) return null;
          const groupComplete = done === group.items.length;
          const expanded = openGroups[group.id] ?? !groupComplete;
          return (

            <Card key={group.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setOpenGroups((p) => ({ ...p, [group.id]: !expanded }))}
                    className="flex items-center gap-2 text-left"
                  >
                    <ChevronDown
                      className={`h-4 w-4 text-muted-foreground transition-transform ${
                        expanded ? '' : '-rotate-90'
                      }`}
                    />
                    <CardTitle className="text-base">{group.title}</CardTitle>
                  </button>

                  <div className="flex items-center gap-2">
                    {!readOnly && !!groupImportable.length && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs"
                            disabled={workbookBusy}
                          >
                            {workbookBusy ? (
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="mr-1.5 h-3.5 w-3.5" />
                            )}
                            Download sheet
                            <ChevronDown className="ml-1 h-3 w-3" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-80">
                          <DropdownMenuLabel className="text-body-xs text-muted-foreground">
                            {group.title} — {groupImportable.length} tab
                            {groupImportable.length === 1 ? '' : 's'}
                          </DropdownMenuLabel>
                          <DropdownMenuItem
                            onClick={() =>
                              handleWorkbookDownload(true, {
                                items: groupImportable,
                                label: group.title,
                              })
                            }
                          >
                            <div className="space-y-0.5">
                              <p className="text-body-sm font-medium">With existing data</p>
                              <p className="text-body-xs text-muted-foreground">
                                This clinic's rows and global masters shown in grey as a guide
                              </p>
                            </div>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              handleWorkbookDownload(false, {
                                items: groupImportable,
                                label: group.title,
                              })
                            }
                          >
                            <div className="space-y-0.5">
                              <p className="text-body-sm font-medium">Blank template</p>
                              <p className="text-body-xs text-muted-foreground">
                                Empty tabs with headers, dropdowns and the fill guide
                              </p>
                            </div>
                          </DropdownMenuItem>
                          {hasMinimal && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleWorkbookDownload(false, {
                                  items: groupImportable,
                                  label: `${group.title} short`,
                                  minimal: true,
                                })
                              }
                            >
                              <div className="space-y-0.5">
                                <p className="text-body-sm font-medium">Short sheet (AI completes)</p>
                                <p className="text-body-xs text-muted-foreground">
                                  Only name, brand and unit — AI fills category, GST, HSN on import
                                </p>
                              </div>
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    {!readOnly && (
                      <GroupWorkbookImportButton
                        group={group}
                        clinicId={clinicId}
                        clinicName={clinicName}
                        onComplete={status.refetch}
                      />
                    )}
                    <Badge variant="secondary" className="text-xs">
                      {done}/{group.items.length}
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              {expanded && (
              <CardContent className="space-y-2">
                {visibleItems.map((item) => {

                  const result = status.counts[item.id];
                  const isDone = !!result?.done;
                  const count = result?.count ?? 0;
                  const globalCount = result?.globalCount ?? 0;
                  const source = result?.source ?? 'none';
                  /** Satisfied purely by inherited platform data. */
                  const globalOnly = source === 'global';
                  const blockedBy = missingPrerequisites(item);
                  const locked = blockedBy.length > 0 && !isDone;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={readOnly}
                      onClick={() => openItem(item)}
                      className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-left transition-colors ${
                        readOnly ? '' : 'hover:border-primary/40 hover:bg-muted/50'
                      } ${!isDone && item.required ? 'border-scoring-average/40' : ''}`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        {locked ? (
                          <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                        ) : result?.error ? (
                          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-scoring-average" />
                        ) : isDone ? (
                          <CheckCircle2
                            className={`mt-0.5 h-5 w-5 shrink-0 ${
                              globalOnly ? 'text-info' : 'text-scoring-excellent'
                            }`}
                          />
                        ) : (
                          <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium">{item.label}</span>
                            {item.required && (
                              <Badge variant="outline" className="text-[10px] uppercase">
                                Mandatory
                              </Badge>
                            )}
                            {globalOnly ? (
                              <Badge className="gap-1 bg-info/10 text-[10px] uppercase text-info hover:bg-info/10">
                                <Globe className="h-3 w-3" /> Global masters active
                              </Badge>
                            ) : source === 'global+clinic' ? (
                              <Badge className="gap-1 bg-info/10 text-[10px] uppercase text-info hover:bg-info/10">
                                <Globe className="h-3 w-3" /> Global + clinic
                              </Badge>
                            ) : (item.global || item.globalCapable) ? (
                              <Badge variant="secondary" className="gap-1 text-[10px] uppercase">
                                <Globe className="h-3 w-3" /> Global master
                              </Badge>
                            ) : null}
                            {locked && (
                              <Badge variant="outline" className="gap-1 text-[10px] uppercase">
                                <Lock className="h-3 w-3" /> Locked
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {locked
                              ? `Complete ${blockedBy.map((b) => b.label).join(', ')} first — this master links to those records.`
                              : result?.error
                              ? 'Unable to verify — check access to this master.'
                              : item.hint ??
                                `${count} record${count === 1 ? '' : 's'} loaded`}
                          </p>
                          {globalOnly ? (
                            <p className="text-xs text-info">
                              {globalCount} global master record{globalCount === 1 ? '' : 's'} in use
                              — the clinic has none of its own yet. Add clinic records only if it
                              needs different values.
                            </p>
                          ) : source === 'global+clinic' ? (
                            <p className="text-xs text-info">
                              {count} clinic record{count === 1 ? '' : 's'} + {globalCount} inherited
                              from global masters.
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {!item.hint && (
                          <Badge variant="secondary" className="text-xs">
                            {globalOnly ? globalCount : count}
                          </Badge>
                        )}
                        {!readOnly && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs ${
                              isDone
                                ? 'text-muted-foreground'
                                : 'bg-primary/10 font-medium text-primary'
                            }`}
                          >
                            <Plus className="h-3 w-3" />
                            {isDone ? 'Add more' : 'Add now'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </CardContent>
              )}
            </Card>
          );
        })}
      </div>
      </>
      )}


      <ClinicOwnerDialog
        open={ownerOpen}
        clinicId={clinicId}
        onClose={() => setOwnerOpen(false)}
        onChanged={status.refetch}
      />

      <ChecklistItemSetupDialog
        clinicName={clinicName ?? undefined}
        item={activeItem}
        clinicId={clinicId}
        count={activeItem ? status.counts[activeItem.id]?.count ?? 0 : 0}
        crossClinic={crossClinic}
        missingPrerequisites={activeItem ? missingPrerequisites(activeItem) : []}
        onClose={() => setActiveItem(null)}
        onChanged={status.refetch}
        onOpenItem={(itemId) => {
          const next = ONBOARDING_CHECKLIST.flatMap((g) => g.items).find((i) => i.id === itemId);
          if (next) setTimeout(() => setActiveItem(next), 150);
        }}

      />
    </div>
  );
}

export default MasterOnboardingChecklistView;
