import React from 'react';
import { subDays, startOfDay, endOfDay } from 'date-fns';
import { DateRange } from 'react-day-picker';
import { Button } from '@/components/ui/button';
import { DateRangePicker } from '@/components/history/DateRangePicker';
import { cn } from '@/lib/utils';

interface Preset {
  label: string;
  key: string;
  getRange: () => DateRange;
}

const presets: Preset[] = [
  {
    label: 'Today',
    key: 'today',
    getRange: () => ({ from: startOfDay(new Date()), to: endOfDay(new Date()) }),
  },
  {
    label: '7D',
    key: '7d',
    getRange: () => ({ from: startOfDay(subDays(new Date(), 6)), to: endOfDay(new Date()) }),
  },
  {
    label: '30D',
    key: '30d',
    getRange: () => ({ from: startOfDay(subDays(new Date(), 29)), to: endOfDay(new Date()) }),
  },
  {
    label: '90D',
    key: '90d',
    getRange: () => ({ from: startOfDay(subDays(new Date(), 89)), to: endOfDay(new Date()) }),
  },
];

interface DashboardDateFilterProps {
  dateRange: DateRange | undefined;
  onDateRangeChange: (range: DateRange | undefined) => void;
  activePreset: string;
  onPresetChange: (key: string) => void;
}

export const DashboardDateFilter: React.FC<DashboardDateFilterProps> = ({
  dateRange,
  onDateRangeChange,
  activePreset,
  onPresetChange,
}) => {
  const handlePresetClick = (preset: Preset) => {
    onPresetChange(preset.key);
    onDateRangeChange(preset.getRange());
  };

  const handleCustomRange = (range: DateRange | undefined) => {
    onPresetChange('custom');
    onDateRangeChange(range);
  };

  return (
    <div className="inline-flex items-center gap-2 bg-card/80 backdrop-blur-sm border border-border/50 rounded-full px-3 py-1.5 shadow-sm">
      <span className="text-xs font-medium text-muted-foreground">Period:</span>
      <div className="flex items-center gap-0.5">
        {presets.map((preset) => (
          <Button
            key={preset.key}
            variant="ghost"
            size="sm"
            onClick={() => handlePresetClick(preset)}
            className={cn(
              'h-6 px-2.5 text-xs rounded-full transition-all',
              activePreset === preset.key
                ? 'bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent'
            )}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="w-px h-4 bg-border" />
      <DateRangePicker
        date={dateRange}
        setDate={handleCustomRange}
        className="w-auto"
      />
    </div>
  );
};

export { presets };
