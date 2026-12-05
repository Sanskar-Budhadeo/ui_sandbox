import React from 'react';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ClipboardList } from 'lucide-react';
import { APPOINTMENT_TYPES, AppointmentType } from './appointmentSchema';

interface AppointmentTypeSelectorProps {
  value: AppointmentType;
  onChange: (value: AppointmentType) => void;
  label?: string;
  error?: string;
}

const TYPE_LABELS: Record<AppointmentType, string> = {
  consultation: 'Consultation',
  follow_up: 'Follow-up',
  procedure: 'Procedure',
  emergency: 'Emergency',
  treatment: 'Treatment',
};

export const AppointmentTypeSelector: React.FC<AppointmentTypeSelectorProps> = ({
  value,
  onChange,
  label = 'Appointment Type',
  error,
}) => {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={(v) => onChange(v as AppointmentType)}>
        <SelectTrigger className="h-10">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <SelectValue />
          </div>
        </SelectTrigger>
        <SelectContent>
          {APPOINTMENT_TYPES.map((type) => (
            <SelectItem key={type} value={type}>
              {TYPE_LABELS[type]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};
