import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, TrendingUp, Clock, DollarSign, Activity } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useQuery } from '@tanstack/react-query';
import { format, startOfMonth, endOfMonth, subMonths, differenceInMinutes } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, Legend } from 'recharts';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export default function EquipmentROIDashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const [period, setPeriod] = useState('current');

  const dateRange = (() => {
    const now = new Date();
    if (period === 'current') return { start: startOfMonth(now), end: endOfMonth(now) };
    if (period === 'last') return { start: startOfMonth(subMonths(now, 1)), end: endOfMonth(subMonths(now, 1)) };
    return { start: startOfMonth(subMonths(now, 2)), end: endOfMonth(now) };
  })();

  // Fetch equipment resources
  const { data: resources = [], isLoading: loadingResources } = useQuery({
    queryKey: ['equipment-resources', clinicId, selectedBranchId],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('clinic_resources')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('resource_type', 'equipment');
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  // Fetch appointments using equipment in date range
  const { data: appointments = [], isLoading: loadingAppointments } = useQuery({
    queryKey: ['equipment-appointments', clinicId, dateRange.start, dateRange.end],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('appointments')
        .select('id, resource_id, appointment_date, duration_minutes, status')
        .eq('clinic_id', clinicId)
        .not('resource_id', 'is', null)
        .gte('appointment_date', dateRange.start.toISOString())
        .lte('appointment_date', dateRange.end.toISOString())
        .in('status', ['completed', 'checked_in', 'in_progress', 'confirmed', 'scheduled']);
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  const isLoading = loadingResources || loadingAppointments;

  // Calculate utilization per resource
  const resourceMetrics = resources.map((resource: any) => {
    const resourceAppointments = appointments.filter((a: any) => a.resource_id === resource.id);
    const totalBookedMinutes = resourceAppointments.reduce((sum: number, a: any) => sum + (a.duration_minutes || 30), 0);
    const totalBookedHours = totalBookedMinutes / 60;
    
    // Assume 10 hours/day available, count business days in range
    const daysInRange = Math.ceil((dateRange.end.getTime() - dateRange.start.getTime()) / (1000 * 60 * 60 * 24));
    const businessDays = Math.round(daysInRange * 5 / 7);
    const availableHours = businessDays * 10;
    const utilizationPercent = availableHours > 0 ? Math.min(100, (totalBookedHours / availableHours) * 100) : 0;

    // Estimate revenue (average ₹2000 per session as proxy)
    const completedCount = resourceAppointments.filter((a: any) => a.status === 'completed').length;
    const estimatedRevenue = completedCount * 2000;

    return {
      id: resource.id,
      name: resource.resource_name,
      totalSessions: resourceAppointments.length,
      completedSessions: completedCount,
      bookedHours: Math.round(totalBookedHours * 10) / 10,
      availableHours,
      utilizationPercent: Math.round(utilizationPercent * 10) / 10,
      idleHours: Math.round((availableHours - totalBookedHours) * 10) / 10,
      estimatedRevenue,
    };
  });

  const avgUtilization = resourceMetrics.length > 0
    ? Math.round(resourceMetrics.reduce((sum, r) => sum + r.utilizationPercent, 0) / resourceMetrics.length * 10) / 10
    : 0;

  const totalRevenue = resourceMetrics.reduce((sum, r) => sum + r.estimatedRevenue, 0);
  const totalSessions = resourceMetrics.reduce((sum, r) => sum + r.totalSessions, 0);

  const getUtilizationColor = (pct: number) => {
    if (pct >= 70) return 'text-scoring-excellent';
    if (pct >= 50) return 'text-scoring-good';
    if (pct >= 30) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  const chartData = resourceMetrics.map(r => ({
    name: r.name.length > 15 ? r.name.substring(0, 15) + '...' : r.name,
    utilization: r.utilizationPercent,
    sessions: r.totalSessions,
    revenue: r.estimatedRevenue,
  }));

  if (!clinicId) return <div className="text-center py-12 text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Equipment', value: resources.length, sub: 'Active resources', icon: Activity, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'Avg Utilization', value: `${avgUtilization}%`, sub: 'Across all equipment', icon: TrendingUp, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Total Sessions', value: totalSessions, sub: 'In selected period', icon: Clock, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
          { label: 'Est. Revenue', value: `₹${(totalRevenue / 1000).toFixed(0)}K`, sub: 'Estimated earnings', icon: DollarSign, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
            <Card className={cn('border-t-2 overflow-hidden', card.border)}>
              <div className={cn('bg-gradient-to-br p-3', card.gradient)}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.iconBg)}>
                    <card.icon className={cn('h-3.5 w-3.5', card.iconColor)} />
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                </div>
                <p className="text-xl font-bold text-foreground">{card.value}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">{card.sub}</p>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Period Filter */}
      <div className="flex justify-end">
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="current">This Month</SelectItem>
            <SelectItem value="last">Last Month</SelectItem>
            <SelectItem value="quarter">Last 3 Months</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
      ) : (
        <>
          {/* Utilization Chart */}
          {chartData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Equipment Utilization & Sessions</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                    <YAxis yAxisId="left" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                    <YAxis yAxisId="right" orientation="right" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                    <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                    <Legend />
                    <Bar yAxisId="left" dataKey="utilization" name="Utilization %" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar yAxisId="right" dataKey="sessions" name="Sessions" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Equipment Detail Table */}
          <Card>
            <CardHeader>
              <CardTitle>Equipment Performance Detail</CardTitle>
            </CardHeader>
            <CardContent>
              {resourceMetrics.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">No equipment resources found. Add equipment in Resource Setup.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="py-3 px-4 text-left font-semibold">Equipment</th>
                        <th className="py-3 px-4 text-right font-semibold">Sessions</th>
                        <th className="py-3 px-4 text-right font-semibold">Shots</th>
                        <th className="py-3 px-4 text-right font-semibold">Booked Hrs</th>
                        <th className="py-3 px-4 text-right font-semibold">Utilization</th>
                        <th className="py-3 px-4 text-right font-semibold">Est. Revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {resourceMetrics.map((r: any) => {
                        const resource = resources.find((res: any) => res.id === r.id);
                        const shotCap = resource?.total_shot_capacity;
                        const shotsUsed = resource?.shots_used || 0;
                        const shotPct = shotCap ? Math.round((shotsUsed / shotCap) * 100) : null;
                        const isLowShots = resource?.shot_alert_threshold && shotCap && (shotCap - shotsUsed) <= resource.shot_alert_threshold;

                        return (
                          <tr key={r.id} className="border-b hover:bg-muted/30 transition-colors">
                            <td className="py-3 px-4 font-medium">
                              {r.name}
                              {isLowShots && <Badge variant="destructive" className="ml-2 text-[9px] py-0">Low Shots</Badge>}
                            </td>
                            <td className="py-3 px-4 text-right">{r.totalSessions}</td>
                            <td className="py-3 px-4 text-right">
                              {shotCap ? (
                                <span className={cn('text-xs font-medium', isLowShots ? 'text-scoring-poor' : 'text-muted-foreground')}>
                                  {shotsUsed.toLocaleString()} / {shotCap.toLocaleString()}
                                </span>
                              ) : (
                                <span className="text-muted-foreground text-xs">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">{r.bookedHours}h</td>
                            <td className="py-3 px-4 text-right">
                              <span className={`font-bold ${getUtilizationColor(r.utilizationPercent)}`}>
                                {r.utilizationPercent}%
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-medium">₹{r.estimatedRevenue.toLocaleString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
