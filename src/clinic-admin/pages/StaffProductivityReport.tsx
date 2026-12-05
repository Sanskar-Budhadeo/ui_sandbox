import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Download, Users, Clock, TrendingUp, DollarSign } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';
import { useDoctorNameResolver } from '@/hooks/useDoctorNameResolver';
import { useDrillDown } from '../components/reports/DrillDownProvider';

type DateRange = 'week' | 'month' | 'quarter';

interface StaffMetrics {
  staffId: string;
  staffName: string;
  role: string;
  patientsHandled: number;
  avgConsultTime: number;
  tokensIssued: number;
  revenue: number;
  procedures: number;
}

export default function StaffProductivityReport() {
  const { clinic } = useClinic();
  const [dateRange, setDateRange] = useState<DateRange>('month');
  const { resolve: resolveDoctor } = useDoctorNameResolver(clinic?.id);
  const drill = useDrillDown();

  const getDateRange = () => {
    const now = new Date();
    switch (dateRange) {
      case 'week':
        return { start: subDays(now, 7), end: now };
      case 'month':
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'quarter':
        return { start: subDays(now, 90), end: now };
      default:
        return { start: startOfMonth(now), end: endOfMonth(now) };
    }
  };

  // Computed in the database from calendar visits, procedures and bills (get_clinic_staff_productivity).
  const { data: report, isLoading: loadingReport } = useQuery({
    queryKey: ['staff-productivity', clinic?.id, dateRange],
    enabled: !!clinic?.id,
    queryFn: async () => {
      const { start, end } = getDateRange();
      const { data, error } = await (supabase.rpc as any)('get_clinic_staff_productivity', {
        p_clinic_id: clinic!.id, p_from: format(start, 'yyyy-MM-dd'), p_to: format(end, 'yyyy-MM-dd'),
      });
      if (error) throw error;
      const rows = (list: any[] = []): StaffMetrics[] => list.map((m) => ({
        ...m, patientsHandled: Number(m.patientsHandled) || 0, avgConsultTime: Number(m.avgConsultTime) || 0,
        tokensIssued: Number(m.tokensIssued) || 0, revenue: Number(m.revenue) || 0, procedures: Number(m.procedures) || 0,
      }));
      return { doctors: rows((data as any)?.doctors), staff: rows((data as any)?.staff), trend: ((data as any)?.trend || []) as { date: string; patients: number }[] };
    },
  });
  const doctorMetrics = report?.doctors;
  const staffMetrics = report?.staff;
  const trendData = report?.trend;
  const loadingDoctors = loadingReport;
  const loadingStaff = loadingReport;

  const allMetrics = [...(doctorMetrics || []), ...(staffMetrics || [])];
  const totalPatients = allMetrics.reduce((sum, m) => sum + m.patientsHandled, 0);
  const totalRevenue = allMetrics.reduce((sum, m) => sum + m.revenue, 0);
  const avgConsultTime = doctorMetrics?.length 
    ? doctorMetrics.reduce((sum, m) => sum + m.avgConsultTime, 0) / doctorMetrics.length 
    : 0;

  const exportToCSV = () => {
    const headers = ['Staff Name', 'Role', 'Patients Handled', 'Avg Consult Time (min)', 'Revenue'];
    const rows = allMetrics.map(m => [
      m.staffName,
      m.role,
      m.patientsHandled,
      m.avgConsultTime.toFixed(1),
      m.revenue.toFixed(2)
    ]);
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staff-productivity-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRange)}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">Last 7 Days</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
            <SelectItem value="quarter">Last 90 Days</SelectItem>
          </SelectContent>
        </Select>
          <Button onClick={exportToCSV} variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>

        {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Patients</p>
                <p className="text-2xl font-bold">{totalPatients}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-scoring-excellent/10">
                <DollarSign className="h-5 w-5 text-scoring-excellent" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold">₹{totalRevenue.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-category-medicine/10">
                <Clock className="h-5 w-5 text-category-medicine" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Avg Consult Time</p>
                <p className="text-2xl font-bold">{avgConsultTime.toFixed(1)} min</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-info/10">
                <TrendingUp className="h-5 w-5 text-info" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Staff</p>
                <p className="text-2xl font-bold">{allMetrics.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Patients by Staff</CardTitle>
            <CardDescription>Number of patients handled by each staff member</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={doctorMetrics || []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="staffName" type="category" width={100} />
                  <Tooltip />
                  <Bar dataKey="patientsHandled" fill="hsl(var(--primary))" radius={4} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily Patient Trend</CardTitle>
            <CardDescription>Patient visits over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData || []}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={(v) => format(new Date(v), 'MMM dd')} />
                  <YAxis />
                  <Tooltip labelFormatter={(v) => format(new Date(v), 'PPP')} />
                  <Line type="monotone" dataKey="patients" stroke="hsl(var(--primary))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Staff Table */}
      <Card>
        <CardHeader>
          <CardTitle>Staff Performance Details</CardTitle>
          <CardDescription>Detailed breakdown of each staff member's productivity</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Staff Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Patients</TableHead>
                <TableHead className="text-right">Avg Time (min)</TableHead>
                <TableHead className="text-right">Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(loadingDoctors || loadingStaff) ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : allMetrics.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No data available
                  </TableCell>
                </TableRow>
              ) : (
                allMetrics.map((metric) => {
                  const isDoctor = metric.role === 'Doctor';
                  const { start, end } = getDateRange();
                  return (
                    <TableRow
                      key={metric.staffId}
                      className={isDoctor ? 'cursor-pointer hover:bg-muted/50' : ''}
                      onClick={isDoctor ? () => drill.open({
                        kind: 'appointments',
                        title: `Appointments — ${metric.staffName}`,
                        filters: {
                          clinicId: clinic!.id,
                          doctorId: metric.staffId,
                          dateFrom: format(start, 'yyyy-MM-dd'),
                          dateTo: format(end, 'yyyy-MM-dd'),
                        },
                      }) : undefined}
                    >
                      <TableCell className="font-medium">{metric.staffName}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{metric.role}</Badge>
                      </TableCell>
                      <TableCell className="text-right">{metric.patientsHandled}</TableCell>
                      <TableCell className="text-right">{metric.avgConsultTime.toFixed(1)}</TableCell>
                      <TableCell className="text-right">₹{metric.revenue.toLocaleString()}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
