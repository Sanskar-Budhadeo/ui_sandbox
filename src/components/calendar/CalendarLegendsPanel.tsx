import React from 'react';
import { useAppointmentStatuses } from '@/hooks/useAppointmentStatuses';
import { Button } from '@/components/ui/button';
import { X, Star, StickyNote, IndianRupee, Users, Crown, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CalendarLegendsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const ICON_LEGENDS = [
  { icon: Star, label: 'VIP (Gold/Platinum/Diamond)', color: 'text-amber-500', fill: true },
  { icon: Crown, label: 'Active Membership', color: 'text-purple-500', fill: false },
  { icon: Users, label: 'Package Session', color: 'text-purple-600', fill: false },
  { icon: StickyNote, label: 'Has Notes', color: 'text-blue-600', fill: false },
  { icon: IndianRupee, label: 'Paid', color: 'text-green-600', fill: false },
  { icon: AlertCircle, label: 'Payment Pending', color: 'text-pink-500', fill: false },
];

export const CalendarLegendsPanel: React.FC<CalendarLegendsPanelProps> = ({
  isOpen,
  onClose
}) => {
  const { statuses } = useAppointmentStatuses();
  if (!isOpen) return null;

  return (
    <div className="absolute right-4 bottom-16 z-popup bg-popover text-popover-foreground border rounded-lg shadow-lg w-64 max-h-[min(70vh,26rem)] flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0 border-b border-border/60">
        <h3 className="text-sm font-medium">Legends</h3>
        <Button aria-label="Close" variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4">
      {/* Status Colors */}
      <div className="mb-4">
        <div className="text-xs text-muted-foreground mb-2 font-medium">Appointment Status</div>
        <div className="grid grid-cols-2 gap-2">
          {statuses.map((status) => (
            <div key={status.status_code} className="flex items-center gap-2">
              <div className={cn(
                'w-6 h-4 rounded border-l-4 shadow-sm',
                status.color_bg, status.color_border
              )} />
              <span className="text-xs text-foreground">{status.status_name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Icon Meanings */}
      <div>
        <div className="text-xs text-muted-foreground mb-2 font-medium">Icons</div>
        <div className="space-y-2">
          {ICON_LEGENDS.map((item) => (
            <div key={item.label} className="flex items-center gap-2">
              <item.icon className={cn('w-4 h-4', item.color, item.fill && 'fill-current')} />
              <span className="text-xs text-foreground">{item.label}</span>
            </div>
          ))}
        </div>
      </div>
      </div>
    </div>
  );
};
