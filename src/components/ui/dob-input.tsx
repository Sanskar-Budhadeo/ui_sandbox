import React, { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon } from 'lucide-react';
import { format, parse, isValid } from 'date-fns';
import { cn } from '@/lib/utils';

interface DobInputProps {
  /** ISO date yyyy-MM-dd */
  value: string;
  onChange: (isoDate: string) => void;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}

// Auto-format keystrokes into DD/MM/YYYY
function formatTyping(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  const d = digits.slice(0, 2);
  const m = digits.slice(2, 4);
  const y = digits.slice(4, 8);
  if (digits.length <= 2) return d;
  if (digits.length <= 4) return `${d}/${m}`;
  return `${d}/${m}/${y}`;
}

function isoToDisplay(iso: string): string {
  if (!iso) return '';
  const d = parse(iso, 'yyyy-MM-dd', new Date());
  return isValid(d) ? format(d, 'dd/MM/yyyy') : '';
}

function displayToIso(display: string): string | null {
  if (display.length !== 10) return null;
  const d = parse(display, 'dd/MM/yyyy', new Date());
  if (!isValid(d)) return null;
  if (d > new Date()) return null;
  if (d.getFullYear() < 1900) return null;
  return format(d, 'yyyy-MM-dd');
}

export const DobInput: React.FC<DobInputProps> = ({ value, onChange, className, placeholder = 'DD/MM/YYYY', disabled }) => {
  const [text, setText] = useState<string>(isoToDisplay(value));
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setText(isoToDisplay(value));
  }, [value]);

  const handleTextChange = (v: string) => {
    const formatted = formatTyping(v);
    setText(formatted);
    const iso = displayToIso(formatted);
    if (iso) onChange(iso);
    else if (!formatted) onChange('');
  };

  const selectedDate = value ? parse(value, 'yyyy-MM-dd', new Date()) : undefined;

  return (
    <div className={cn('relative flex items-center gap-1', className)}>
      <Input
        inputMode="numeric"
        placeholder={placeholder}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        disabled={disabled}
        className="h-8 text-sm pr-9"
      />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            className="absolute right-0 top-0 h-8 w-8 text-muted-foreground"
          >
            <CalendarIcon className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="single"
            selected={selectedDate && isValid(selectedDate) ? selectedDate : undefined}
            onSelect={(d) => {
              if (d) {
                onChange(format(d, 'yyyy-MM-dd'));
                setOpen(false);
              }
            }}
            captionLayout="dropdown-buttons"
            fromYear={1900}
            toYear={new Date().getFullYear()}
            defaultMonth={selectedDate && isValid(selectedDate) ? selectedDate : new Date(2000, 0, 1)}
            disabled={(d) => d > new Date() || d < new Date('1900-01-01')}
            initialFocus
            className={cn('p-3 pointer-events-auto')}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
};
