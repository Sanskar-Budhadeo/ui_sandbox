import { useNavigate } from 'react-router-dom';
import { CalendarDays, HeartHandshake, Pill, Receipt } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const DESKS = [
  { key: 'front', label: 'Reception / Front desk', hint: 'Calendar, Quick Book, check-in', to: '/staff/calendar', icon: CalendarDays },
  { key: 'counsellor', label: 'Counsellor desk', hint: 'Packages, quotes, follow-ups', to: '/staff/counsellor', icon: HeartHandshake },
  { key: 'pharmacy', label: 'Pharmacy desk', hint: 'Dispense prescriptions', to: '/staff/pharmacy', icon: Pill },
  { key: 'billing', label: 'Billing desk', hint: 'Invoices and collections', to: '/staff/billing', icon: Receipt },
];
export const LAST_DESK_KEY = 'medikno:last-staff-desk';

export function StaffDeskPickerDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const navigate = useNavigate();
  const last = typeof window !== 'undefined' ? localStorage.getItem(LAST_DESK_KEY) : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Which desk are you working at?</DialogTitle>
          <DialogDescription>Open the Staff Portal at the right screen.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          {DESKS.map((d) => (
            <button key={d.key} type="button"
              onClick={() => { localStorage.setItem(LAST_DESK_KEY, d.key); onOpenChange(false); navigate(d.to); }}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left hover:bg-accent ${last === d.key ? 'border-primary' : 'border-border'}`}>
              <d.icon className="h-5 w-5 text-primary" />
              <span>
                <span className="block text-sm font-medium text-foreground">{d.label}{last === d.key ? ' · last used' : ''}</span>
                <span className="block text-xs text-muted-foreground">{d.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
