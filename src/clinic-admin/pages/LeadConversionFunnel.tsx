import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { TrendingUp, Users, Clock, Target, ArrowDown } from 'lucide-react';
import { format, subDays, differenceInDays } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export default function LeadConversionFunnel() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const [dateRange, setDateRange] = useState('30');

  const startDate = subDays(new Date(), parseInt(dateRange)).toISOString();

  const { data: enquiries = [] } = useQuery({
    queryKey: ['lead-funnel-enquiries', clinicId, selectedBranchId, dateRange],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('patient_enquiries')
        .select('*, clinic_branches(branch_name), profiles!patient_enquiries_assigned_to_fkey(full_name)')
        .eq('clinic_id', clinicId)
        .gte('created_at', startDate)
        .order('created_at', { ascending: false });
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  // Funnel stages
  const totalNew = enquiries.length;
  const contacted = enquiries.filter((e: any) => ['contacted', 'converted', 'closed'].includes(e.status)).length;
  const interested = enquiries.filter((e: any) => e.status === 'contacted' || e.status === 'converted').length;
  const converted = enquiries.filter((e: any) => e.status === 'converted').length;

  const funnelStages = [
    { stage: 'New Leads', count: totalNew, color: 'hsl(var(--primary))' },
    { stage: 'Contacted', count: contacted, color: '#3b82f6' },
    { stage: 'Interested', count: interested, color: '#f59e0b' },
    { stage: 'Converted', count: converted, color: '#10b981' },
  ];

  // Source breakdown
  const sourceMap: Record<string, number> = {};
  enquiries.forEach((e: any) => {
    const src = e.utm_source || e.source || 'unknown';
    sourceMap[src] = (sourceMap[src] || 0) + 1;
  });
  const sourceData = Object.entries(sourceMap)
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);

  // Branch breakdown
  const branchMap: Record<string, { total: number; converted: number; name: string }> = {};
  enquiries.forEach((e: any) => {
    const bName = e.clinic_branches?.branch_name || 'Unassigned';
    if (!branchMap[bName]) branchMap[bName] = { total: 0, converted: 0, name: bName };
    branchMap[bName].total++;
    if (e.status === 'converted') branchMap[bName].converted++;
  });
  const branchData = Object.values(branchMap).sort((a, b) => b.total - a.total);

  // Staff performance
  const staffMap: Record<string, { name: string; total: number; converted: number }> = {};
  enquiries.forEach((e: any) => {
    if (!e.assigned_to) return;
    const name = (e as any).profiles?.full_name || 'Unknown';
    if (!staffMap[e.assigned_to]) staffMap[e.assigned_to] = { name, total: 0, converted: 0 };
    staffMap[e.assigned_to].total++;
    if (e.status === 'converted') staffMap[e.assigned_to].converted++;
  });
  const staffData = Object.values(staffMap).sort((a, b) => b.total - a.total);

  // Time to convert
  const convertedEnquiries = enquiries.filter((e: any) => e.converted_at);
  const avgDaysToConvert = convertedEnquiries.length > 0
    ? Math.round(convertedEnquiries.reduce((sum: number, e: any) => {
        return sum + differenceInDays(new Date(e.converted_at), new Date(e.created_at));
      }, 0) / convertedEnquiries.length)
    : 0;

  const conversionRate = totalNew > 0 ? ((converted / totalNew) * 100).toFixed(1) : '0';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Lead Conversion Funnel</h1>
          <p className="text-muted-foreground">Track enquiry-to-patient conversion pipeline</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="365">Last year</SelectItem>
            </SelectContent>
          </Select>
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Leads', value: totalNew, sub: 'New enquiries', icon: Users, gradient: 'from-primary/15 to-primary/5', border: 'border-t-primary', iconBg: 'bg-primary/15', iconColor: 'text-primary' },
          { label: 'Converted', value: converted, sub: 'Became patients', icon: Target, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
          { label: 'Conversion Rate', value: `${conversionRate}%`, sub: 'Lead to patient', icon: TrendingUp, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Avg. Days to Convert', value: avgDaysToConvert || '-', sub: 'Time to conversion', icon: Clock, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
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

      {/* Funnel Visualization */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Conversion Funnel</CardTitle>
          <CardDescription>Lead progression through stages</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {funnelStages.map((stage, i) => {
              const width = totalNew > 0 ? Math.max((stage.count / totalNew) * 100, 8) : 8;
              const dropoff = i > 0 ? funnelStages[i - 1].count - stage.count : 0;
              const dropoffPct = i > 0 && funnelStages[i - 1].count > 0
                ? ((dropoff / funnelStages[i - 1].count) * 100).toFixed(0)
                : '0';
              return (
                <div key={stage.stage}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium">{stage.stage}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{stage.count}</span>
                      {i > 0 && dropoff > 0 && (
                        <Badge variant="outline" className="text-xs text-scoring-poor">
                          <ArrowDown className="h-3 w-3 mr-0.5" />-{dropoffPct}%
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="h-8 bg-muted rounded-lg overflow-hidden">
                    <div
                      className="h-full rounded-lg transition-all duration-500"
                      style={{ width: `${width}%`, backgroundColor: stage.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Source Breakdown */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Leads by Source</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={sourceData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="source" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <YAxis className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px'
                  }}
                />
                <Bar dataKey="count" fill="hsl(var(--primary))" name="Leads" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Staff Performance */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Staff Performance</CardTitle>
            <CardDescription>Conversion rate per assigned staff member</CardDescription>
          </CardHeader>
          <CardContent>
            {staffData.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No assigned leads yet</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Staff</TableHead>
                    <TableHead className="text-center">Assigned</TableHead>
                    <TableHead className="text-center">Converted</TableHead>
                    <TableHead className="text-center">Rate</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {staffData.map((s) => (
                    <TableRow key={s.name}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell className="text-center">{s.total}</TableCell>
                      <TableCell className="text-center">{s.converted}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={s.total > 0 && (s.converted / s.total) >= 0.5 ? 'default' : 'outline'}>
                          {s.total > 0 ? ((s.converted / s.total) * 100).toFixed(0) : 0}%
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Branch Comparison */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Conversion by Branch</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Branch</TableHead>
                <TableHead className="text-center">Total Leads</TableHead>
                <TableHead className="text-center">Converted</TableHead>
                <TableHead className="text-center">Conversion Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {branchData.map((b) => (
                <TableRow key={b.name}>
                  <TableCell className="font-medium">{b.name}</TableCell>
                  <TableCell className="text-center">{b.total}</TableCell>
                  <TableCell className="text-center">{b.converted}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={b.total > 0 && (b.converted / b.total) >= 0.3 ? 'default' : 'outline'}>
                      {b.total > 0 ? ((b.converted / b.total) * 100).toFixed(1) : 0}%
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
