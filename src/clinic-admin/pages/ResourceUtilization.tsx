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
import { Download, Building, Clock, TrendingUp, AlertCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, subDays, startOfMonth, endOfMonth, differenceInMinutes } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

type DateRange = 'week' | 'month' | 'quarter';

interface ResourceMetrics {
  resourceId: string;
  resourceName: string;
  resourceType: string;
  totalBookings: number;
  totalMinutes: number;
  utilizationRate: number;
  avgBookingDuration: number;
  revenue: number;
}

const OPERATING_HOURS_PER_DAY = 9; // 9 AM to 6 PM
const OPERATING_MINUTES_PER_DAY = OPERATING_HOURS_PER_DAY * 60;

export default function ResourceUtilization() {
  const { clinic } = useClinic();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [dateRange, setDateRange] = useState<DateRange>('month');

  const getDateRange = () => {
    const now = new Date();
    switch (dateRange) {
      case 'week':
        return { start: subDays(now, 7), end: now, days: 7 };
      case 'month':
        return { start: startOfMonth(now), end: endOfMonth(now), days: 30 };
      case 'quarter':
        return { start: subDays(now, 90), end: now, days: 90 };
      default:
        return { start: startOfMonth(now), end: endOfMonth(now), days: 30 };
    }
  };

  const { data: resourceMetrics, isLoading } = useQuery({
    queryKey: ['resource-utilization', clinic?.id, dateRange],
    queryFn: async () => {
      if (!clinic?.id) return [];
      const { start, end, days } = getDateRange();
      const totalAvailableMinutes = days * OPERATING_MINUTES_PER_DAY;

      // Get resources
      const { data: resources } = await supabase
        .from('clinic_resources')
        .select('id, resource_name, resource_type')
        .eq('clinic_id', clinic.id)
        .eq('is_available', true);

      // Get appointments with resource bookings
      const { data: appointments } = await supabase
        .from('appointments')
        .select('resource_id, duration_minutes, appointment_date')
        .eq('clinic_id', clinic.id)
        .not('resource_id', 'is', null)
        .gte('appointment_date', start.toISOString())
        .lte('appointment_date', end.toISOString());

      const resourceMap = new Map<string, ResourceMetrics>();

      resources?.forEach(res => {
        resourceMap.set(res.id, {
          resourceId: res.id,
          resourceName: res.resource_name,
          resourceType: res.resource_type,
          totalBookings: 0,
          totalMinutes: 0,
          utilizationRate: 0,
          avgBookingDuration: 0,
          revenue: 0
        });
      });

      appointments?.forEach(apt => {
        if (apt.resource_id && resourceMap.has(apt.resource_id)) {
          const res = resourceMap.get(apt.resource_id)!;
          res.totalBookings++;
          res.totalMinutes += apt.duration_minutes || 30;
        }
      });

      // Calculate utilization rates
      resourceMap.forEach(res => {
        res.utilizationRate = totalAvailableMinutes > 0 
          ? (res.totalMinutes / totalAvailableMinutes) * 100 
          : 0;
        res.avgBookingDuration = res.totalBookings > 0 
          ? res.totalMinutes / res.totalBookings 
          : 0;
      });

      return Array.from(resourceMap.values()).sort((a, b) => b.utilizationRate - a.utilizationRate);
    },
    enabled: !!clinic?.id
  });

  const getUtilizationColor = (rate: number) => {
    if (rate >= 80) return 'hsl(var(--scoring-excellent))';
    if (rate >= 60) return 'hsl(var(--scoring-good))';
    if (rate >= 40) return 'hsl(var(--scoring-average))';
    return 'hsl(var(--scoring-poor))';
  };

  const getUtilizationBadge = (rate: number) => {
    if (rate >= 80) return { label: 'High', variant: 'default' as const };
    if (rate >= 60) return { label: 'Medium', variant: 'secondary' as const };
    if (rate >= 40) return { label: 'Low', variant: 'outline' as const };
    return { label: 'Underutilized', variant: 'destructive' as const };
  };

  const avgUtilization = resourceMetrics?.length 
    ? resourceMetrics.reduce((sum, r) => sum + r.utilizationRate, 0) / resourceMetrics.length 
    : 0;
  const totalBookings = resourceMetrics?.reduce((sum, r) => sum + r.totalBookings, 0) || 0;
  const mostUsed = resourceMetrics?.[0];
  const leastUsed = resourceMetrics?.[resourceMetrics.length - 1];

  const exportToCSV = () => {
    const headers = ['Resource Name', 'Type', 'Bookings', 'Total Hours', 'Utilization %', 'Avg Duration (min)'];
    const rows = resourceMetrics?.map(r => [
      r.resourceName,
      r.resourceType,
      r.totalBookings,
      (r.totalMinutes / 60).toFixed(1),
      r.utilizationRate.toFixed(1),
      r.avgBookingDuration.toFixed(0)
    ]) || [];
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resource-utilization-${format(new Date(), 'yyyy-MM-dd')}.csv`;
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Resources', value: resourceMetrics?.length || 0, sub: 'Active resources', icon: Building, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'Avg Utilization', value: `${avgUtilization.toFixed(1)}%`, sub: 'Across all resources', icon: TrendingUp, gradient: 'from-scoring-good/15 to-scoring-good/5', border: 'border-t-scoring-good', iconBg: 'bg-scoring-good/15', iconColor: 'text-scoring-good' },
          { label: 'Total Bookings', value: totalBookings, sub: 'In selected period', icon: Clock, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Underutilized', value: resourceMetrics?.filter(r => r.utilizationRate < 40).length || 0, sub: 'Below 40% usage', icon: AlertCircle, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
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

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Utilization by Resource</CardTitle>
            <CardDescription>Percentage of available time used</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={resourceMetrics || []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" domain={[0, 100]} unit="%" />
                  <YAxis dataKey="resourceName" type="category" width={120} />
                  <Tooltip formatter={(value: number) => `${value.toFixed(1)}%`} />
                  <Bar dataKey="utilizationRate" radius={4}>
                    {resourceMetrics?.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={getUtilizationColor(entry.utilizationRate)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Usage Insights</CardTitle>
            <CardDescription>Resource optimization recommendations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {mostUsed && (
              <div className="p-4 rounded-lg bg-scoring-excellent/10 border border-scoring-excellent/20">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="h-4 w-4 text-scoring-excellent" />
                  <span className="font-medium text-scoring-excellent">Most Used Resource</span>
                </div>
                <p className="text-foreground font-medium">{mostUsed.resourceName}</p>
                <p className="text-sm text-muted-foreground">
                  {mostUsed.utilizationRate.toFixed(1)}% utilization • {mostUsed.totalBookings} bookings
                </p>
              </div>
            )}
            {leastUsed && leastUsed.utilizationRate < 40 && (
              <div className="p-4 rounded-lg bg-warning/10 border border-warning/20">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="h-4 w-4 text-warning" />
                  <span className="font-medium text-warning">Underutilized Resource</span>
                </div>
                <p className="text-foreground font-medium">{leastUsed.resourceName}</p>
                <p className="text-sm text-muted-foreground">
                  Only {leastUsed.utilizationRate.toFixed(1)}% utilization • Consider reallocation
                </p>
              </div>
            )}
            <div className="p-4 rounded-lg bg-muted">
              <p className="text-sm text-muted-foreground">
                💡 <span className="font-medium">Tip:</span> Resources with less than 40% utilization 
                may indicate scheduling inefficiencies or over-provisioning.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Resource Table */}
      <Card>
        <CardHeader>
          <CardTitle>Resource Details</CardTitle>
          <CardDescription>Detailed utilization breakdown for each resource</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Resource</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Bookings</TableHead>
                <TableHead>Total Hours</TableHead>
                <TableHead>Utilization</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : !resourceMetrics?.length ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No resources found. Add resources in Resource Setup.
                  </TableCell>
                </TableRow>
              ) : (
                resourceMetrics.map((resource) => {
                  const badge = getUtilizationBadge(resource.utilizationRate);
                  return (
                    <TableRow key={resource.resourceId}>
                      <TableCell className="font-medium">{resource.resourceName}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{resource.resourceType}</Badge>
                      </TableCell>
                      <TableCell>{resource.totalBookings}</TableCell>
                      <TableCell>{(resource.totalMinutes / 60).toFixed(1)} hrs</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Progress 
                            value={Math.min(resource.utilizationRate, 100)} 
                            className="w-20 h-2"
                          />
                          <span className="text-sm">{resource.utilizationRate.toFixed(1)}%</span>
                        </div>
                      </TableCell>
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
