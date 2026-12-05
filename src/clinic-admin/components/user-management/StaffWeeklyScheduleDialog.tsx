/**
 * KAN-75: weekly working hours for non-doctor staff (nurse, therapist, front desk…),
 * saved to staff_rosters (staff_type 'staff', staff_id = branch_staff.id).
 */
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
type Day = { on: boolean; start: string; end: string };

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  staffId: string;
  branchId: string | null;
  clinicId: string;
  staffName?: string;
}

export function StaffWeeklyScheduleDialog({ open, onOpenChange, staffId, branchId, clinicId, staffName }: Props) {
  const qc = useQueryClient();
  const [days, setDays] = useState<Day[]>(DAYS.map((_, i) => ({ on: i >= 1 && i <= 6, start: '09:00', end: '18:00' })));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !staffId || !branchId) return;
    setLoading(true);
    (supabase as any).from('staff_rosters')
      .select('day_of_week, start_time, end_time, is_active')
      .eq('staff_id', staffId).eq('branch_id', branchId).eq('staff_type', 'staff')
      .then(({ data }: any) => {
        if (data?.length) {
          const next = DAYS.map(() => ({ on: false, start: '09:00', end: '18:00' }));
          for (const r of data) {
            next[r.day_of_week] = { on: r.is_active !== false, start: String(r.start_time).slice(0, 5), end: String(r.end_time).slice(0, 5) };
          }
          setDays(next);
        }
        setLoading(false);
      });
  }, [open, staffId, branchId]);

  const set = (i: number, patch: Partial<Day>) => setDays((d) => d.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const save = async () => {
    if (!branchId) return toast.error('Assign this staff member to a branch first');
    if (days.some((d) => d.on && d.end <= d.start)) return toast.error('End time must be after start time');
    setSaving(true);
    try {
      const rows = days.map((d, i) => ({
        clinic_id: clinicId, staff_id: staffId, staff_type: 'staff', branch_id: branchId,
        day_of_week: i, start_time: d.start, end_time: d.end, is_active: d.on,
      }));
      const del = await (supabase as any).from('staff_rosters').delete()
        .eq('staff_id', staffId).eq('branch_id', branchId).eq('staff_type', 'staff');
      if (del.error) throw del.error;
      const { error } = await (supabase as any).from('staff_rosters').insert(rows);
      if (error) throw error;
      toast.success('Weekly schedule saved');
      qc.invalidateQueries({ queryKey: ['staff-rosters', branchId] });
      qc.invalidateQueries({ queryKey: ['staff-rosters'] });
      qc.invalidateQueries({ queryKey: ['calendar-branch-staff'] });
      qc.invalidateQueries();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.message || 'Could not save the schedule');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Weekly Schedule{staffName ? ` — ${staffName}` : ''}</DialogTitle></DialogHeader>
        {!branchId ? (
          <p className="text-sm text-muted-foreground">This staff member isn't assigned to a branch yet.</p>
        ) : loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : (
          <div className="space-y-2">
            {DAYS.map((name, i) => (
              <div key={name} className="flex items-center gap-3">
                <Switch checked={days[i].on} onCheckedChange={(v) => set(i, { on: v })} />
                <span className="w-24 text-sm">{name}</span>
                {days[i].on ? (
                  <>
                    <Input type="time" className="h-9 w-28" value={days[i].start} onChange={(e) => set(i, { start: e.target.value })} />
                    <span className="text-xs text-muted-foreground">to</span>
                    <Input type="time" className="h-9 w-28" value={days[i].end} onChange={(e) => set(i, { end: e.target.value })} />
                  </>
                ) : <span className="text-xs text-muted-foreground">Off</span>}
              </div>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving || loading || !branchId}>
            {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
