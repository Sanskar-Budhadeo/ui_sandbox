import { useState, useEffect } from 'react';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isWeekend, parseISO } from 'date-fns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { CalendarIcon, Clock, UserCheck, UserX, Coffee, AlertTriangle, Users, Timer, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AttendancePunchDetails } from '@/shared/components/attendance/AttendancePunchDetails';

const STATUS_OPTIONS = [
  { value: 'present', label: 'Present', color: 'bg-emerald-100 text-emerald-700' },
  { value: 'absent', label: 'Absent', color: 'bg-red-100 text-red-700' },
  { value: 'half_day', label: 'Half Day', color: 'bg-amber-100 text-amber-700' },
  { value: 'late', label: 'Late', color: 'bg-orange-100 text-orange-700' },
  { value: 'on_leave', label: 'On Leave', color: 'bg-blue-100 text-blue-700' },
];

const getStatusBadge = (status: string) => {
  const opt = STATUS_OPTIONS.find(s => s.value === status);
  return <Badge className={cn('text-xs', opt?.color || 'bg-muted text-muted-foreground')}>{opt?.label || status}</Badge>;
};

const StaffAttendance = () => {
  const { clinicId, loading } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const queryClient = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [editingRecord, setEditingRecord] = useState<any>(null);

  useEffect(() => {
    setActions(null);
    return () => clearActions();
  }, []);

  // Fetch staff members
  const { data: staffMembers = [] } = useQuery({
    queryKey: ['staff-members-attendance', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_members')
        .select('id, full_name, role, department')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('full_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Fetch attendance for selected date
  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  const { data: dailyAttendance = [] } = useQuery({
    queryKey: ['staff-attendance-daily', clinicId, dateStr],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_attendance')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('attendance_date', dateStr);
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Fetch monthly attendance
  const monthStart = format(startOfMonth(selectedMonth), 'yyyy-MM-dd');
  const monthEnd = format(endOfMonth(selectedMonth), 'yyyy-MM-dd');
  const { data: monthlyAttendance = [] } = useQuery({
    queryKey: ['staff-attendance-monthly', clinicId, monthStart, monthEnd],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('staff_attendance')
        .select('*')
        .eq('clinic_id', clinicId)
        .gte('attendance_date', monthStart)
        .lte('attendance_date', monthEnd);
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

  // Mark attendance mutation
  const markAttendance = useMutation({
    mutationFn: async (payload: { staff_member_id: string; status: string; clock_in?: string; clock_out?: string; break_minutes?: number; notes?: string }) => {
      if (!clinicId) throw new Error('No clinic');
      const now = new Date().toISOString();
      const totalHours = payload.clock_in && payload.clock_out
        ? Math.max(0, (new Date(payload.clock_out).getTime() - new Date(payload.clock_in).getTime()) / 3600000 - (payload.break_minutes || 0) / 60)
        : 0;
      const overtimeHours = Math.max(0, totalHours - 8);

      const { error } = await supabase
        .from('staff_attendance')
        .upsert({
          clinic_id: clinicId,
          staff_member_id: payload.staff_member_id,
          attendance_date: dateStr,
          status: payload.status,
          clock_in: payload.clock_in || (payload.status === 'present' || payload.status === 'late' ? now : null),
          clock_out: payload.clock_out || null,
          break_minutes: payload.break_minutes || 0,
          total_hours: Number(totalHours.toFixed(2)),
          overtime_hours: Number(overtimeHours.toFixed(2)),
          notes: payload.notes || null,
        }, { onConflict: 'staff_member_id,attendance_date' });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-attendance-daily'] });
      queryClient.invalidateQueries({ queryKey: ['staff-attendance-monthly'] });
      toast.success('Attendance updated');
      setEditingRecord(null);
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Bulk mark all present
  const bulkMarkPresent = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic');
      const now = new Date().toISOString();
      const unmarked = staffMembers.filter(s => !dailyAttendance.find((a: any) => a.staff_member_id === s.id));
      if (unmarked.length === 0) { toast.info('All staff already marked'); return; }
      const records = unmarked.map(s => ({
        clinic_id: clinicId,
        staff_member_id: s.id,
        attendance_date: dateStr,
        status: 'present',
        clock_in: now,
        total_hours: 0,
        overtime_hours: 0,
        break_minutes: 0,
      }));
      const { error } = await supabase.from('staff_attendance').insert(records);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['staff-attendance-daily'] });
      toast.success('All unmarked staff marked present');
    },
    onError: (e: any) => toast.error(e.message),
  });

  // Monthly summary calculations
  const workingDays = eachDayOfInterval({ start: startOfMonth(selectedMonth), end: endOfMonth(selectedMonth) > new Date() ? new Date() : endOfMonth(selectedMonth) })
    .filter(d => !isWeekend(d)).length;
  
  const monthlySummaryByStaff = staffMembers.map(staff => {
    const records = monthlyAttendance.filter((a: any) => a.staff_member_id === staff.id);
    const present = records.filter((r: any) => r.status === 'present' || r.status === 'late').length;
    const absent = records.filter((r: any) => r.status === 'absent').length;
    const halfDay = records.filter((r: any) => r.status === 'half_day').length;
    const late = records.filter((r: any) => r.status === 'late').length;
    const leave = records.filter((r: any) => r.status === 'on_leave').length;
    const totalHours = records.reduce((sum: number, r: any) => sum + Number(r.total_hours || 0), 0);
    const overtimeHours = records.reduce((sum: number, r: any) => sum + Number(r.overtime_hours || 0), 0);
    return { ...staff, present, absent, halfDay, late, leave, totalHours, overtimeHours, attendanceRate: workingDays > 0 ? Math.round((present + halfDay * 0.5) / workingDays * 100) : 0 };
  });

  const avgAttendance = monthlySummaryByStaff.length > 0 
    ? Math.round(monthlySummaryByStaff.reduce((s, m) => s + m.attendanceRate, 0) / monthlySummaryByStaff.length) 
    : 0;
  const totalOvertime = monthlySummaryByStaff.reduce((s, m) => s + m.overtimeHours, 0);

  if (loading) return <div className="flex items-center justify-center py-12"><p className="text-muted-foreground">Loading...</p></div>;

  return (
    <div className="space-y-6">
      <Tabs defaultValue="daily" className="w-full">
        <TabsList>
          <TabsTrigger value="daily">Daily Log</TabsTrigger>
          <TabsTrigger value="monthly">Monthly Summary</TabsTrigger>
          <TabsTrigger value="overtime">Overtime Tracker</TabsTrigger>
        </TabsList>

        {/* Daily Log */}
        <TabsContent value="daily" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <CalendarIcon className="h-4 w-4" />
                  {format(selectedDate, 'PPP')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="single" selected={selectedDate} onSelect={(d) => d && setSelectedDate(d)} initialFocus />
              </PopoverContent>
            </Popover>
            <Button variant="secondary" onClick={() => bulkMarkPresent.mutate()} disabled={bulkMarkPresent.isPending}>
              <UserCheck className="h-4 w-4 mr-2" /> Bulk Mark Present
            </Button>
            <Badge variant="outline" className="text-sm">
              {dailyAttendance.length} / {staffMembers.length} marked
            </Badge>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Clock In</TableHead>
                    <TableHead>Clock Out</TableHead>
                    <TableHead>Clock-in Location / Device</TableHead>
                    <TableHead>Clock-out Location / Device</TableHead>
                    <TableHead>Break</TableHead>
                    <TableHead>Hours</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffMembers.map(staff => {
                    const record = dailyAttendance.find((a: any) => a.staff_member_id === staff.id) as any;
                    return (
                      <TableRow key={staff.id}>
                        <TableCell className="font-medium">{staff.full_name}</TableCell>
                        <TableCell><Badge variant="outline" className="text-xs">{staff.role}</Badge></TableCell>
                        <TableCell className="text-sm">{record?.clock_in ? format(new Date(record.clock_in), 'HH:mm') : '—'}</TableCell>
                        <TableCell className="text-sm">{record?.clock_out ? format(new Date(record.clock_out), 'HH:mm') : '—'}</TableCell>
                        <TableCell><AttendancePunchDetails record={record} punch="in" staffName={staff.full_name} /></TableCell>
                        <TableCell><AttendancePunchDetails record={record} punch="out" staffName={staff.full_name} /></TableCell>
                        <TableCell className="text-sm">{record?.break_minutes ?? 0} min</TableCell>
                        <TableCell className="text-sm font-medium">{record?.total_hours ? Number(record.total_hours).toFixed(1) : '—'}</TableCell>
                        <TableCell>{record ? getStatusBadge(record.status) : <span className="text-muted-foreground text-sm">Not marked</span>}</TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            {!record && (
                              <>
                                <Button size="sm" variant="ghost" className="h-7 text-xs text-emerald-600" onClick={() => markAttendance.mutate({ staff_member_id: staff.id, status: 'present' })}>
                                  <UserCheck className="h-3 w-3 mr-1" /> Present
                                </Button>
                                <Button size="sm" variant="ghost" className="h-7 text-xs text-red-600" onClick={() => markAttendance.mutate({ staff_member_id: staff.id, status: 'absent' })}>
                                  <UserX className="h-3 w-3 mr-1" /> Absent
                                </Button>
                              </>
                            )}
                            <Dialog open={editingRecord?.staffId === staff.id} onOpenChange={(open) => !open && setEditingRecord(null)}>
                              <DialogTrigger asChild>
                                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setEditingRecord({ staffId: staff.id, ...(record || {}) })}>
                                  Edit
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader><DialogTitle>Edit Attendance — {staff.full_name}</DialogTitle></DialogHeader>
                                <EditAttendanceForm
                                  record={editingRecord}
                                  onSave={(data) => markAttendance.mutate({ staff_member_id: staff.id, ...data })}
                                  isPending={markAttendance.isPending}
                                />
                              </DialogContent>
                            </Dialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {staffMembers.length === 0 && (
                    <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">No staff members found</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Monthly Summary */}
        <TabsContent value="monthly" className="space-y-4">
          <div className="flex items-center gap-3">
            <Select value={format(selectedMonth, 'yyyy-MM')} onValueChange={(v) => setSelectedMonth(parseISO(v + '-01'))}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, i) => {
                  const d = new Date(new Date().getFullYear(), new Date().getMonth() - i, 1);
                  return <SelectItem key={i} value={format(d, 'yyyy-MM')}>{format(d, 'MMMM yyyy')}</SelectItem>;
                })}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Working Days</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold">{workingDays}</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Avg Attendance</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold">{avgAttendance}%</p></CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Overtime</CardTitle></CardHeader>
              <CardContent><p className="text-2xl font-bold">{totalOvertime.toFixed(1)}h</p></CardContent>
            </Card>
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead className="text-center">Present</TableHead>
                    <TableHead className="text-center">Absent</TableHead>
                    <TableHead className="text-center">Half Day</TableHead>
                    <TableHead className="text-center">Late</TableHead>
                    <TableHead className="text-center">Leave</TableHead>
                    <TableHead className="text-center">Hours</TableHead>
                    <TableHead className="text-center">OT</TableHead>
                    <TableHead className="text-center">Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthlySummaryByStaff.map(s => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.full_name}</TableCell>
                      <TableCell className="text-center text-emerald-600 font-medium">{s.present}</TableCell>
                      <TableCell className="text-center text-red-600">{s.absent}</TableCell>
                      <TableCell className="text-center text-amber-600">{s.halfDay}</TableCell>
                      <TableCell className="text-center text-orange-600">{s.late}</TableCell>
                      <TableCell className="text-center text-blue-600">{s.leave}</TableCell>
                      <TableCell className="text-center">{s.totalHours.toFixed(1)}</TableCell>
                      <TableCell className="text-center">{s.overtimeHours > 0 ? <span className="text-amber-600 font-medium">{s.overtimeHours.toFixed(1)}</span> : '—'}</TableCell>
                      <TableCell className="text-center">
                        <Badge className={cn('text-xs', s.attendanceRate >= 90 ? 'bg-emerald-100 text-emerald-700' : s.attendanceRate >= 75 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700')}>
                          {s.attendanceRate}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Overtime Tracker */}
        <TabsContent value="overtime" className="space-y-4">
          <p className="text-sm text-muted-foreground">Staff with overtime hours for {format(selectedMonth, 'MMMM yyyy')} (standard shift: 8 hours)</p>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff Member</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="text-center">Total Hours</TableHead>
                    <TableHead className="text-center">Overtime Hours</TableHead>
                    <TableHead className="text-center">Days with OT</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {monthlySummaryByStaff.filter(s => s.overtimeHours > 0).sort((a, b) => b.overtimeHours - a.overtimeHours).map(s => {
                    const otDays = monthlyAttendance.filter((a: any) => a.staff_member_id === s.id && Number(a.overtime_hours) > 0).length;
                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-medium">{s.full_name}</TableCell>
                        <TableCell><Badge variant="outline" className="text-xs">{s.role}</Badge></TableCell>
                        <TableCell className="text-center">{s.totalHours.toFixed(1)}</TableCell>
                        <TableCell className="text-center font-medium text-amber-600">{s.overtimeHours.toFixed(1)}</TableCell>
                        <TableCell className="text-center">{otDays}</TableCell>
                      </TableRow>
                    );
                  })}
                  {monthlySummaryByStaff.filter(s => s.overtimeHours > 0).length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No overtime recorded</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

// Edit attendance form component
const EditAttendanceForm = ({ record, onSave, isPending }: { record: any; onSave: (data: any) => void; isPending: boolean }) => {
  const [status, setStatus] = useState(record?.status || 'present');
  const [clockIn, setClockIn] = useState(record?.clock_in ? format(new Date(record.clock_in), "HH:mm") : '09:00');
  const [clockOut, setClockOut] = useState(record?.clock_out ? format(new Date(record.clock_out), "HH:mm") : '');
  const [breakMin, setBreakMin] = useState(String(record?.break_minutes || 0));
  const [notes, setNotes] = useState(record?.notes || '');

  const handleSubmit = () => {
    const today = format(new Date(), 'yyyy-MM-dd');
    onSave({
      status,
      clock_in: clockIn ? `${today}T${clockIn}:00` : undefined,
      clock_out: clockOut ? `${today}T${clockOut}:00` : undefined,
      break_minutes: parseInt(breakMin) || 0,
      notes: notes || undefined,
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <Label>Status</Label>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><Label>Clock In</Label><Input type="time" value={clockIn} onChange={e => setClockIn(e.target.value)} /></div>
        <div><Label>Clock Out</Label><Input type="time" value={clockOut} onChange={e => setClockOut(e.target.value)} /></div>
      </div>
      <div><Label>Break (minutes)</Label><Input type="number" value={breakMin} onChange={e => setBreakMin(e.target.value)} /></div>
      <div><Label>Notes</Label><Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Optional notes..." /></div>
      <Button onClick={handleSubmit} disabled={isPending} className="w-full">{isPending ? 'Saving...' : 'Save'}</Button>
    </div>
  );
};

export default StaffAttendance;
