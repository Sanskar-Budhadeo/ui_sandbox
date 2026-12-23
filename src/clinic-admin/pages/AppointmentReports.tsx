import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { supabase } from '@/integrations/supabase/client';
import { Calendar, Clock, TrendingUp, Users, AlertTriangle, CheckCircle } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subMonths, parseISO } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';
import { useDoctorNameResolver } from '@/hooks/useDoctorNameResolver';
import { useDrillDown } from '../components/reports/DrillDownProvider';
import { noShowDateRange, NO_SHOW_STATUSES } from '@/lib/reports/noShowReport';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { BookingRegister } from '../components/reports/BookingRegister';

interface AppointmentStats {
  total: number;
  completed: number;
  cancelled: number;
  noShow: number;
  byDay: { day: string; count: number }[];
  byHour: { hour: string; count: number }[];
  byDoctor: { name: string; doctorId: string; count: number }[];
  byType: { type: string; count: number }[];
}

export const AppointmentReports = () => {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const { resolve: resolveDoctor } = useDoctorNameResolver(clinicId);
  const drill = useDrillDown();
  const [loading, setLoading] = useState(true);
  const [extra, setExtra] = useState({ inProgress: 0, notMarked: 0, upcoming: 0 });
  const [stats, setStats] = useState<AppointmentStats>({
    total: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
    byDay: [],
    byHour: [],
    byDoctor: [],
    byType: []
  });
  const [dateRange, setDateRange] = useState({
    start: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    end: format(endOfMonth(new Date()), 'yyyy-MM-dd')
  });

  useEffect(() => {
    if (clinicId) {
      fetchAppointmentStats();
    }
  }, [clinicId, dateRange, selectedBranchId]);

  const fetchAppointmentStats = async () => {
    if (!clinicId) return;
    setLoading(true);

    try {
      const range = noShowDateRange(dateRange.start, dateRange.end);
      // Fetch appointments in date range
      let query = supabase
        .from('appointments')
        .select(`
          id,
          appointment_date,
          appointment_type,
          status,
          doctor_id
        `)
        .eq('clinic_id', clinicId)
        .is('deleted_at', null)
        .gte('appointment_date', range.from)
        .lt('appointment_date', range.until)
        .order('appointment_date').order('id');

      if (selectedBranchId) {
        query = query.eq('branch_id', selectedBranchId);
      }

      const { data: appointments, error } = await fetchAllRows(query);

      if (error) throw error;

      // Calculate stats
      const total = appointments?.length || 0;
      const st = (a: any) => String(a.status || '').toLowerCase();
      const completed = appointments?.filter(a => ['completed', 'amended'].includes(st(a))).length || 0;
      const cancelled = appointments?.filter(a => ['cancelled', 'canceled', 'dropped'].includes(st(a))).length || 0;
      const noShow = appointments?.filter(a => NO_SHOW_STATUSES.includes(st(a))).length || 0;
      const inProgress = appointments?.filter(a => ['checked_in', 'consultation_started', 'in_progress', 'ai_scan', 'scan_done', 'pay_pending'].includes(st(a))).length || 0;
      const nowIso = new Date().toISOString();
      const notMarked = appointments?.filter(a => ['scheduled', 'confirmed', 'booked', 'tentative', 'pending'].includes(st(a)) && (a as any).appointment_date < nowIso).length || 0;
      const upcoming = appointments?.filter(a => ['scheduled', 'confirmed', 'booked', 'tentative', 'pending'].includes(st(a)) && (a as any).appointment_date >= nowIso).length || 0;
      setExtra({ inProgress, notMarked, upcoming });

      // By day of week
      const dayMap: { [key: string]: number } = { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 };
      appointments?.forEach(a => {
        const day = format(parseISO(a.appointment_date), 'EEE');
        dayMap[day] = (dayMap[day] || 0) + 1;
      });
      const byDay = Object.entries(dayMap).map(([day, count]) => ({ day, count }));

      // By hour
      const hourMap: { [key: string]: number } = {};
      appointments?.forEach(a => {
        const hour = format(parseISO(a.appointment_date), 'ha');
        hourMap[hour] = (hourMap[hour] || 0) + 1;
      });
      const byHour = Object.entries(hourMap)
        .map(([hour, count]) => ({ hour, count }))
        .sort((a, b) => parseInt(a.hour) - parseInt(b.hour));

      // By doctor (resolved via shared name resolver)
      const doctorMap: { [key: string]: { name: string; count: number } } = {};
      appointments?.forEach(a => {
        const id = a.doctor_id || 'unknown';
        const name = resolveDoctor(a.doctor_id);
        const existing = doctorMap[id] || { name, count: 0 };
        existing.count++;
        doctorMap[id] = existing;
      });
      const byDoctor = Object.entries(doctorMap)
        .map(([doctorId, v]) => ({ doctorId, name: v.name, count: v.count }))
        .sort((a, b) => b.count - a.count);

      // By type
      const typeMap: { [key: string]: number } = {};
      appointments?.forEach(a => {
        typeMap[a.appointment_type] = (typeMap[a.appointment_type] || 0) + 1;
      });
      const byType = Object.entries(typeMap).map(([type, count]) => ({ type, count }));

      setStats({ total, completed, cancelled, noShow, byDay, byHour, byDoctor, byType });
    } catch (error) {
      console.error('Error fetching appointment stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const setPresetRange = (months: number) => {
    const end = new Date();
    const start = subMonths(end, months);
    setDateRange({
      start: format(startOfMonth(start), 'yyyy-MM-dd'),
      end: format(endOfMonth(end), 'yyyy-MM-dd')
    });
  };

  const COLORS = ['#059669', '#0f172a', '#0d9488', '#d97706', '#475569', '#047857'];

  // No-show rate counts only bookings whose time has passed (upcoming and cancelled are excluded).
  // Unmarked past bookings remain separate until explicitly marked no-show.
  const pastBase = stats.total - (extra?.upcoming || 0) - stats.cancelled;
  const noShowRate = pastBase > 0 ? ((stats.noShow / pastBase) * 100).toFixed(1) : '0';
  const completionRate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : '0';

  const openAppointments = (title: string, status?: string) => {
    if (!clinicId) return;
    drill.open({
      kind: 'appointments',
      title,
      subtitle: `${dateRange.start} → ${dateRange.end}`,
      filters: {
        clinicId,
        branchId: selectedBranchId || undefined,
        dateFrom: dateRange.start,
        dateTo: dateRange.end,
        status,
      },
    });
  };

  return (
    <div className="space-y-6">


      {/* Date Range */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1">
              <Label>Date Range</Label>
              <DateRangePicker
                value={{
                  from: dateRange.start ? parseISO(dateRange.start) : undefined,
                  to: dateRange.end ? parseISO(dateRange.end) : undefined,
                }}
                onChange={(r) => {
                  if (r?.from) {
                    setDateRange({
                      start: format(r.from, 'yyyy-MM-dd'),
                      end: format(r.to ?? r.from, 'yyyy-MM-dd'),
                    });
                  }
                }}
              />
            </div>
            <Button onClick={fetchAppointmentStats}>Apply</Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => openAppointments('All Appointments')}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm text-muted-foreground">Total Appointments</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => openAppointments('Completed Appointments', 'completed')}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-scoring-excellent" />
              <div>
                <p className="text-sm text-muted-foreground">Completed</p>
                <p className="text-2xl font-bold">{stats.completed} <span className="text-sm font-normal">({completionRate}%)</span></p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => openAppointments('Cancelled Appointments', 'cancelled')}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-scoring-average" />
              <div>
                <p className="text-sm text-muted-foreground">Cancelled</p>
                <p className="text-2xl font-bold">{stats.cancelled}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => openAppointments('No-Show Appointments', 'no_show')}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-scoring-poor" />
              <div>
                <p className="text-sm text-muted-foreground">No-Show Rate</p>
                <p className="text-2xl font-bold">{noShowRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>


      {/* Charts */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Appointments by Day</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stats.byDay}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={{ stroke: '#e7e5e4' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#e7e5e4', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Peak Hours</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={stats.byHour}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={{ stroke: '#e7e5e4' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#e7e5e4', fontSize: '12px' }} />
                <Line type="monotone" dataKey="count" stroke="#059669" strokeWidth={2.5} dot={{ r: 3, fill: '#059669' }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">By Doctor</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={stats.byDoctor.slice(0, 5)} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={{ stroke: '#e7e5e4' }} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11, fill: '#334155' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: '0.75rem', borderColor: '#e7e5e4', fontSize: '12px' }} />
                <Bar
                  dataKey="count"
                  fill="#059669"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={32}
                  cursor="pointer"
                  onClick={(d: any) => {
                    if (!clinicId || !d?.doctorId || d.doctorId === 'unknown') return;
                    drill.open({
                      kind: 'appointments',
                      title: `Appointments — ${d.name}`,
                      subtitle: `${dateRange.start} → ${dateRange.end}`,
                      filters: {
                        clinicId,
                        branchId: selectedBranchId || undefined,
                        dateFrom: dateRange.start,
                        dateTo: dateRange.end,
                        doctorId: d.doctorId,
                      },
                    });
                  }}
                />
              </BarChart>
            </ResponsiveContainer>

          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">By Type</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={stats.byType}
                  cx="50%"
                  cy="45%"
                  innerRadius={42}
                  outerRadius={76}
                  paddingAngle={2}
                  dataKey="count"
                  nameKey="type"
                  label={({ x, y, textAnchor, type, percent }) => (
                    <text
                      x={x}
                      y={y}
                      textAnchor={textAnchor}
                      fill="#334155"
                      fontSize={11}
                      fontWeight={500}
                      dominantBaseline="central"
                    >
                      {`${String(type).replace(/_/g, ' ')}: ${(percent * 100).toFixed(0)}%`}
                    </text>
                  )}
                  labelLine={{ stroke: '#cbd5e1' }}
                >
                  {stats.byType.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '0.75rem', borderColor: '#e7e5e4', fontSize: '12px' }}
                  formatter={(value: any, name: any) => [value, String(name).replace(/_/g, ' ')]}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  formatter={(value) => <span className="text-xs text-slate-700 capitalize">{String(value).replace(/_/g, ' ')}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    {clinicId && <BookingRegister clinicId={clinicId} branchId={selectedBranchId} start={dateRange.start} end={dateRange.end} />}
    </div>
  );
};