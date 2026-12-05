import { useState, useMemo } from 'react';
import StaffAvailabilityDialog, { availabilityConflict, type AvailabilityRow } from './StaffAvailabilityDialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Copy } from 'lucide-react';
import { ScheduleTemplate } from './ScheduleTemplatesTab';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface Props {
  clinicId: string | null;
  branchId: string;
}

interface StaffRow {
  id: string;
  full_name: string;
  staff_role: string;
}

export default function StaffRosterTab({ clinicId, branchId }: Props) {
  const qc = useQueryClient();
  const [editCell, setEditCell] = useState<{ staff: StaffRow; day: number; existing?: any } | null>(null);

  const { data: staff = [] } = useQuery({
    queryKey: ['roster-branch-staff', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('branch_staff')
        .select('id, full_name, staff_role, is_active')
        .eq('branch_id', branchId)
        .eq('is_active', true)
        .order('full_name');
      if (error) throw error;
      return (data || []) as StaffRow[];
    },
  });

  const { data: rosters = [] } = useQuery({
    queryKey: ['staff-rosters', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('staff_rosters')
        .select('id, staff_id, day_of_week, start_time, end_time, is_active, shift_label')
        .eq('branch_id', branchId)
        .eq('staff_type', 'staff')
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['schedule-templates-applicable', clinicId, 'staff'],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('schedule_templates')
        .select('*')
        .eq('clinic_id', clinicId!)
        .in('target_type', ['staff', 'both'])
        .order('name');
      if (error) throw error;
      return (data || []) as ScheduleTemplate[];
    },
  });

  const [availFor, setAvailFor] = useState<StaffRow | null>(null);
  const { data: availability = [] } = useQuery({
    queryKey: ['staff-availability', branchId],
    enabled: !!branchId && staff.length > 0,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('staff_availability')
        .select('staff_id, day_of_week, is_available, start_time, end_time')
        .in('staff_id', staff.map(s => s.id));
      if (error) throw error;
      return (data || []) as AvailabilityRow[];
    },
  });
  const availMap = useMemo(() => {
    const m = new Map<string, AvailabilityRow>();
    for (const a of availability) m.set(`${a.staff_id}-${a.day_of_week}`, a);
    return m;
  }, [availability]);

  const rosterMap = useMemo(() => {
    const m = new Map<string, any>();
    for (const r of rosters) m.set(`${r.staff_id}-${r.day_of_week}`, r);
    return m;
  }, [rosters]);

  const applyTemplate = async (staffId: string, tplId: string) => {
    const tpl = templates.find(t => t.id === tplId);
    if (!tpl || !clinicId) return;
    try {
      await (supabase as any)
        .from('staff_rosters')
        .delete()
        .eq('staff_id', staffId)
        .eq('branch_id', branchId)
        .eq('staff_type', 'staff');
      const rows = (tpl.days || []).filter(d => d.is_active).map(d => ({
        clinic_id: clinicId,
        staff_id: staffId,
        staff_type: 'staff',
        branch_id: branchId,
        day_of_week: d.day_of_week,
        start_time: d.start_time.slice(0, 5),
        end_time: d.end_time.slice(0, 5),
        is_active: true,
      }));
      if (rows.length > 0) {
        const { error } = await (supabase as any).from('staff_rosters').insert(rows);
        if (error) throw error;
      }
      toast.success('Template applied');
      qc.invalidateQueries({ queryKey: ['staff-rosters', branchId] });
    } catch (e: any) {
      toast.error(e.message || 'Failed');
    }
  };

  const copyMondayToWeekdays = async (staffId: string) => {
    const monday = rosterMap.get(`${staffId}-1`);
    if (!monday) return toast.error('No Monday shift set');
    try {
      await (supabase as any)
        .from('staff_rosters')
        .delete()
        .eq('staff_id', staffId)
        .eq('branch_id', branchId)
        .eq('staff_type', 'staff')
        .in('day_of_week', [2, 3, 4, 5]);
      const rows = [2, 3, 4, 5].map(dow => ({
        clinic_id: clinicId,
        staff_id: staffId,
        staff_type: 'staff',
        branch_id: branchId,
        day_of_week: dow,
        start_time: monday.start_time?.slice(0, 5),
        end_time: monday.end_time?.slice(0, 5),
        shift_label: monday.shift_label,
        is_active: true,
      }));
      const { error } = await (supabase as any).from('staff_rosters').insert(rows);
      if (error) throw error;
      toast.success('Copied Monday → Tue–Fri');
      qc.invalidateQueries({ queryKey: ['staff-rosters', branchId] });
    } catch (e: any) {
      toast.error(e.message || 'Failed');
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Click any cell to set a staff member's shift for that day. Use "Apply template" for a full week in one go.
      </p>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[180px]">Staff</TableHead>
                {DAYS.map(d => <TableHead key={d} className="text-center">{d}</TableHead>)}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.length === 0 ? (
                <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No staff at this branch.</TableCell></TableRow>
              ) : staff.map(s => (
                <TableRow key={s.id}>
                  <TableCell>
                    <div className="font-medium text-sm">{s.full_name}</div>
                    <Badge variant="outline" className="text-[10px] mt-0.5">{s.staff_role}</Badge>
                  </TableCell>
                  {DAYS.map((_, i) => {
                    const r = rosterMap.get(`${s.id}-${i}`);
                    return (
                      <TableCell
                        key={i}
                        className="text-center cursor-pointer hover:bg-muted/50"
                        onClick={() => setEditCell({ staff: s, day: i, existing: r })}
                      >
                        {(() => {
                          const a = availMap.get(`${s.id}-${i}`);
                          const warn = r ? availabilityConflict(a, r.start_time, r.end_time) : null;
                          return r ? (
                            <div>
                              <div className={`text-xs font-medium ${warn ? 'text-destructive' : 'text-primary'}`}>
                                {r.start_time?.slice(0, 5)}–{r.end_time?.slice(0, 5)}
                              </div>
                              {r.shift_label && <div className="text-[10px] text-muted-foreground">{r.shift_label}</div>}
                              {warn && <div className="text-[10px] text-destructive">⚠ {warn}</div>}
                            </div>
                          ) : (
                            <div>
                              <span className="text-xs text-muted-foreground">Off</span>
                              {a && (
                                <div className="text-[10px] text-muted-foreground">
                                  {a.is_available ? `Avail ${a.start_time?.slice(0, 5)}–${a.end_time?.slice(0, 5)}` : 'Unavailable'}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </TableCell>
                    );
                  })}
                  <TableCell className="text-right space-x-1">
                    <Select onValueChange={(v) => applyTemplate(s.id, v)}>
                      <SelectTrigger className="h-7 w-[140px] inline-flex text-xs">
                        <SelectValue placeholder="Apply template…" />
                      </SelectTrigger>
                      <SelectContent>
                        {templates.length === 0 ? (
                          <div className="px-2 py-1 text-xs text-muted-foreground">No templates</div>
                        ) : templates.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Button size="sm" variant="ghost" className="h-7 text-xs" title="Copy Mon → Tue-Fri"
                      onClick={() => copyMondayToWeekdays(s.id)}>
                      <Copy className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setAvailFor(s)}>
                      Availability
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {editCell && (
        <CellEditor
          clinicId={clinicId}
          branchId={branchId}
          staffId={editCell.staff.id}
          staffName={editCell.staff.full_name}
          day={editCell.day}
          existing={editCell.existing}
          onClose={() => setEditCell(null)}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ['staff-rosters', branchId] });
            setEditCell(null);
          }}
        />
      )}

      {availFor && clinicId && (
        <StaffAvailabilityDialog
          clinicId={clinicId}
          branchId={branchId}
          staffId={availFor.id}
          staffName={availFor.full_name}
          rows={availability.filter((a: AvailabilityRow) => a.staff_id === availFor.id)}
          onClose={() => setAvailFor(null)}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ['staff-availability', branchId] });
            setAvailFor(null);
          }}
        />
      )}
    </div>
  );
}

