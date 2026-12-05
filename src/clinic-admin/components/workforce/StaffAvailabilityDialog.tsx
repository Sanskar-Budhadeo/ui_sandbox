import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface AvailabilityRow {
  staff_id: string;
  day_of_week: number;
  is_available: boolean;
  start_time: string | null;
  end_time: string | null;
}

interface Props {
  clinicId: string;
  branchId: string;
  staffId: string;
  staffName: string;
  rows: AvailabilityRow[];
  onClose: () => void;
  onSaved: () => void;
}

/** Weekly availability a staff member declares; the roster is checked against it. */
export default function StaffAvailabilityDialog({ clinicId, branchId, staffId, staffName, rows, onClose, onSaved }: Props) {
  const [days, setDays] = useState(() =>
    DAYS.map((_, i) => {
      const r = rows.find(x => x.day_of_week === i);
      return {
        available: r ? r.is_available : true,
        start: r?.start_time?.slice(0, 5) || '09:00',
        end: r?.end_time?.slice(0, 5) || '18:00',
      };
    }),
  );
  const [saving, setSaving] = useState(false);

  const save = async () => {
    for (const d of days) if (d.available && d.end <= d.start) return toast.error('End time must be after start time');
    setSaving(true);
    try {
      const payload = days.map((d, i) => ({
        clinic_id: clinicId,
        branch_id: branchId,
        staff_id: staffId,
        day_of_week: i,
        is_available: d.available,
        start_time: d.available ? d.start : null,
        end_time: d.available ? d.end : null,
        updated_at: new Date().toISOString(),
      }));
      const { error } = await (supabase as any).from('staff_availability').upsert(payload, { onConflict: 'staff_id,day_of_week' });
      if (error) throw error;
      toast.success('Availability saved');
      onSaved();
    } catch (e: any) {
      toast.error(e.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{staffName} — availability</DialogTitle>
          <DialogDescription>When this person can work. Shifts outside these hours are flagged in the roster.</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {days.map((d, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-10 text-sm font-medium">{DAYS[i]}</span>
              <Switch checked={d.available} onCheckedChange={v => setDays(p => p.map((x, j) => (j === i ? { ...x, available: v } : x)))} />
              {d.available ? (
                <>
                  <Input type="time" className="h-9" value={d.start} onChange={e => setDays(p => p.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} />
                  <span className="text-muted-foreground">–</span>
                  <Input type="time" className="h-9" value={d.end} onChange={e => setDays(p => p.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} />
                </>
              ) : (
                <span className="text-sm text-muted-foreground">Not available</span>
              )}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Returns a warning when a shift falls outside declared availability (no declaration = no warning). */
export function availabilityConflict(a: AvailabilityRow | undefined, start?: string | null, end?: string | null): string | null {
  if (!a || !start || !end) return null;
  if (!a.is_available) return 'Not available this day';
  const s = start.slice(0, 5), e = end.slice(0, 5);
  if (a.start_time && s < a.start_time.slice(0, 5)) return `Available from ${a.start_time.slice(0, 5)}`;
  if (a.end_time && e > a.end_time.slice(0, 5)) return `Available until ${a.end_time.slice(0, 5)}`;
  return null;
}
