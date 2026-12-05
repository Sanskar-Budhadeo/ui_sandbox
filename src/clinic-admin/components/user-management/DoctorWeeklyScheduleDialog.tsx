import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type DayRow = { id?: string; day_of_week: number; on: boolean; start: string; end: string };

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** doctor_profiles.id */
  doctorId: string;
  clinicId: string | null;
  doctorName?: string;
}

/** KAN-39: set a doctor's working days and times per branch. */
export function DoctorWeeklyScheduleDialog({ open, onOpenChange, doctorId, clinicId, doctorName }: Props) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([]);
  const [branchId, setBranchId] = useState('');
  const [rows, setRows] = useState<DayRow[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !clinicId) return;
    supabase.from('clinic_branches').select('id, branch_name').eq('clinic_id', clinicId).eq('is_active', true).order('created_at')
      .then(({ data }) => {
        const list = (data || []).map((b: any) => ({ id: b.id, name: b.branch_name }));
        setBranches(list);
        setBranchId(prev => prev || list[0]?.id || '');
      });
  }, [open, clinicId]);

  const getResolvedDoctorId = async (): Promise<string> => {
    if (!doctorId) return '';
    const { data: direct } = await supabase.from('doctor_profiles').select('id').eq('id', doctorId).maybeSingle();
    if (direct?.id) return direct.id;
    const { data: byUser } = await supabase.from('doctor_profiles').select('id').eq('user_id', doctorId).maybeSingle();
    return byUser?.id || doctorId;
  };

  useEffect(() => {
    if (!open || !branchId || !doctorId) return;
    let cancelled = false;
    (async () => {
      const resolvedId = await getResolvedDoctorId();
      const { data } = await supabase
        .from('doctor_branch_schedules')
        .select('id, day_of_week, start_time, end_time, is_active')
        .eq('doctor_id', resolvedId)
        .eq('branch_id', branchId);
      if (cancelled) return;
      const byDay = new Map((data || []).map((r: any) => [r.day_of_week, r]));
      setRows(DAYS.map((_, d) => {
        const r: any = byDay.get(d);
        return {
          id: r?.id, day_of_week: d, on: r ? r.is_active !== false : false,
          start: (r?.start_time || '09:00').slice(0, 5), end: (r?.end_time || '18:00').slice(0, 5),
        };
      }));
    })();
    return () => { cancelled = true; };
  }, [open, branchId, doctorId]);

  const update = (d: number, patch: Partial<DayRow>) =>
    setRows(rs => rs.map(r => (r.day_of_week === d ? { ...r, ...patch } : r)));

  const save = async () => {
    if (!clinicId || !branchId || !doctorId) return;
    const bad = rows.find(r => r.on && r.start >= r.end);
    if (bad) {
      toast({ title: 'Check the times', description: `${DAYS[bad.day_of_week]}: end time must be after start time.`, variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const resolvedId = await getResolvedDoctorId();
      for (const r of rows) {
        const values = { start_time: r.start, end_time: r.end, is_active: r.on };
        if (r.id) {
          const { error } = await supabase.from('doctor_branch_schedules').update(values).eq('id', r.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('doctor_branch_schedules').upsert({
            ...values,
            clinic_id: clinicId,
            branch_id: branchId,
            doctor_id: resolvedId,
            day_of_week: r.day_of_week,
          }, { onConflict: 'doctor_id,branch_id,day_of_week' });
          if (error) throw error;
        }
      }
      qc.invalidateQueries({ queryKey: ['doctor-schedules'] });
      qc.invalidateQueries({ queryKey: ['doctor-branch-schedules'] });
      qc.invalidateQueries({ queryKey: ['calendar-providers'] });
      qc.invalidateQueries();
      toast({ title: 'Weekly schedule saved' });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: 'Could not save schedule', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Weekly schedule{doctorName ? ` — ${doctorName}` : ''}</DialogTitle>
        </DialogHeader>
        {branches.length > 1 && (
          <Select value={branchId} onValueChange={setBranchId}>
            <SelectTrigger className="h-10"><SelectValue placeholder="Branch" /></SelectTrigger>
            <SelectContent>
              {branches.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <div className="space-y-2">
          {rows.map(r => (
            <div key={r.day_of_week} className="flex items-center gap-3">
              <Switch checked={r.on} onCheckedChange={v => update(r.day_of_week, { on: v })} />
              <span className="w-24 text-sm">{DAYS[r.day_of_week]}</span>
              <Input type="time" className="h-10" value={r.start} disabled={!r.on} onChange={e => update(r.day_of_week, { start: e.target.value })} />
              <Input type="time" className="h-10" value={r.end} disabled={!r.on} onChange={e => update(r.day_of_week, { end: e.target.value })} />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={saving || !branchId}>{saving ? 'Saving…' : 'Save schedule'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
