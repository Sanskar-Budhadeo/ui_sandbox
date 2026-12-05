import React from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  STATUS_META,
  nextAllowedStatuses,
  transitionLabel,
  type AppointmentStatusCode,
} from '@/lib/appointmentStatus';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatusSelectProps {
  status: AppointmentStatusCode | string;
  onChange: (next: AppointmentStatusCode) => void;
  size?: 'sm' | 'md';
  disabled?: boolean;
}

/**
 * Pill-styled status badge that, when clicked, opens a dropdown of the
 * allowed forward / reverse transitions for the current status.
 */
export const StatusSelect: React.FC<StatusSelectProps> = ({
  status,
  onChange,
  size = 'md',
  disabled = false,
}) => {
  const code = (status || 'scheduled') as AppointmentStatusCode;
  const meta = STATUS_META[code] ?? STATUS_META.scheduled;
  const Icon = meta.icon;
  const options = nextAllowedStatuses(code);
  const isInteractive = !disabled && options.length > 0;

  const pillClasses = cn(
    'inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap transition-colors',
    meta.pill,
    size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-sm',
    isInteractive && 'hover:opacity-90 cursor-pointer',
    !isInteractive && 'opacity-90'
  );

  if (!isInteractive) {
    return (
      <span className={pillClasses}>
        <Icon className="h-3 w-3" />
        {meta.label}
      </span>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={pillClasses} aria-label={`Change status from ${meta.label}`}>
          <Icon className="h-3 w-3" />
          <span>{meta.label}</span>
          <ChevronDown className="h-3 w-3 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Move to
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.map((target) => {
          const tMeta = STATUS_META[target];
          const TIcon = tMeta.icon;
          return (
            <DropdownMenuItem
              key={target}
              onClick={() => onChange(target)}
              className="text-sm"
            >
              <TIcon className="h-3.5 w-3.5 mr-2" />
              {transitionLabel(target)}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default StatusSelect;
