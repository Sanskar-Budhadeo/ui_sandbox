import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Clock, Plus, Trash2 } from 'lucide-react';
import { MasterBulkImportButton } from '@/components/bulk-upload';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type OperatingMode = 'continuous' | 'shifts';

interface DayRowValue {
  weekday: number;
  open_time: string;
  close_time: string;
  is_closed: boolean;
  operating_mode: OperatingMode;
  shift2_open_time: string | null;
  shift2_close_time: string | null;
}

interface DayRowProps {
  name: string;
  weekday: number;
  mode: OperatingMode;
  initial: { open_time?: string | null; close_time?: string | null; is_closed?: boolean; shift2_open_time?: string | null; shift2_close_time?: string | null };
  saving: boolean;
  onSave: (row: DayRowValue) => Promise<unknown>;
}

export function DayRow({ name, weekday, mode, initial, saving, onSave }: DayRowProps) {
  const isShifts = mode === 'shifts';
  const defOpen = initial.open_time?.slice(0, 5) || '09:00';
  const defClose = initial.close_time?.slice(0, 5) || (isShifts ? '13:30' : '18:00');
  const [openTime, setOpenTime] = useState(defOpen);
  const [closeTime, setCloseTime] = useState(defClose);
  const [eveOpen, setEveOpen] = useState(initial.shift2_open_time?.slice(0, 5) || '16:30');
  const [eveClose, setEveClose] = useState(initial.shift2_close_time?.slice(0, 5) || '21:00');
  const [eveOn, setEveOn] = useState(!!initial.shift2_open_time || !initial.open_time);
  const [isOpen, setIsOpen] = useState(!initial.is_closed);

  useEffect(() => {
    setOpenTime(initial.open_time?.slice(0, 5) || '09:00');
    setCloseTime(initial.close_time?.slice(0, 5) || (isShifts ? '13:30' : '18:00'));
    setEveOpen(initial.shift2_open_time?.slice(0, 5) || '16:30');
    setEveClose(initial.shift2_close_time?.slice(0, 5) || '21:00');
    setEveOn(!!initial.shift2_open_time || !initial.open_time);
    setIsOpen(!initial.is_closed);
  }, [initial.open_time, initial.close_time, initial.is_closed, initial.shift2_open_time, initial.shift2_close_time, isShifts]);

  const morningBad = openTime >= closeTime;
  const eveningBad = isShifts && eveOn && (eveOpen >= eveClose || eveOpen < closeTime);
  const invalid = isOpen && (morningBad || eveningBad);
  const dirty = openTime !== defOpen || closeTime !== defClose
    || (isShifts && (eveOn !== (!!initial.shift2_open_time || !initial.open_time)
      || (eveOn && (eveOpen !== (initial.shift2_open_time?.slice(0, 5) || '16:30')
        || eveClose !== (initial.shift2_close_time?.slice(0, 5) || '21:00')))));
  const value = (open: boolean): DayRowValue => ({
    weekday, open_time: openTime, close_time: closeTime, is_closed: !open,
    operating_mode: mode,
    shift2_open_time: isShifts && eveOn ? eveOpen : null,
    shift2_close_time: isShifts && eveOn ? eveClose : null,
  });
  const toggleOpen = async (open: boolean) => {
    if (open && (morningBad || eveningBad)) {
      toast.error('Correct the working hours before opening this day');
      return;
    }
    const previous = isOpen;
    setIsOpen(open);
    try { await onSave(value(open)); }
    catch { setIsOpen(previous); }
  };

  return (
    <TableRow>
      <TableCell className="font-medium">{name}</TableCell>
      <TableCell>
        <div className="flex items-center gap-1">
          <Input aria-label={`${name} opening time`} type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} disabled={!isOpen || saving} className="w-28" />
          <span className="text-muted-foreground text-xs">to</span>
          <Input aria-label={`${name} closing time`} type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} disabled={!isOpen || saving} className="w-28" />
        </div>
      </TableCell>
      {isShifts && (
        <TableCell>
          <div className="flex items-center gap-1">
            <Switch checked={eveOn} onCheckedChange={setEveOn} disabled={!isOpen || saving} aria-label={`${name} evening shift`} />
            <Input type="time" value={eveOpen} onChange={(e) => setEveOpen(e.target.value)} disabled={!isOpen || !eveOn || saving} className="w-28" />
            <span className="text-muted-foreground text-xs">to</span>
            <Input type="time" value={eveClose} onChange={(e) => setEveClose(e.target.value)} disabled={!isOpen || !eveOn || saving} className="w-28" />
          </div>
          {isOpen && eveOn && !eveningBad && (
            <p className="text-[11px] text-muted-foreground mt-1">Closed {closeTime}–{eveOpen} (break)</p>
          )}
          {isOpen && eveningBad && (
            <p className="text-[11px] text-destructive mt-1">Evening must start after morning ends</p>
          )}
        </TableCell>
      )}
      <TableCell><Switch checked={isOpen} disabled={saving} onCheckedChange={toggleOpen} aria-label={`${name} open`} /></TableCell>
      <TableCell>
        <Button
          size="sm"
          variant="outline"
          disabled={saving || invalid}
          onClick={() => { void onSave(value(isOpen)).catch(() => {}); }}
        >{saving ? 'Saving…' : 'Save'}</Button>
        {dirty && <span role="status" className="block text-xs text-destructive mt-1">Unsaved hours</span>}
      </TableCell>
    </TableRow>
  );
}

