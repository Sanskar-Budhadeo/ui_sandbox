import React from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Clock } from 'lucide-react';
import { DURATION_OPTIONS } from './appointmentSchema';

interface DurationSelectorProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  error?: string;
}

export const DurationSelector: React.FC<DurationSelectorProps> = ({
  value,
  onChange,
  label = 'Duration',
  error,
}) => {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <Select 
        value={value.toString()} 
        onValueChange={(v) => onChange(parseInt(v))}
      >
        <SelectTrigger className="h-10">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <SelectValue />
          </div>
        </SelectTrigger>
        <SelectContent>
          {DURATION_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value.toString()}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};
