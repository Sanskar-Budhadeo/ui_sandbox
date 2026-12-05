import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { Trophy, TrendingUp, TrendingDown, Minus, Loader2, Users, Calendar, IndianRupee, Star } from 'lucide-react';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend } from 'recharts';

interface BranchRank {
  branch_id: string;
  branch_name: string;
  branch_code: string;
  revenue: number;
  appointments: number;
  patients: number;
  avg_ticket: number;
  completion_rate: number;
  rank: number;
}

const MEDALS = ['🥇', '🥈', '🥉'];

export default function BranchRankingDashboard() {
  const { clinic } = useClinic();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [rankings, setRankings] = useState<BranchRank[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState('month');
  const [sortBy, setSortBy] = useState<'revenue' | 'appointments' | 'patients' | 'avg_ticket'>('revenue');

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="week">This Week</SelectItem>
            <SelectItem value="month">This Month</SelectItem>
            <SelectItem value="last30">Last 30 Days</SelectItem>
            <SelectItem value="quarter">This Quarter</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
          <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="revenue">By Revenue</SelectItem>
            <SelectItem value="appointments">By Appointments</SelectItem>
            <SelectItem value="patients">By Patients</SelectItem>
            <SelectItem value="avg_ticket">By Avg Ticket</SelectItem>
          </SelectContent>
        </Select>
      </div>
    );
    return () => clearActions();
  }, [period, sortBy, setActions, clearActions]);

  useEffect(() => {
    if (clinic?.id) fetchRankings();
  }, [clinic?.id, period, sortBy]);

  const getDateRange = () => {
    const now = new Date();
    switch (period) {
      case 'week': return { start: subDays(now, 7), end: now };
      case 'month': return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'last30': return { start: subDays(now, 30), end: now };
      case 'quarter': return { start: subDays(now, 90), end: now };
      default: return { start: startOfMonth(now), end: now };
    }
  };

  const fetchRankings = async () => {
    if (!clinic?.id) return;
    setLoading(true);
    const { start, end } = getDateRange();
    try {
      // Fetch branches
      const { data: branches } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true);

      if (!branches?.length) { setRankings([]); setLoading(false); return; }

      // Fetch invoices per branch
      const { data: invoices } = await supabase
        .from('invoices')
        .select('branch_id, total_amount, patient_id')
        .eq('clinic_id', clinic.id)
        .eq('status', 'paid')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString());

      // Fetch appointments per branch
      const { data: appointments } = await supabase
        .from('appointments')
        .select('branch_id, status')
        .eq('clinic_id', clinic.id)
        .gte('appointment_date', start.toISOString())
        .lte('appointment_date', end.toISOString())
        .is('deleted_at', null);

      const branchData: BranchRank[] = branches.map(branch => {
        const branchInvoices = (invoices || []).filter(i => i.branch_id === branch.id);
        const branchAppts = (appointments || []).filter(a => a.branch_id === branch.id);
        const revenue = branchInvoices.reduce((s, i) => s + (i.total_amount || 0), 0);
        const uniquePatients = new Set(branchInvoices.map(i => i.patient_id).filter(Boolean)).size;
        const completed = branchAppts.filter(a => ['completed', 'complete_service'].includes(a.status)).length;
        const totalAppts = branchAppts.length;

        return {
          branch_id: branch.id,
          branch_name: branch.branch_name,
          branch_code: branch.branch_code,
          revenue,
          appointments: totalAppts,
          patients: uniquePatients,
          avg_ticket: uniquePatients > 0 ? Math.round(revenue / uniquePatients) : 0,
          completion_rate: totalAppts > 0 ? Math.round((completed / totalAppts) * 100) : 0,
          rank: 0,
        };
      });

      // Sort and assign ranks
      branchData.sort((a, b) => b[sortBy] - a[sortBy]);
      branchData.forEach((b, i) => b.rank = i + 1);
      setRankings(branchData);
    } catch (err) {
      console.error('Error fetching rankings:', err);
    } finally {
      setLoading(false);
    }
  };

  const topBranch = rankings[0];
  const totalRevenue = rankings.reduce((s, r) => s + r.revenue, 0);

  const chartData = rankings.map(r => ({
    name: r.branch_code,
    Revenue: r.revenue,
    Appointments: r.appointments,
    Patients: r.patients,
  }));

  const radarData = rankings.length > 0 ? [
    { metric: 'Revenue', ...Object.fromEntries(rankings.map(r => [r.branch_code, totalRevenue > 0 ? Math.round((r.revenue / totalRevenue) * 100) : 0])) },
    { metric: 'Appointments', ...Object.fromEntries(rankings.map(r => [r.branch_code, r.appointments])) },
    { metric: 'Patients', ...Object.fromEntries(rankings.map(r => [r.branch_code, r.patients])) },
    { metric: 'Avg Ticket', ...Object.fromEntries(rankings.map(r => [r.branch_code, Math.round(r.avg_ticket / 100)])) },
    { metric: 'Completion %', ...Object.fromEntries(rankings.map(r => [r.branch_code, r.completion_rate])) },
  ] : [];

  const COLORS = ['hsl(var(--primary))', '#3b82f6', '#10b981', '#f59e0b', '#ef4444'];

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Revenue', value: `₹${totalRevenue.toLocaleString('en-IN')}`, sub: 'Across all branches', icon: IndianRupee, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
          { label: 'Total Appointments', value: rankings.reduce((s, r) => s + r.appointments, 0), sub: 'All branches combined', icon: Calendar, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
          { label: 'Total Patients', value: rankings.reduce((s, r) => s + r.patients, 0), sub: 'Unique patients served', icon: Users, gradient: 'from-category-medicine/15 to-category-medicine/5', border: 'border-t-category-medicine', iconBg: 'bg-category-medicine/15', iconColor: 'text-category-medicine' },
          { label: 'Avg Ticket', value: `₹${rankings.length > 0 ? Math.round(rankings.reduce((s, r) => s + r.avg_ticket, 0) / rankings.length).toLocaleString('en-IN') : 0}`, sub: 'Per patient average', icon: TrendingUp, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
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

      {/* Top Performer Card */}
      {topBranch && (
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-6">
            <div className="flex items-center gap-4">
              <div className="text-4xl">🏆</div>
              <div>
                <div className="text-sm text-muted-foreground">Top Performing Branch</div>
                <div className="text-xl font-bold">{topBranch.branch_name}</div>
                <div className="text-sm text-muted-foreground">₹{topBranch.revenue.toLocaleString('en-IN')} revenue · {topBranch.appointments} appointments · {topBranch.patients} patients</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rankings Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Trophy className="h-5 w-5 text-amber-500" />Branch Rankings</CardTitle>
          <CardDescription>Sorted by {sortBy.replace('_', ' ')} for the selected period</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[60px]">Rank</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead className="text-right">Revenue (₹)</TableHead>
                <TableHead className="text-right">Appointments</TableHead>
                <TableHead className="text-right">Patients</TableHead>
                <TableHead className="text-right">Avg Ticket (₹)</TableHead>
                <TableHead className="text-right">Completion %</TableHead>
                <TableHead className="text-right">Revenue Share</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rankings.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No branch data available</TableCell></TableRow>
              ) : rankings.map(r => (
                <TableRow key={r.branch_id} className={r.rank === 1 ? 'bg-primary/5' : ''}>
                  <TableCell className="text-center text-lg">{MEDALS[r.rank - 1] || `#${r.rank}`}</TableCell>
                  <TableCell>
                    <div className="font-medium">{r.branch_name}</div>
                    <Badge variant="outline" className="text-[10px]">{r.branch_code}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium">₹{r.revenue.toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right font-mono">{r.appointments}</TableCell>
                  <TableCell className="text-right font-mono">{r.patients}</TableCell>
                  <TableCell className="text-right font-mono">₹{r.avg_ticket.toLocaleString('en-IN')}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant={r.completion_rate >= 80 ? 'default' : r.completion_rate >= 60 ? 'secondary' : 'destructive'}>
                      {r.completion_rate}%
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">
                    {totalRevenue > 0 ? `${Math.round((r.revenue / totalRevenue) * 100)}%` : '0%'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-base">Revenue Comparison</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(val: number) => `₹${val.toLocaleString('en-IN')}`} />
                <Bar dataKey="Revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {rankings.length > 1 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Branch Performance Radar</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="metric" className="text-xs" />
                  <PolarRadiusAxis />
                  {rankings.map((r, i) => (
                    <Radar key={r.branch_id} name={r.branch_code} dataKey={r.branch_code} stroke={COLORS[i % COLORS.length]} fill={COLORS[i % COLORS.length]} fillOpacity={0.15} />
                  ))}
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