export default function BusinessHoursSettings() {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [branchId, setBranchId] = useState<string>('');

  const { data: branches = [] } = useQuery({
    queryKey: ['branches-list', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase.from('clinic_branches').select('id,branch_name').eq('clinic_id', clinicId);
      return data || [];
    },
  });

  useEffect(() => { if (!branchId && branches[0]) setBranchId(branches[0].id); }, [branches, branchId]);

  const { data: hours = [] } = useQuery({
    queryKey: ['business-hours', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data } = await supabase.from('branch_business_hours').select('*').eq('branch_id', branchId).order('weekday');
      return data || [];
    },
  });

  const { data: holidays = [] } = useQuery({
    queryKey: ['holidays', branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const { data } = await supabase.from('branch_holidays').select('*').eq('branch_id', branchId).order('holiday_date');
      return data || [];
    },
  });

  const savedMode: OperatingMode = hours.some((h: any) => h.operating_mode === 'shifts') ? 'shifts' : 'continuous';
  const [modeOverride, setModeOverride] = useState<OperatingMode | null>(null);
  useEffect(() => { setModeOverride(null); }, [branchId]);
  const mode: OperatingMode = modeOverride ?? savedMode;

  const changeMode = async (next: OperatingMode) => {
    setModeOverride(next);
    if (!branchId || hours.length === 0) return;
    const patch: any = { operating_mode: next };
    if (next === 'continuous') { patch.shift2_open_time = null; patch.shift2_close_time = null; }
    const { error } = await (supabase as any).from('branch_business_hours').update(patch).eq('branch_id', branchId);
    if (error) { toast.error(error.message); return; }
    toast.success(next === 'shifts' ? 'Switched to Morning & Evening shifts — set evening timings and Save each day' : 'Switched to Full day working');
    qc.invalidateQueries({ queryKey: ['business-hours', branchId] });
    qc.invalidateQueries({ queryKey: ['branch-business-hours', branchId] });
  };

  const upsertDay = useMutation({
    mutationFn: async (row: DayRowValue) => {
      const existing = hours.find((h: any) => h.weekday === row.weekday);
      if (existing) {
        const { error } = await (supabase as any).from('branch_business_hours').update(row).eq('id', existing.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from('branch_business_hours').insert({
          ...row, branch_id: branchId, clinic_id: clinicId,
        });
        if (error) throw error;
      }

      // Automatically sync doctor_branch_schedules so doctor shift hours match the clinic's operating window (Issue 99)
      try {
        if (!clinicId) return;
        const { data: activeDoctors } = await supabase
          .from('doctor_profiles')
          .select('id')
          .eq('clinic_id', clinicId);
        
        if (activeDoctors && activeDoctors.length > 0) {
          for (const doc of activeDoctors) {
            await (supabase as any)
              .from('doctor_branch_schedules')
              .upsert({
                clinic_id: clinicId,
                doctor_id: doc.id,
                branch_id: branchId,
                day_of_week: row.weekday,
                start_time: row.open_time,
                // Split shifts: doctor is rostered for the whole day span; the break is blocked by booking rules.
                end_time: row.shift2_close_time || row.close_time,
                is_active: !row.is_closed,
              }, { onConflict: 'doctor_id,branch_id,day_of_week' });
          }
        }
      } catch (syncErr) {
        console.warn('Doctor branch schedule sync non-fatal warning:', syncErr);
      }
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['business-hours', branchId] }),
        qc.invalidateQueries({ queryKey: ['branch-business-hours', branchId] }),
        qc.invalidateQueries({ queryKey: ['doctor-day-appointments'] }),
        qc.invalidateQueries({ queryKey: ['doctor-schedules'] }),
        qc.invalidateQueries({ queryKey: ['workforce-schedules', branchId] }),
      ]);
      toast.success('Working hours saved and doctor schedules updated');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const [holidayForm, setHolidayForm] = useState({ date: '', label: '' });
  const addHoliday = useMutation({
    mutationFn: async () => {
      if (!holidayForm.date || !holidayForm.label) throw new Error('Date and label required');
      const { error } = await supabase.from('branch_holidays').insert({
        branch_id: branchId, clinic_id: clinicId, holiday_date: holidayForm.date, label: holidayForm.label,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Holiday added');
      setHolidayForm({ date: '', label: '' });
      qc.invalidateQueries({ queryKey: ['holidays', branchId] });
      qc.invalidateQueries({ queryKey: ['branch-holidays', branchId] });
      qc.invalidateQueries({ queryKey: ['doctor-day-appointments'] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const delHoliday = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('branch_holidays').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['holidays', branchId] });
      qc.invalidateQueries({ queryKey: ['branch-holidays', branchId] });
      qc.invalidateQueries({ queryKey: ['doctor-day-appointments'] });
    },
  });

  const getDay = (w: number) => hours.find((h: any) => h.weekday === w) || { weekday: w, open_time: '09:00', close_time: '18:00', is_closed: false };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Clock className="h-7 w-7 text-primary" />
        <div>
          <h1 className="sr-only">Business Hours</h1>
          <p className="text-sm text-muted-foreground">Weekly hours and holiday calendar per branch</p>
        </div>
      </div>

      <div className="max-w-xs">
        <Label>Branch</Label>
        <Select value={branchId} onValueChange={setBranchId}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{branches.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>Weekly Schedule</CardTitle>
          <MasterBulkImportButton
            entity="branch_business_hours"
            clinicId={clinicId}
            branchId={branchId || null}
            onComplete={() => Promise.all([
              qc.invalidateQueries({ queryKey: ['business-hours', branchId] }),
              qc.invalidateQueries({ queryKey: ['branch-business-hours', branchId] }),
            ])}
            label="Import Hours"
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-border p-3">
            <Label className="text-sm">How does this branch work?</Label>
            <RadioGroup value={mode} onValueChange={(v) => changeMode(v as OperatingMode)} className="mt-2 flex flex-wrap gap-6">
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <RadioGroupItem value="continuous" /> Full day (no break)
              </label>
              <label className="flex items-center gap-2 cursor-pointer text-sm">
                <RadioGroupItem value="shifts" /> Morning &amp; Evening shifts
              </label>
            </RadioGroup>
            {mode === 'shifts' && (
              <p className="text-xs text-muted-foreground mt-2">No bookings are allowed in the gap between the morning and evening shift.</p>
            )}
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Day</TableHead><TableHead>{mode === 'shifts' ? 'Morning shift' : 'Working hours'}</TableHead>{mode === 'shifts' && <TableHead>Evening shift</TableHead>}<TableHead>Open</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {WEEKDAYS.map((name, i) => {
                const d: any = getDay(i);
                return (
                  <DayRow key={`${branchId}-${i}-${mode}`} name={name} weekday={i} mode={mode} initial={d} saving={upsertDay.isPending} onSave={(row) => upsertDay.mutateAsync(row)} />
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>Holidays</CardTitle>
          <MasterBulkImportButton
            entity="branch_holiday"
            clinicId={clinicId}
            branchId={branchId || null}
            onComplete={() => qc.invalidateQueries({ queryKey: ['holidays', branchId] })}
            label="Import Holidays"
          />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2 items-end">
            <div><Label>Date</Label><Input type="date" value={holidayForm.date} onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })} /></div>
            <div className="flex-1"><Label>Label</Label><Input value={holidayForm.label} onChange={(e) => setHolidayForm({ ...holidayForm, label: e.target.value })} placeholder="e.g. Republic Day" /></div>
            <Button onClick={() => addHoliday.mutate()}><Plus className="h-4 w-4 mr-1" />Add</Button>
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Label</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {holidays.length === 0 ? <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground">No holidays</TableCell></TableRow>
              : holidays.map((h: any) => (
                <TableRow key={h.id}>
                  <TableCell>{h.holiday_date}</TableCell>
                  <TableCell>{h.label}</TableCell>
                  <TableCell><Button size="sm" variant="ghost" onClick={() => delHoliday.mutate(h.id)}><Trash2 className="h-4 w-4" /></Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
