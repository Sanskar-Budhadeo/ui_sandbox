import React, { useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface DobPickerProps {
  /** ISO date string yyyy-mm-dd (or empty) */
  value: string;
  onChange: (value: string) => void;
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Friendly Date-of-Birth picker: three dropdowns (Day / Month / Year).
 * Avoids the native <input type="date"> UX with its year-jump dropdown.
 */
export const DobPicker: React.FC<DobPickerProps> = ({ value, onChange }) => {
  const [y, m, d] = useMemo(() => {
    if (!value) return ['', '', ''] as const;
    const parts = value.split('-');
    return [parts[0] || '', parts[1] || '', parts[2] || ''] as const;
  }, [value]);

  const currentYear = new Date().getFullYear();
  const years = useMemo(
    () => Array.from({ length: 120 }, (_, i) => String(currentYear - i)),
    [currentYear],
  );

  const daysInMonth = useMemo(() => {
    const yy = parseInt(y, 10);
    const mm = parseInt(m, 10);
    if (!yy || !mm) return 31;
    return new Date(yy, mm, 0).getDate();
  }, [y, m]);

  const days = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => pad(i + 1)),
    [daysInMonth],
  );

  const emit = (year: string, month: string, day: string) => {
    if (!year || !month || !day) {
      onChange('');
      return;
    }
    // Clamp day if month change made it invalid
    const dim = new Date(parseInt(year, 10), parseInt(month, 10), 0).getDate();
    const dayNum = Math.min(parseInt(day, 10), dim);
    onChange(`${year}-${month}-${pad(dayNum)}`);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
      <Select value={d} onValueChange={(v) => emit(y, m, v)}>
        <SelectTrigger aria-label="Day">
          <SelectValue placeholder="Day" />
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {days.map((dd) => (
            <SelectItem key={dd} value={dd}>{dd}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={m} onValueChange={(v) => emit(y, v, d)}>
        <SelectTrigger aria-label="Month">
          <SelectValue placeholder="Month" />
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {MONTHS.map((label, i) => (
            <SelectItem key={label} value={pad(i + 1)}>{label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={y} onValueChange={(v) => emit(v, m, d)}>
        <SelectTrigger aria-label="Year">
          <SelectValue placeholder="Year" />
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {years.map((yy) => (
            <SelectItem key={yy} value={yy}>{yy}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};
