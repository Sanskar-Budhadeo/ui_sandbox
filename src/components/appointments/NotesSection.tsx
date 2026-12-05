import React from 'react';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface NotesSectionProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  maxLength?: number;
  error?: string;
}

export const NotesSection: React.FC<NotesSectionProps> = ({
  value,
  onChange,
  label = 'Special Instructions',
  placeholder = 'Add any special notes for this appointment...',
  maxLength = 500,
  error,
}) => {
  return (
    <div className="space-y-2">
      <Label>{label} (Optional)</Label>
      <Textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        rows={3}
        voiceMode="translate_english"
      />
      {value.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {value.length}/{maxLength}
        </p>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
};
