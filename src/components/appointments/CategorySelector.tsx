import React from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { Stethoscope, Syringe } from 'lucide-react';

export type AppointmentCategory = 'clinical' | 'procedure';

interface Props {
  value: AppointmentCategory;
  onChange: (value: AppointmentCategory) => void;
  label?: string;
}

const OPTIONS: { value: AppointmentCategory; label: string; icon: React.ElementType }[] = [
  { value: 'clinical', label: 'Clinical', icon: Stethoscope },
  { value: 'procedure', label: 'Procedure', icon: Syringe },
];

export const CategorySelector: React.FC<Props> = ({ value, onChange, label = 'Booking Category' }) => {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <div className="inline-flex rounded-md border bg-muted/30 p-0.5 w-full">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                'flex-1 inline-flex items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors',
                active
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
    </div>
  );
};
