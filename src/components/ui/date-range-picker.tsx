import * as React from 'react';
import { format, startOfMonth, endOfMonth, subMonths, startOfWeek, endOfWeek, addDays } from 'date-fns';
import { CalendarIcon, X } from 'lucide-react';
import { DateRange } from 'react-day-picker';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useIsMobile } from '@/hooks/use-mobile';

export interface DateRangePickerProps {
  value?: DateRange;
  onChange: (range: DateRange | undefined) => void;
  className?: string;
  align?: 'start' | 'center' | 'end';
  placeholder?: string;
  clearable?: boolean;
}

type Preset = { label: string; getRange: () => DateRange };

const PRESETS: Preset[] = [
  { label: 'Today', getRange: () => { const d = new Date(); return { from: d, to: d }; } },
  { label: 'Yesterday', getRange: () => { const d = addDays(new Date(), -1); return { from: d, to: d }; } },
  { label: 'Tomorrow', getRange: () => { const d = addDays(new Date(), 1); return { from: d, to: d }; } },
  { label: 'Next 7 days', getRange: () => ({ from: new Date(), to: addDays(new Date(), 6) }) },
  { label: 'Last 7 days', getRange: () => ({ from: addDays(new Date(), -6), to: new Date() }) },
  { label: 'This week', getRange: () => ({ from: startOfWeek(new Date(), { weekStartsOn: 1 }), to: endOfWeek(new Date(), { weekStartsOn: 1 }) }) },
  { label: 'This month', getRange: () => ({ from: startOfMonth(new Date()), to: endOfMonth(new Date()) }) },
  { label: 'Last month', getRange: () => { const d = subMonths(new Date(), 1); return { from: startOfMonth(d), to: endOfMonth(d) }; } },
  { label: 'Last 30 days', getRange: () => ({ from: addDays(new Date(), -29), to: new Date() }) },
  { label: 'Last 90 days', getRange: () => ({ from: addDays(new Date(), -89), to: new Date() }) },
];

export function DateRangePicker({
  value,
  onChange,
  className,
  align = 'start',
  placeholder = 'Pick a date range',
  clearable = true,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);
  const isMobile = useIsMobile();

  // Keep the popover open while the user is mid-range (only `from` picked) and
  // close it once a complete range exists, so a range can always be completed
  // on touch devices.
  const handleSelect = (range: DateRange | undefined) => {
    onChange(range);
    if (range?.from && range?.to) setOpen(false);
  };

  const label = value?.from
    ? value.to && format(value.from, 'yyyy-MM-dd') !== format(value.to, 'yyyy-MM-dd')
      ? `${format(value.from, 'LLL d, yyyy')} – ${format(value.to, 'LLL d, yyyy')}`
      : format(value.from, 'LLL d, yyyy')
    : placeholder;

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Popover modal={false} open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            type="button"
            className={cn(
              'justify-start text-left font-normal w-full sm:w-auto sm:min-w-[260px]',
              !value?.from && 'text-muted-foreground'
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            <span className="truncate">{label}</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[min(92vw,44rem)] max-w-[92vw] p-0 flex flex-col sm:flex-row sm:w-auto max-h-[80vh] overflow-auto z-popup pointer-events-auto"
          align={align}
          collisionPadding={12}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="grid grid-cols-2 gap-1 border-b p-2 sm:flex sm:flex-col sm:border-b-0 sm:border-r sm:min-w-[140px]">
            {PRESETS.map((p) => (
              <Button
                key={p.label}
                size="sm"
                variant="ghost"
                className="justify-start text-xs h-8"
                onClick={() => { onChange(p.getRange()); setOpen(false); }}
              >
                {p.label}
              </Button>
            ))}
          </div>
          <Calendar
            mode="range"
            numberOfMonths={isMobile ? 1 : 2}
            selected={value}
            onSelect={handleSelect}
            defaultMonth={value?.from ?? new Date()}
            initialFocus
            className={cn('p-3 pointer-events-auto')}
          />
        </PopoverContent>
      </Popover>
      {clearable && value?.from && (
        <Button
          size="icon"
          variant="ghost"
          className="h-9 w-9"
          onClick={() => onChange(undefined)}
          title="Clear date range"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
