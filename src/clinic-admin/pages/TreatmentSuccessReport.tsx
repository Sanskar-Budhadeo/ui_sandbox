import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Download, CheckCircle, Star, AlertCircle, TrendingUp } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, LineChart, Line } from 'recharts';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';
import { useDrillDown } from '../components/reports/DrillDownProvider';

type DateRange = 'week' | 'month' | 'quarter';

const COLORS = ['hsl(var(--scoring-excellent))', 'hsl(var(--scoring-good))', 'hsl(var(--scoring-average))', 'hsl(var(--scoring-poor))'];

export default function TreatmentSuccessReport() {
  const { clinic } = useClinic();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [dateRange, setDateRange] = useState<DateRange>('month');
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

  const { data: treatmentData, isLoading } = useQuery({
    queryKey: ['treatment-success', clinic?.id, dateRange],
    queryFn: async () => {
      if (!clinic?.id) return null;
      const { start, end } = getDateRange();

      // Computed in the database, scoped to this clinic's treatments (get_clinic_treatment_success).
      const { data, error } = await (supabase.rpc as any)('get_clinic_treatment_success', {
        p_clinic_id: clinic.id, p_from: start.toISOString(), p_to: end.toISOString(),
      });
      if (error) throw error;
      const r: any = data || {};
      const totalBookings = Number(r.totalBookings) || 0;
      const completedBookings = Number(r.completedBookings) || 0;
      const feedbackCount = Number(r.feedbackCount) || 0;
      const statusDistribution = [
        { name: 'Completed', value: completedBookings, color: COLORS[0] },
        { name: 'In Progress', value: Number(r.inProgressBookings) || 0, color: COLORS[1] },
        { name: 'Cancelled', value: Number(r.cancelledBookings) || 0, color: COLORS[3] },
      ].filter(x => x.value > 0);
      return {
        totalBookings,
        completedBookings,
        completionRate: totalBookings > 0 ? (completedBookings / totalBookings) * 100 : 0,
        avgSatisfaction: Number(r.avgSatisfaction) || 0,
        sideEffectsRate: feedbackCount ? ((Number(r.sideEffectsCount) || 0) / feedbackCount) * 100 : 0,
        requiresAttentionCount: Number(r.requiresAttentionCount) || 0,
        statusDistribution,
        procedureMetrics: ((r.procedureMetrics || []) as any[]).map((m) => ({ name: m.name, count: Number(m.count) || 0, satisfaction: Number(m.satisfaction) || 0 })),
        bookings: (r.bookings || []) as any[],
      };
    },
    enabled: !!clinic?.id
  });

  const exportToCSV = () => {
    const headers = ['Metric', 'Value'];
    const rows = [
      ['Total Bookings', treatmentData?.totalBookings || 0],
      ['Completed', treatmentData?.completedBookings || 0],
      ['Completion Rate', `${treatmentData?.completionRate?.toFixed(1) || 0}%`],
      ['Avg Satisfaction', treatmentData?.avgSatisfaction?.toFixed(1) || 0],
      ['Side Effects Rate', `${treatmentData?.sideEffectsRate?.toFixed(1) || 0}%`],
      ['Requires Attention', treatmentData?.requiresAttentionCount || 0]
    ];
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `treatment-success-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  useEffect(() => {
    setActions(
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
    );
    return () => clearActions();
  }, [setActions, clearActions, dateRange]);

  return (
    <div className="space-y-6">

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <CheckCircle className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Completion Rate</p>
                <p className="text-2xl font-bold">{treatmentData?.completionRate?.toFixed(1) || 0}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-scoring-excellent/10">
                <Star className="h-5 w-5 text-scoring-excellent" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Avg Satisfaction</p>
                <p className="text-2xl font-bold">{treatmentData?.avgSatisfaction?.toFixed(1) || 0}/5</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-warning/10">
                <AlertCircle className="h-5 w-5 text-warning" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Side Effects Rate</p>
                <p className="text-2xl font-bold">{treatmentData?.sideEffectsRate?.toFixed(1) || 0}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-destructive/10">
                <AlertCircle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Needs Attention</p>
                <p className="text-2xl font-bold">{treatmentData?.requiresAttentionCount || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Booking Status Distribution</CardTitle>
            <CardDescription>Breakdown of treatment booking outcomes</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72 flex items-center justify-center">
              {treatmentData?.statusDistribution?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={treatmentData.statusDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, value }) => `${name}: ${value}`}
                    >
                      {treatmentData.statusDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-muted-foreground">No booking data available</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Procedures by Volume</CardTitle>
            <CardDescription>Number of bookings per procedure type</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              {treatmentData?.procedureMetrics?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={treatmentData.procedureMetrics} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={120} />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={4} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  No procedure data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Bookings Table */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Treatment Bookings</CardTitle>
          <CardDescription>Latest procedure bookings and their status</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Procedure</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Sessions</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : !treatmentData?.bookings?.length ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No treatment bookings found
                  </TableCell>
                </TableRow>
              ) : (
                treatmentData.bookings.slice(0, 10).map((booking) => {
                  const proc = booking.procedure as any;
                  const progress = booking.total_sessions > 0 
                    ? (booking.completed_sessions / booking.total_sessions) * 100 
                    : 0;
                  return (
                    <TableRow
                      key={booking.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => clinic?.id && drill.open({
                        kind: 'sessions',
                        title: `Sessions — ${proc?.procedure_name ?? 'Booking'}`,
                        filters: {
                          clinicId: clinic.id,
                          extra: { procedure_name: proc?.procedure_name },
                        },
                      })}
                    >
                      <TableCell className="font-medium">{proc?.procedure_name || 'Unknown'}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{proc?.procedure_category || 'N/A'}</Badge>
                      </TableCell>
                      <TableCell>{booking.completed_sessions}/{booking.total_sessions}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress value={progress} className="w-20 h-2" />
                          <span className="text-sm text-muted-foreground">{progress.toFixed(0)}%</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={
                          booking.booking_status === 'completed' ? 'default' :
                          booking.booking_status === 'cancelled' ? 'destructive' :
                          'secondary'
                        }>
                          {booking.booking_status}
                        </Badge>
                      </TableCell>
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
