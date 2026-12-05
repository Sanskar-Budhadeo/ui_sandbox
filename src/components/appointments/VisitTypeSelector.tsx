import React from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Sparkles, RefreshCcw } from 'lucide-react';

export type VisitType = 'baseline' | 'follow_up';

interface Props {
  value: VisitType;
  onChange: (value: VisitType) => void;
  label?: string;
  /** Hint shown under the toggle when the patient has prior visits but Baseline is still selected. */
  suggestFollowUp?: boolean;
  /** Disable Follow-up when the patient has no prior visit to compare against. */
  disableFollowUp?: boolean;
}

const OPTIONS: { value: VisitType; label: string; icon: React.ElementType; hint: string }[] = [
  { value: 'baseline', label: 'Baseline', icon: Sparkles, hint: 'New visit · baseline scan' },
  { value: 'follow_up', label: 'Follow-up', icon: RefreshCcw, hint: 'Compare with previous scan' },
];

export const VisitTypeSelector: React.FC<Props> = ({
  value,
  onChange,
  label = 'Visit Type',
  suggestFollowUp,
  disableFollowUp,
}) => {
  const active = OPTIONS.find((o) => o.value === value);
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <div className="inline-flex rounded-md border bg-muted/30 p-0.5 w-full">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isActive = value === opt.value;
          const isDisabled = opt.value === 'follow_up' && !!disableFollowUp;
          return (
            <button
              key={opt.value}
              type="button"
              disabled={isDisabled}
              title={isDisabled ? 'No previous visit to compare — available from the second visit onwards' : undefined}
              onClick={() => !isDisabled && onChange(opt.value)}
              className={cn(
                'flex-1 inline-flex items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors',
                isDisabled && 'opacity-40 cursor-not-allowed',
                isActive
                  ? 'bg-background text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {opt.label}
            </button>
          );
        })}
      </div>
      {active && (
        <p className="text-[11px] text-muted-foreground">{active.hint}</p>
      )}
      {disableFollowUp && (
        <p className="text-[11px] text-muted-foreground">New patient — follow-up is available from the next visit.</p>
      )}
      {suggestFollowUp && value === 'baseline' && (

        <button
          type="button"
          onClick={() => onChange('follow_up')}
          className="text-[11px] text-primary hover:underline"
        >
          This patient has prior visits — switch to Follow-up?
        </button>
      )}
    </div>
  );
};
