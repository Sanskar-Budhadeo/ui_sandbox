import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { MetricCard } from '@/shared/components/metrics';
import { Download } from 'lucide-react';
import { Activity } from 'lucide-react';
import * as XLSX from 'xlsx';
import { AttendancePunchDetails } from '@/shared/components/attendance/AttendancePunchDetails';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function AttendanceReport() {
  const { clinicId } = useClinicAdminAuth();
  const [range, setRange] = useState({
    from: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
    to: format(endOfMonth(new Date()), 'yyyy-MM-dd'),
  });
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (clinicId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId, range]);

  const load = async () => {
    if (!clinicId) return;
    setLoading(true);
    const { data } = await supabase
      .from('staff_attendance')
      .select('*,staff_members(full_name)')
      .eq('clinic_id', clinicId)
      .gte('attendance_date', range.from)
      .lte('attendance_date', range.to);
    setRows(data || []);
    setLoading(false);
  };

  const summary = useMemo(() => {
    const map = new Map<string, any>();
    rows.forEach((r: any) => {
      const key = r.staff_member_id;
      const cur = map.get(key) || { name: r.staff_members?.full_name || 'Unknown', present: 0, absent: 0, late: 0, half: 0, hours: 0, overtime: 0 };
      if (r.status === 'present') cur.present++;
      else if (r.status === 'absent') cur.absent++;
      else if (r.status === 'late') cur.late++;
      else if (r.status === 'half_day') cur.half++;
      cur.hours += Number(r.total_hours || 0);
      cur.overtime += Number(r.overtime_hours || 0);
      map.set(key, cur);
    });
    return Array.from(map.values());
  }, [rows]);

  const totalPresent = summary.reduce((s, r) => s + r.present, 0);
  const totalHours = summary.reduce((s, r) => s + r.hours, 0);

  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(summary);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.map(r => ({
      Staff: r.staff_members?.full_name || 'Unknown', Date: r.attendance_date,
      'Clock in': r.clock_in, 'Clock out': r.clock_out, Method: r.punch_method,
      'In latitude': r.clock_in_lat, 'In longitude': r.clock_in_lng,
      'In distance (m)': r.clock_in_distance_m, 'In device': r.clock_in_device,
      'Out latitude': r.clock_out_lat, 'Out longitude': r.clock_out_lng,
      'Out distance (m)': r.clock_out_distance_m, 'Out device': r.clock_out_device,
    }))), 'Punch Details');
    XLSX.writeFile(wb, `attendance-${range.from}_${range.to}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-end justify-between">
          <div className="flex gap-3">
            <div><Label>From</Label><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></div>
            <div><Label>To</Label><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></div>
          </div>
          <Button onClick={exportXlsx} variant="outline" size="sm"><Download className="w-4 h-4 mr-2" />Export</Button>
        </CardHeader>
      </Card>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MetricCard title="Staff" value={summary.length.toString()} icon={Activity} />
        <MetricCard title="Total Present" value={totalPresent.toString()} icon={Activity} />
        <MetricCard title="Total Hours" value={totalHours.toFixed(1)} icon={Activity} />
        <MetricCard title="Records" value={rows.length.toString()} icon={Activity} />
      </div>
      <Card>
        <CardHeader><CardTitle>Per-Staff Summary</CardTitle></CardHeader>
        <CardContent>
          {loading ? <div className="text-sm text-muted-foreground">Loading…</div> : (
            <div className="overflow-auto max-h-[480px]">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0 z-10"><tr>
                  <th className="text-left p-2">Staff</th>
                  <th className="text-right p-2">Present</th><th className="text-right p-2">Absent</th>
                  <th className="text-right p-2">Late</th><th className="text-right p-2">Half-day</th>
                  <th className="text-right p-2">Hours</th><th className="text-right p-2">OT</th>
                </tr></thead>
                <tbody>
                  {summary.map((r, i) => (
                    <tr key={i} className="border-t">
                      <td className="p-2">{r.name}</td>
                      <td className="p-2 text-right text-scoring-excellent">{r.present}</td>
                      <td className="p-2 text-right text-scoring-poor">{r.absent}</td>
                      <td className="p-2 text-right text-scoring-average">{r.late}</td>
                      <td className="p-2 text-right">{r.half}</td>
                      <td className="p-2 text-right">{r.hours.toFixed(1)}</td>
                      <td className="p-2 text-right">{r.overtime.toFixed(1)}</td>
                    </tr>
                  ))}
                  {summary.length === 0 && <tr><td colSpan={7} className="p-4 text-center text-muted-foreground">No attendance in range</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Punch Details</h2>
        {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : <Table>
          <TableHeader><TableRow>
            <TableHead>Staff</TableHead><TableHead>Date</TableHead>
            <TableHead>Clock In</TableHead><TableHead>Clock Out</TableHead>
            <TableHead>Clock-in Location / Device</TableHead><TableHead>Clock-out Location / Device</TableHead>
          </TableRow></TableHeader>
          <TableBody>{rows.map(r => <TableRow key={r.id}>
            <TableCell>{r.staff_members?.full_name || 'Unknown'}</TableCell>
            <TableCell className="whitespace-nowrap">{r.attendance_date}</TableCell>
            <TableCell>{r.clock_in ? format(new Date(r.clock_in), 'HH:mm') : '—'}</TableCell>
            <TableCell>{r.clock_out ? format(new Date(r.clock_out), 'HH:mm') : '—'}</TableCell>
            <TableCell><AttendancePunchDetails record={r} punch="in" staffName={r.staff_members?.full_name} /></TableCell>
            <TableCell><AttendancePunchDetails record={r} punch="out" staffName={r.staff_members?.full_name} /></TableCell>
          </TableRow>)}
            {rows.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">No attendance in range</TableCell></TableRow>}
          </TableBody>
        </Table>}
      </section>
    </div>
  );
}
