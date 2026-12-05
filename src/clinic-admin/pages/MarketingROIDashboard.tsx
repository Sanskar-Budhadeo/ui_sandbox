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
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { DollarSign, TrendingUp, Megaphone, BarChart3 } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { subDays, format, startOfMonth, endOfMonth, eachMonthOfInterval } from 'date-fns';

export default function MarketingROIDashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId, setSelectedBranchId } = useBranchFilter();
  const [dateRange, setDateRange] = useState('90');

  const startDate = subDays(new Date(), parseInt(dateRange)).toISOString();

  // Fetch campaigns with cost
  const { data: campaigns = [] } = useQuery({
    queryKey: ['marketing-roi-campaigns', clinicId, dateRange],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('recall_campaigns')
        .select('*')
        .eq('clinic_id', clinicId)
        .gte('created_at', startDate)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  // Fetch enquiries with UTM + conversion data
  const { data: enquiries = [] } = useQuery({
    queryKey: ['marketing-roi-enquiries', clinicId, selectedBranchId, dateRange],
    queryFn: async () => {
      if (!clinicId) return [];
      let query = supabase
        .from('patient_enquiries')
        .select('*')
        .eq('clinic_id', clinicId)
        .gte('created_at', startDate);
      if (selectedBranchId) query = query.eq('branch_id', selectedBranchId);
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  // Fetch invoices for converted patients to calculate revenue
  const convertedPatientIds = enquiries
    .filter((e: any) => e.converted_patient_id)
    .map((e: any) => e.converted_patient_id);

  const { data: invoices = [] } = useQuery({
    queryKey: ['marketing-roi-invoices', clinicId, convertedPatientIds],
    queryFn: async () => {
      if (convertedPatientIds.length === 0) return [];
      const { data, error } = await supabase
        .from('invoices')
        .select('patient_id, total_amount, created_at')
        .eq('clinic_id', clinicId!)
        .in('patient_id', convertedPatientIds);
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId && convertedPatientIds.length > 0,
  });

  // Revenue per patient
  const patientRevenue: Record<string, number> = {};
  invoices.forEach((inv: any) => {
    patientRevenue[inv.patient_id] = (patientRevenue[inv.patient_id] || 0) + (inv.total_amount || 0);
  });

  // Total campaign cost & revenue
  const totalCost = campaigns.reduce((s: number, c: any) => s + (c.campaign_cost || 0), 0);
  const totalConversions = enquiries.filter((e: any) => e.status === 'converted').length;
  const totalRevenue = Object.values(patientRevenue).reduce((s, v) => s + v, 0);
  const overallROI = totalCost > 0 ? (((totalRevenue - totalCost) / totalCost) * 100).toFixed(1) : '-';
  const costPerLead = enquiries.length > 0 ? (totalCost / enquiries.length).toFixed(0) : '0';

  // Campaign ROI table
  const campaignROI = campaigns.map((c: any) => {
    const tag = c.utm_campaign_tag;
    const linkedEnquiries = tag
      ? enquiries.filter((e: any) => e.utm_campaign === tag)
      : [];
    const linkedConversions = linkedEnquiries.filter((e: any) => e.status === 'converted');
    const linkedRevenue = linkedConversions.reduce((s: number, e: any) => {
      return s + (patientRevenue[e.converted_patient_id] || 0);
    }, 0);
    const roi = c.campaign_cost > 0
      ? (((linkedRevenue - c.campaign_cost) / c.campaign_cost) * 100).toFixed(1)
      : '-';
    return {
      name: c.campaign_name || c.campaign_type,
      cost: c.campaign_cost || 0,
      leads: linkedEnquiries.length,
      conversions: linkedConversions.length,
      revenue: linkedRevenue,
      roi,
    };
  });

  // Channel effectiveness
  const channelMap: Record<string, { leads: number; conversions: number; revenue: number }> = {};
  enquiries.forEach((e: any) => {
    const channel = e.utm_source || e.source || 'direct';
    if (!channelMap[channel]) channelMap[channel] = { leads: 0, conversions: 0, revenue: 0 };
    channelMap[channel].leads++;
    if (e.status === 'converted') {
      channelMap[channel].conversions++;
      channelMap[channel].revenue += patientRevenue[e.converted_patient_id] || 0;
    }
  });
  const channelData = Object.entries(channelMap)
    .map(([channel, data]) => ({ channel, ...data }))
    .sort((a, b) => b.revenue - a.revenue);

  // Monthly trend
  const months = eachMonthOfInterval({
    start: new Date(startDate),
    end: new Date(),
  });
  const monthlyTrend = months.map((m) => {
    const monthStart = startOfMonth(m);
    const monthEnd = endOfMonth(m);
    const monthCost = campaigns
      .filter((c: any) => new Date(c.created_at) >= monthStart && new Date(c.created_at) <= monthEnd)
      .reduce((s: number, c: any) => s + (c.campaign_cost || 0), 0);
    const monthConversions = enquiries.filter((e: any) => {
      const d = new Date(e.created_at);
      return d >= monthStart && d <= monthEnd && e.status === 'converted';
    });
    const monthRevenue = monthConversions.reduce((s: number, e: any) =>
      s + (patientRevenue[e.converted_patient_id] || 0), 0);
    return {
      month: format(m, 'MMM yy'),
      spend: monthCost,
      revenue: monthRevenue,
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Marketing ROI</h1>
          <p className="text-muted-foreground">Campaign spend vs revenue analytics</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
              <SelectItem value="180">Last 6 months</SelectItem>
              <SelectItem value="365">Last year</SelectItem>
            </SelectContent>
          </Select>
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Spend', value: `₹${totalCost.toLocaleString()}`, sub: 'Campaign investment', icon: DollarSign, gradient: 'from-scoring-poor/15 to-scoring-poor/5', border: 'border-t-scoring-poor', iconBg: 'bg-scoring-poor/15', iconColor: 'text-scoring-poor' },
          { label: 'Revenue Generated', value: `₹${totalRevenue.toLocaleString()}`, sub: 'From conversions', icon: TrendingUp, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
          { label: 'Overall ROI', value: `${overallROI}${overallROI !== '-' ? '%' : ''}`, sub: 'Return on investment', icon: BarChart3, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Cost per Lead', value: `₹${costPerLead}`, sub: 'Acquisition cost', icon: Megaphone, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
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

      {/* Monthly Trend */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Spend vs Revenue Trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={monthlyTrend}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" className="text-xs" />
              <YAxis stroke="hsl(var(--muted-foreground))" className="text-xs" />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px'
                }}
                formatter={(value: number) => `₹${value.toLocaleString()}`}
              />
              <Legend />
              <Line type="monotone" dataKey="spend" stroke="#ef4444" name="Marketing Spend" strokeWidth={2} />
              <Line type="monotone" dataKey="revenue" stroke="#10b981" name="Revenue" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Channel Effectiveness */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Channel Effectiveness</CardTitle>
            <CardDescription>Performance by acquisition channel</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={channelData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="channel" stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <YAxis stroke="hsl(var(--muted-foreground))" className="text-xs" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px'
                  }}
                />
                <Legend />
                <Bar dataKey="leads" fill="#3b82f6" name="Leads" radius={[4, 4, 0, 0]} />
                <Bar dataKey="conversions" fill="#10b981" name="Conversions" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Channel Revenue Table */}
        <Card className="card-elevated">
          <CardHeader>
            <CardTitle>Revenue by Channel</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Channel</TableHead>
                  <TableHead className="text-center">Leads</TableHead>
                  <TableHead className="text-center">Converted</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {channelData.map((c) => (
                  <TableRow key={c.channel}>
                    <TableCell className="font-medium capitalize">{c.channel}</TableCell>
                    <TableCell className="text-center">{c.leads}</TableCell>
                    <TableCell className="text-center">{c.conversions}</TableCell>
                    <TableCell className="text-right">₹{c.revenue.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Campaign ROI Table */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle>Campaign Performance</CardTitle>
          <CardDescription>Cost, conversions, and ROI per campaign</CardDescription>
        </CardHeader>
        <CardContent>
          {campaignROI.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No campaigns with cost data yet</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-center">Leads</TableHead>
                  <TableHead className="text-center">Conversions</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">ROI</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {campaignROI.map((c, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-right">₹{c.cost.toLocaleString()}</TableCell>
                    <TableCell className="text-center">{c.leads}</TableCell>
                    <TableCell className="text-center">{c.conversions}</TableCell>
                    <TableCell className="text-right">₹{c.revenue.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={Number(c.roi) > 0 ? 'default' : c.roi === '-' ? 'outline' : 'destructive'}>
                        {c.roi}{c.roi !== '-' ? '%' : 'N/A'}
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
  );
}
