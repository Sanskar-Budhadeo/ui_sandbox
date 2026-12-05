import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ShieldAlert, Copy, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { SafetyFinding, SafetySeverity } from '@/doctor/hooks/usePrescriptionSafetyChecks';

interface PrescriptionSafetyPanelProps {
  findings: SafetyFinding[];
  loading?: boolean;
  checkingInteractions?: boolean;
  requiresAcknowledgement: boolean;
  acknowledged: boolean;
  onAcknowledgeChange: (checked: boolean) => void;
}

const severityStyles: Record<SafetySeverity, string> = {
  major: 'border-transparent bg-destructive text-destructive-foreground',
  moderate: 'border-transparent bg-amber-600 text-white',
  minor: 'border-transparent bg-secondary/90 text-secondary-foreground',
};

const severityLabel: Record<SafetySeverity, string> = {
  major: 'Major',
  moderate: 'Moderate',
  minor: 'Minor',
};

const typeIcon: Record<SafetyFinding['type'], React.ReactNode> = {
  interaction: <AlertTriangle className="h-3.5 w-3.5" />,
  allergy: <ShieldAlert className="h-3.5 w-3.5" />,
  duplicate: <Copy className="h-3.5 w-3.5" />,
};

/**
 * Clinical safety notification panel for drug-drug interactions, allergy
 * conflicts, and duplicate therapy.
 *
 * Drug-drug interactions notify the doctor prominently (naming both medicines)
 * while allowing them to continue/save if clinically appropriate. Only severe
 * allergy conflicts require explicit acknowledgement before saving.
 */
export const PrescriptionSafetyPanel: React.FC<PrescriptionSafetyPanelProps> = ({
  findings,
  loading,
  checkingInteractions,
  requiresAcknowledgement,
  acknowledged,
  onAcknowledgeChange,
}) => {
  const [open, setOpen] = useState(true);

  if (findings.length === 0) {
    if (checkingInteractions && !loading) {
      return (
        <div
          className="flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          Checking prescribed medicines for possible drug-drug interactions…
        </div>
      );
    }
    return null;
  }

  const severeCount = findings.filter((f) => f.severity === 'major').length;
  const interactionCount = findings.filter((f) => f.type === 'interaction').length;

  return (
    <div
      role="alert"
      aria-live="polite"
      className={cn(
        'rounded-lg border p-3 space-y-2',
        severeCount > 0
          ? 'border-destructive/50 bg-destructive/10'
          : 'border-amber-500/50 bg-amber-50/70 dark:bg-amber-950/20',
      )}
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 text-left">
          <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            <AlertTriangle
              className={cn('h-4 w-4 shrink-0', severeCount > 0 ? 'text-destructive' : 'text-amber-600')}
            />
            <span>
              {interactionCount > 0
                ? `${interactionCount} Possible Drug Interaction${interactionCount === 1 ? '' : 's'} Detected`
                : `Safety Check: ${findings.length} Finding${findings.length === 1 ? '' : 's'}`}
            </span>
            {severeCount > 0 && (
              <Badge className={severityStyles.major}>{severeCount} major</Badge>
            )}
            {checkingInteractions && (
              <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin" /> Checking remaining pairs…
              </span>
            )}
          </span>
          <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')} />
        </CollapsibleTrigger>

        {interactionCount > 0 && (
          <p className="mt-1 text-xs text-muted-foreground">
            Possible interaction between prescribed medicines below. You may adjust the regimen or continue if clinically appropriate.
          </p>
        )}

        <CollapsibleContent className="mt-2 space-y-2">
          {findings.map((f) => (
            <div
              key={f.id}
              className="flex items-start gap-2.5 rounded-md border border-border/60 bg-background/90 p-2.5 text-xs shadow-sm"
            >
              <Badge className={cn('shrink-0 gap-1', severityStyles[f.severity])}>
                {typeIcon[f.type]}
                {severityLabel[f.severity]}
              </Badge>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="font-semibold text-foreground">{f.title}</p>
                  {f.type === 'interaction' && f.source && (
                    <Badge variant="outline" className="text-[10px] font-normal px-1.5 py-0">
                      {f.source === 'ai' ? 'AI clinical check' : 'Interaction DB'}
                    </Badge>
                  )}
                </div>
                {f.description && <p className="text-muted-foreground">{f.description}</p>}
                {f.recommendation && (
                  <p className="text-foreground/80 italic">Suggestion: {f.recommendation}</p>
                )}
              </div>
            </div>
          ))}
        </CollapsibleContent>
      </Collapsible>

      {requiresAcknowledgement && (
        <label className="flex items-start gap-2 pt-1 text-xs font-medium text-destructive cursor-pointer">
          <Checkbox
            checked={acknowledged}
            onCheckedChange={(v) => onAcknowledgeChange(Boolean(v))}
            className="mt-0.5"
          />
          I have reviewed the severe allergy conflict(s) above and confirm this prescription is clinically appropriate.
        </label>
      )}
    </div>
  );
};
