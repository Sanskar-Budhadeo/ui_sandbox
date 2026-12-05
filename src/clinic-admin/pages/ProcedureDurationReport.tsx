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
import { Download, Clock, TrendingUp, AlertTriangle, Timer } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, subDays, startOfMonth, endOfMonth, differenceInMinutes } from 'date-fns';
import { useDrillDown } from '../components/reports/DrillDownProvider';

type DateRange = 'week' | 'month' | 'quarter';

interface ProcedureDuration {
  procedureName: string;
  expectedDuration: number;
  avgActualDuration: number;
  minDuration: number;
  maxDuration: number;
  sessionCount: number;
  variance: number;
}

export default function ProcedureDurationReport() {
  const { clinic } = useClinic();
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

  const { data: durationData, isLoading } = useQuery({
    queryKey: ['procedure-duration', clinic?.id, dateRange],
    queryFn: async () => {
      if (!clinic?.id) return null;
      const { start, end } = getDateRange();

      // Get procedure sessions with timing
      const { data: sessions } = await supabase
        .from('procedure_sessions')
        .select(`
          id,
          checked_in_at,
          completed_at,
          booking:procedure_bookings(
            procedure:clinic_procedures(procedure_name, duration_minutes)
          )
        `)
        .gte('scheduled_date', format(start, 'yyyy-MM-dd'))
        .lte('scheduled_date', format(end, 'yyyy-MM-dd'))
        .eq('status', 'completed')
        .not('checked_in_at', 'is', null)
        .not('completed_at', 'is', null);

      // Calculate duration metrics by procedure
      const procedureMap = new Map<string, {
        expectedDuration: number;
        durations: number[];
      }>();

      sessions?.forEach(session => {
        const booking = session.booking as any;
        const procedure = booking?.procedure;
        if (!procedure || !session.checked_in_at || !session.completed_at) return;

        const procName = procedure.procedure_name;
        const expectedDuration = procedure.duration_minutes || 30;
        const actualDuration = differenceInMinutes(
          new Date(session.completed_at),
          new Date(session.checked_in_at)
        );

        if (!procedureMap.has(procName)) {
          procedureMap.set(procName, { expectedDuration, durations: [] });
        }
        procedureMap.get(procName)!.durations.push(actualDuration);
      });

      // Calculate stats
      const procedureStats: ProcedureDuration[] = Array.from(procedureMap.entries()).map(([name, data]) => {
        const durations = data.durations;
        const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
        return {
          procedureName: name,
          expectedDuration: data.expectedDuration,
          avgActualDuration: avg,
          minDuration: Math.min(...durations),
          maxDuration: Math.max(...durations),
          sessionCount: durations.length,
          variance: ((avg - data.expectedDuration) / data.expectedDuration) * 100
        };
      });

      const totalSessions = procedureStats.reduce((sum, p) => sum + p.sessionCount, 0);
      const avgOverall = procedureStats.length 
        ? procedureStats.reduce((sum, p) => sum + p.avgActualDuration, 0) / procedureStats.length 
        : 0;
      const overTimeCount = procedureStats.filter(p => p.variance > 20).length;

      return {
        procedureStats: procedureStats.sort((a, b) => b.sessionCount - a.sessionCount),
        totalSessions,
        avgOverall,
        overTimeCount,
        sessions: sessions || []
      };
    },
    enabled: !!clinic?.id
  });

  const getVarianceBadge = (variance: number) => {
    if (variance <= 10) return { label: 'On Time', variant: 'default' as const, color: 'hsl(var(--scoring-excellent))' };
    if (variance <= 20) return { label: 'Slight Delay', variant: 'secondary' as const, color: 'hsl(var(--scoring-good))' };
    if (variance <= 40) return { label: 'Delayed', variant: 'outline' as const, color: 'hsl(var(--scoring-average))' };
    return { label: 'Over Time', variant: 'destructive' as const, color: 'hsl(var(--scoring-poor))' };
  };

  const exportToCSV = () => {
    const headers = ['Procedure', 'Expected (min)', 'Avg Actual (min)', 'Min', 'Max', 'Sessions', 'Variance %'];
    const rows = durationData?.procedureStats?.map(p => [
      p.procedureName,
      p.expectedDuration,
      p.avgActualDuration.toFixed(0),
      p.minDuration,
      p.maxDuration,
      p.sessionCount,
      p.variance.toFixed(1)
    ]) || [];
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `procedure-duration-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">Analyze procedure timing to optimize scheduling</p>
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
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Timer className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Sessions</p>
                <p className="text-2xl font-bold">{durationData?.totalSessions || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-info/10">
                <Clock className="h-5 w-5 text-info" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Avg Duration</p>
                <p className="text-2xl font-bold">{durationData?.avgOverall?.toFixed(0) || 0} min</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-scoring-excellent/10">
                <TrendingUp className="h-5 w-5 text-scoring-excellent" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Procedure Types</p>
                <p className="text-2xl font-bold">{durationData?.procedureStats?.length || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-warning/10">
                <AlertTriangle className="h-5 w-5 text-warning" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Over Time</p>
                <p className="text-2xl font-bold">{durationData?.overTimeCount || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Expected vs Actual Duration</CardTitle>
            <CardDescription>Comparison of scheduled vs actual procedure times</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              {durationData?.procedureStats?.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={durationData.procedureStats.slice(0, 8)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" unit=" min" />
                    <YAxis dataKey="procedureName" type="category" width={100} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="expectedDuration" name="Expected" fill="hsl(var(--muted-foreground))" radius={4} />
                    <Bar dataKey="avgActualDuration" name="Actual" radius={4}>
                      {durationData.procedureStats.slice(0, 8).map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={getVarianceBadge(entry.variance).color} 
                        />
                      ))}
                    </Bar>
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

        <Card>
          <CardHeader>
            <CardTitle>Duration Range Analysis</CardTitle>
            <CardDescription>Min, average, and max duration per procedure</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {durationData?.procedureStats?.slice(0, 5).map((proc, index) => (
                <div key={index} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium truncate">{proc.procedureName}</span>
                    <Badge variant={getVarianceBadge(proc.variance).variant}>
                      {getVarianceBadge(proc.variance).label}
                    </Badge>
                  </div>
                  <div className="relative h-2 bg-muted rounded-full">
                    <div 
                      className="absolute h-2 bg-primary/30 rounded-full"
                      style={{ 
                        left: `${(proc.minDuration / proc.maxDuration) * 100}%`,
                        right: `${100 - (proc.maxDuration / proc.maxDuration) * 100}%`
                      }}
                    />
                    <div 
                      className="absolute w-2 h-2 bg-primary rounded-full top-0"
                      style={{ left: `${(proc.avgActualDuration / proc.maxDuration) * 100}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{proc.minDuration} min</span>
                    <span className="font-medium">Avg: {proc.avgActualDuration.toFixed(0)} min</span>
                    <span>{proc.maxDuration} min</span>
                  </div>
                </div>
              ))}
              {!durationData?.procedureStats?.length && (
                <div className="text-center py-8 text-muted-foreground">
                  No procedure duration data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Table */}
      <Card>
        <CardHeader>
          <CardTitle>Procedure Duration Details</CardTitle>
          <CardDescription>Complete breakdown of procedure timing metrics</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Procedure</TableHead>
                <TableHead className="text-right">Expected</TableHead>
                <TableHead className="text-right">Avg Actual</TableHead>
                <TableHead className="text-right">Min</TableHead>
                <TableHead className="text-right">Max</TableHead>
                <TableHead className="text-right">Sessions</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : !durationData?.procedureStats?.length ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                    No procedure duration data. Complete procedures to see analysis.
                  </TableCell>
                </TableRow>
              ) : (
                durationData.procedureStats.map((proc, index) => {
                  const badge = getVarianceBadge(proc.variance);
                  const { start, end } = getDateRange();
                  return (
                    <TableRow
                      key={index}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => clinic?.id && drill.open({
                        kind: 'sessions',
                        title: `Sessions — ${proc.procedureName}`,
                        filters: {
                          clinicId: clinic.id,
                          dateFrom: format(start, 'yyyy-MM-dd'),
                          dateTo: format(end, 'yyyy-MM-dd'),
                          status: 'completed',
                          extra: { procedure_name: proc.procedureName },
                        },
                      })}
                    >
                      <TableCell className="font-medium">{proc.procedureName}</TableCell>
                      <TableCell className="text-right">{proc.expectedDuration} min</TableCell>
                      <TableCell className="text-right">{proc.avgActualDuration.toFixed(0)} min</TableCell>
                      <TableCell className="text-right">{proc.minDuration} min</TableCell>
                      <TableCell className="text-right">{proc.maxDuration} min</TableCell>
                      <TableCell className="text-right">{proc.sessionCount}</TableCell>
                      <TableCell>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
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