function CellEditor({ clinicId, branchId, staffId, staffName, day, existing, onClose, onSaved }: any) {
  const [active, setActive] = useState<boolean>(!!existing);
  const [start, setStart] = useState<string>(existing?.start_time?.slice(0, 5) || '09:00');
  const [end, setEnd] = useState<string>(existing?.end_time?.slice(0, 5) || '18:00');
  const [shiftLabel, setShiftLabel] = useState<string>(existing?.shift_label || '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      // Delete existing row for this slot
      if (existing?.id) {
        await (supabase as any).from('staff_rosters').delete().eq('id', existing.id);
      }
      if (active) {
        if (end <= start) throw new Error('End time must be after start time');
        const { error } = await (supabase as any).from('staff_rosters').insert({
          clinic_id: clinicId,
          staff_id: staffId,
          staff_type: 'staff',
          branch_id: branchId,
          day_of_week: day,
          start_time: start,
          end_time: end,
          shift_label: shiftLabel || null,
          is_active: true,
        });
        if (error) throw error;
      }
      toast.success(active ? 'Shift saved' : 'Marked as off');
      onSaved();
    } catch (e: any) {
      toast.error(e.message || 'Failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{staffName} — {DAYS[day]}</DialogTitle>
          <DialogDescription>Set the shift timing for this day at this branch.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Switch checked={active} onCheckedChange={setActive} />
            <Label className="text-sm">Working this day</Label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Start</Label>
              <Input type="time" value={start} onChange={e => setStart(e.target.value)} disabled={!active} />
            </div>
            <div>
              <Label className="text-xs">End</Label>
              <Input type="time" value={end} onChange={e => setEnd(e.target.value)} disabled={!active} />
            </div>
          </div>
          <div>
            <Label className="text-xs">Shift label (optional)</Label>
            <Input value={shiftLabel} onChange={e => setShiftLabel(e.target.value)} disabled={!active} placeholder="Morning / Evening" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
