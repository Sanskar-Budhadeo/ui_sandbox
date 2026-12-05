import React from 'react';
import { cn } from '@/lib/utils';
import {
  LayoutGrid, Rows3, List, CalendarDays, CalendarRange,
} from 'lucide-react';
import { LayoutMode } from './types';

interface Props {
  value: LayoutMode;
  onChange: (m: LayoutMode) => void;
}

const OPTIONS: { mode: LayoutMode; label: string; Icon: any }[] = [
  { mode: 'vertical_day',    label: 'Vertical',  Icon: LayoutGrid },
  { mode: 'horizontal_day',  label: 'Horizontal', Icon: Rows3 },
  { mode: 'list',            label: 'List',      Icon: List },
  { mode: 'vertical_week',   label: 'Week V',    Icon: CalendarDays },
  { mode: 'horizontal_week', label: 'Week H',    Icon: CalendarRange },
];

export const LayoutModeToggle: React.FC<Props> = ({ value, onChange }) => (
  <div
    className="bg-muted/60 backdrop-blur-sm p-0.5 rounded-full flex text-xs font-medium"
    role="tablist"
    aria-label="Calendar layout"
  >
    {OPTIONS.map(({ mode, label, Icon }) => {
      const active = value === mode;
      return (
        <button
          key={mode}
          role="tab"
          aria-selected={active}
          onClick={() => onChange(mode)}
          title={label}
          className={cn(
            'px-2.5 py-1.5 rounded-full transition-all duration-200 flex items-center gap-1.5',
            active
              ? 'bg-background text-primary shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Icon className="w-3.5 h-3.5" />
          <span className="inline">{label}</span>
        </button>
      );
    })}
  </div>
);

