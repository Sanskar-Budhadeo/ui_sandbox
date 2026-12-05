import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Download,
  Lock,
  Loader2,
  Plus,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  CHECKLIST_ITEMS,
  QUICK_START_STEPS,
  type ChecklistItem,
} from '../../lib/onboardingChecklist';
import type { ChecklistCount } from '../../hooks/useMasterOnboardingStatus';
import { GroupWorkbookImportButton } from '../GroupWorkbookImportButton';

interface QuickStartWizardProps {
  clinicId: string;
  clinicName?: string | null;
  readOnly?: boolean;
  counts: Record<string, ChecklistCount>;
  loading?: boolean;
  onOpenItem: (item: ChecklistItem) => void;
  onDownload: (prefill: boolean, scope: { items: ChecklistItem[]; label: string }) => void;
  downloadBusy?: boolean;
  onComplete: () => void;
}

/**
 * The 10-step "get the clinic working" flow. One step open at a time, plain
 * language, with the same inline editors and sheet import used by Full Setup.
 */
export function QuickStartWizard({
  clinicId,
  clinicName,
  readOnly = false,
  counts,
  loading,
  onOpenItem,
  onDownload,
  downloadBusy,
  onComplete,
}: QuickStartWizardProps) {
  const steps = useMemo(
    () =>
      QUICK_START_STEPS.map((step) => {
        const items = step.itemIds
          .map((id) => CHECKLIST_ITEMS.find((i) => i.id === id))
          .filter((i): i is ChecklistItem => !!i);
        const done = items.filter((i) => counts[i.id]?.done).length;
        return { ...step, items, done, complete: items.length > 0 && done === items.length };
      }),
    [counts]
  );

  const firstIncomplete = steps.find((s) => !s.complete)?.id ?? steps[0]?.id;
  const [openStep, setOpenStep] = useState<string | null>(null);
  const activeStep = openStep ?? firstIncomplete;

  const completedSteps = steps.filter((s) => s.complete).length;
  const percent = Math.round((completedSteps / steps.length) * 100);
  const canGoLive = completedSteps === steps.length;

  /** Prerequisites still empty for this item, described in plain language. */
  const blockers = (item: ChecklistItem) =>
    (item.dependsOn ?? [])
      .map((id) => CHECKLIST_ITEMS.find((i) => i.id === id))
      .filter((dep): dep is ChecklistItem => !!dep && !counts[dep.id]?.done);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">
              Quick Start{clinicName ? ` — ${clinicName}` : ''}
            </CardTitle>
            <Badge variant={canGoLive ? 'default' : 'secondary'}>
              Step {Math.min(completedSteps + 1, steps.length)} of {steps.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress value={percent} className="h-2" />
          <p className="text-sm text-muted-foreground">
            {canGoLive
              ? 'All 10 essentials are done — this clinic can go live. Switch to Full Setup for the optional masters.'
              : `${steps.length - completedSteps} step${
                  steps.length - completedSteps === 1 ? '' : 's'
                } left before the clinic can take its first booking.`}
          </p>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {steps.map((step, index) => {
          const isOpen = activeStep === step.id;
          return (
            <Card
              key={step.id}
              className={isOpen ? 'border-primary/40' : step.complete ? 'opacity-90' : ''}
            >
              <button
                type="button"
                onClick={() => setOpenStep(isOpen ? '' : step.id)}
                className="flex w-full items-center gap-3 p-4 text-left"
              >
                {step.complete ? (
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-scoring-excellent" />
                ) : (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold text-muted-foreground">
                    {index + 1}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{step.title}</p>
                  <p className="text-xs text-muted-foreground">{step.why}</p>
                </div>
                <Badge variant="secondary" className="text-xs">
                  {step.done}/{step.items.length}
                </Badge>
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>

              {isOpen && (
                <CardContent className="space-y-2 border-t pt-4">
                  {step.items.map((item) => {
                    const result = counts[item.id];
                    const isDone = !!result?.done;
                    const blocked = blockers(item);
                    const locked = blocked.length > 0 && !isDone;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={readOnly}
                        onClick={() => onOpenItem(item)}
                        className={`flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-left transition-colors ${
                          readOnly ? '' : 'hover:border-primary/40 hover:bg-muted/50'
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          {locked ? (
                            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                          ) : isDone ? (
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-scoring-excellent" />
                          ) : (
                            <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-medium">
                              {item.plainLabel ?? item.label}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {locked
                                ? `Add ${blocked
                                    .map((b) => (b.plainLabel ?? b.label).toLowerCase())
                                    .join(' and ')} first.`
                                : isDone
                                ? result?.source === 'global'
                                  ? `Done — ${result?.globalCount ?? 0} global master record${
                                      (result?.globalCount ?? 0) === 1 ? '' : 's'
                                    }`
                                  : `Done — ${result?.count ?? 0} record${
                                      (result?.count ?? 0) === 1 ? '' : 's'
                                    }`
                                : item.whyItMatters ?? item.hint ?? 'Not filled in yet'}
                            </p>
                          </div>
                        </div>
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
                      </button>
                    );
                  })}

                  {!readOnly && step.items.some((i) => !!i.importKey) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs"
                            disabled={downloadBusy}
                          >
                            {downloadBusy ? (
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="mr-1.5 h-3.5 w-3.5" />
                            )}
                            Download sheet
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-72">
                          <DropdownMenuLabel className="text-body-xs text-muted-foreground">
                            {step.title}
                          </DropdownMenuLabel>
                          <DropdownMenuItem
                            onClick={() =>
                              onDownload(true, {
                                items: step.items.filter((i) => !!i.importKey),
                                label: step.title,
                              })
                            }
                          >
                            With existing data
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() =>
                              onDownload(false, {
                                items: step.items.filter((i) => !!i.importKey),
                                label: step.title,
                              })
                            }
                          >
                            Blank template
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>

                      <GroupWorkbookImportButton
                        group={{ id: step.id, title: step.title, items: step.items }}
                        clinicId={clinicId}
                        clinicName={clinicName}
                        onComplete={onComplete}
                      />
                    </div>
                  )}

                  {!step.complete && (
                    <p className="pt-1 text-xs text-muted-foreground">
                      Skipping this step is allowed, but the clinic will not be marked ready to go
                      live.
                    </p>
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {!loading && !canGoLive && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-muted/40 p-3">
          <span className="text-sm">Next up: {steps.find((s) => !s.complete)?.title}</span>
          <Button size="sm" className="h-8 text-xs" onClick={() => setOpenStep(firstIncomplete)}>
            Open step
            <ArrowRight className="ml-1.5 h-3 w-3" />
          </Button>
        </div>
      )}
    </div>
  );
}
