import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, Activity, TrendingUp, Package, DollarSign, Receipt, AlertCircle, BarChart3 } from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { useQuery } from '@tanstack/react-query';
import { format, subDays, subWeeks, subMonths, startOfWeek, parseISO } from 'date-fns';

const CATEGORY_COLORS = ['hsl(var(--category-skin))', 'hsl(var(--category-hair))', 'hsl(var(--category-cosmetic))', 'hsl(var(--category-medicine))', 'hsl(142 76% 36%)', 'hsl(220 70% 50%)'];

const StatCard = ({ title, value, subtitle, icon: Icon, gradient, index = 0 }: {
  title: string; value: string | number; subtitle?: string; icon: any; gradient: string; index?: number;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: index * 0.1 }}
    className="relative bg-gradient-to-br from-card to-card/50 rounded-xl p-4 border border-border/50 overflow-hidden shadow-sm"
  >
    <div className={`absolute top-0 left-0 right-0 h-0.5 ${gradient}`} />
    <div className="relative flex items-start justify-between gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider truncate">{title}</p>
        <h3 className="text-2xl font-bold text-foreground mb-1">{value}</h3>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 shadow-md ${gradient}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
    </div>
  </motion.div>
);

export function PatientDashboard() {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();

  const { data, isLoading } = useQuery({
    queryKey: ['patient-dashboard', clinicId, selectedBranchId],
    queryFn: async () => {
      if (!clinicId) return null;

      const now = new Date();
      const thirtyDaysAgo = subDays(now, 30).toISOString();
      const sixtyDaysAgo = subDays(now, 60).toISOString();
      const twelveWeeksAgo = subWeeks(now, 12).toISOString();
      const sixMonthsAgo = subMonths(now, 6).toISOString();

      // Fetch registered patients count (real total — not session-based)
      let registeredPatientsQuery = supabase
        .from('clinic_patient_relationships')
        .select('patient_id', { count: 'exact', head: true })
        .eq('clinic_id', clinicId)
        .eq('relationship_status', 'active')
        .is('deleted_at', null);

      // Fetch sessions — scoped to this clinic
      let sessionsQuery = supabase
        .from('patient_scan_sessions')
        .select('patient_id, session_category, session_date, session_status, is_follow_up, follow_up_status, branch_id')
        .eq('clinic_id', clinicId)
        .gte('session_date', twelveWeeksAgo);
      if (selectedBranchId) sessionsQuery = sessionsQuery.eq('branch_id', selectedBranchId);

      // Fetch invoices
      let invoicesQuery = supabase
        .from('invoices')
        .select('total_amount, balance_amount, paid_amount, status, invoice_date, patient_id, branch_id')
        .eq('clinic_id', clinicId)
        .gte('invoice_date', sixMonthsAgo)
        .neq('status', 'cancelled');
      if (selectedBranchId) invoicesQuery = invoicesQuery.eq('branch_id', selectedBranchId);

      // Fetch packages
      let packagesQuery = supabase
        .from('patient_packages')
        .select('patient_id, status, sessions_used, total_sessions, purchase_price')
        .eq('clinic_id', clinicId);

      // Fetch invoice items for top procedures
      let itemsQuery = supabase
        .from('invoice_items')
        .select('item_name, total_amount, invoice_id')
        .limit(500);

      // Fetch at-risk patients (active packages, no recent sessions)
      let atRiskPackagesQuery = supabase
        .from('patient_packages')
        .select('patient_id, status, sessions_used, total_sessions, sessions_remaining')
        .eq('clinic_id', clinicId)
        .eq('status', 'active');

      const [registeredPatientsRes, sessionsRes, invoicesRes, packagesRes, invoiceItemsRes, atRiskPkgRes] = await Promise.all([
        registeredPatientsQuery, sessionsQuery, invoicesQuery, packagesQuery, itemsQuery, atRiskPackagesQuery
      ]);

      const registeredPatientCount = registeredPatientsRes.count ?? 0;
      const sessions = sessionsRes.data || [];
      const invoices = invoicesRes.data || [];
      const packages = packagesRes.data || [];
      const invoiceItems = invoiceItemsRes.data || [];
      const atRiskPackages = atRiskPkgRes.data || [];

      // --- Clinical KPIs ---
      const recentSessions = sessions.filter(s => s.session_date && s.session_date >= thirtyDaysAgo);
      const activePatientIds = new Set(recentSessions.map(s => s.patient_id));
      const allPatientIds = new Set(sessions.map(s => s.patient_id));
      const avgSessionsPerPatient = allPatientIds.size > 0 ? (sessions.length / allPatientIds.size).toFixed(1) : '0';

      const followUpSessions = sessions.filter(s => s.is_follow_up);
      const completedFollowUps = followUpSessions.filter(s => s.session_status === 'completed');
      const followUpCompliance = followUpSessions.length > 0
        ? Math.round((completedFollowUps.length / followUpSessions.length) * 100) : 0;

      const activePlans = packages.filter(p => p.status === 'active').length;

      // --- Business KPIs ---
      const uniqueInvoicePatients = new Set(invoices.map(i => i.patient_id));
      const totalRevenue = invoices.reduce((sum, i) => sum + (i.total_amount || 0), 0);
      const revenuePerPatient = uniqueInvoicePatients.size > 0 ? Math.round(totalRevenue / uniqueInvoicePatients.size) : 0;
      const avgTicketSize = invoices.length > 0 ? Math.round(totalRevenue / invoices.length) : 0;
      const outstandingBalance = invoices.reduce((sum, i) => sum + (i.balance_amount || 0), 0);

      const activePackages = packages.filter(p => p.status === 'active');
      const totalPkgSessions = activePackages.reduce((s, p) => s + (p.total_sessions || 0), 0);
      const usedPkgSessions = activePackages.reduce((s, p) => s + (p.sessions_used || 0), 0);
      const pkgUtilization = totalPkgSessions > 0 ? Math.round((usedPkgSessions / totalPkgSessions) * 100) : 0;

      // --- Session Volume Trend (weekly) ---
      const weeklyMap: Record<string, number> = {};
      for (let i = 11; i >= 0; i--) {
        const weekStart = startOfWeek(subWeeks(now, i));
        weeklyMap[format(weekStart, 'MMM dd')] = 0;
      }
      sessions.forEach(s => {
        if (s.session_date) {
          const weekStart = startOfWeek(parseISO(s.session_date));
          const key = format(weekStart, 'MMM dd');
          if (key in weeklyMap) weeklyMap[key]++;
        }
      });
      const sessionTrend = Object.entries(weeklyMap).map(([week, count]) => ({ week, sessions: count }));

      // --- Session Category Mix ---
      const categoryMap: Record<string, number> = {};
      recentSessions.forEach(s => {
        const cat = s.session_category || 'Other';
        categoryMap[cat] = (categoryMap[cat] || 0) + 1;
      });
      const categoryMix = Object.entries(categoryMap).map(([name, value]) => ({ name, value }));

      // --- Revenue by Month ---
      const monthlyRevenue: Record<string, number> = {};
      for (let i = 5; i >= 0; i--) {
        const m = subMonths(now, i);
        monthlyRevenue[format(m, 'MMM yyyy')] = 0;
      }
      invoices.forEach(inv => {
        if (inv.invoice_date) {
          const key = format(parseISO(inv.invoice_date), 'MMM yyyy');
          if (key in monthlyRevenue) monthlyRevenue[key] += inv.total_amount || 0;
        }
      });
      const revenueByMonth = Object.entries(monthlyRevenue).map(([month, revenue]) => ({ month, revenue: Math.round(revenue) }));

      // --- Top Procedures ---
      const procMap: Record<string, number> = {};
      invoiceItems.forEach(item => {
        procMap[item.item_name] = (procMap[item.item_name] || 0) + (item.total_amount || 0);
      });
      const topProcedures = Object.entries(procMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([name, revenue]) => ({ name: name.length > 20 ? name.slice(0, 20) + '…' : name, revenue: Math.round(revenue) }));

      // --- At-Risk Patients ---
      const atRiskPatientIds = new Set(atRiskPackages.map(p => p.patient_id));
      const recentPatientIds = new Set(sessions.filter(s => s.session_date && s.session_date >= sixtyDaysAgo).map(s => s.patient_id));
      const atRiskIds = [...atRiskPatientIds].filter(id => !recentPatientIds.has(id));

      // Fetch at-risk patient profiles
      let atRiskPatients: any[] = [];
      if (atRiskIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', atRiskIds.slice(0, 20));

        const lastVisitMap: Record<string, string> = {};
        sessions.forEach(s => {
          if (s.session_date && (!lastVisitMap[s.patient_id] || s.session_date > lastVisitMap[s.patient_id])) {
            lastVisitMap[s.patient_id] = s.session_date;
          }
        });

        atRiskPatients = (profiles || []).map(p => {
          const pkg = atRiskPackages.find(pk => pk.patient_id === p.id);
          const inv = invoices.filter(i => i.patient_id === p.id);
          const balance = inv.reduce((sum, i) => sum + (i.balance_amount || 0), 0);
          return {
            id: p.id,
            name: p.full_name || 'Unknown',
            lastVisit: lastVisitMap[p.id] ? format(parseISO(lastVisitMap[p.id]), 'dd MMM yyyy') : 'N/A',
            sessionsRemaining: pkg ? (pkg.sessions_remaining ?? (pkg.total_sessions - (pkg.sessions_used || 0))) : 0,
            outstandingBalance: balance,
          };
        });
      }

      return {
        // Use registered patient count as the primary figure.
        // activePatientIds tracks patients with recent sessions (for context).
        registeredPatients: registeredPatientCount,
        activePatients: activePatientIds.size,
        avgSessionsPerPatient,
        followUpCompliance,
        activePlans,
        revenuePerPatient,
        avgTicketSize,
        outstandingBalance,
        pkgUtilization,
        sessionTrend,
        categoryMix,
        revenueByMonth,
        topProcedures,
        atRiskPatients,
      };
    },
    enabled: !!clinicId,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });

  if (isLoading || !data) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-pulse text-muted-foreground text-sm">Loading dashboard…</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-1">
      {/* Clinical KPIs */}
      <div>
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Clinical Metrics</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Registered Patients" value={data.registeredPatients} subtitle={`${data.activePatients} with sessions (30d)`} icon={Users} gradient="bg-gradient-to-r from-primary to-primary/80" index={0} />
          <StatCard title="Avg Sessions / Patient" value={data.avgSessionsPerPatient} subtitle="Last 12 weeks" icon={Activity} gradient="bg-gradient-to-r from-scoring-good to-scoring-excellent" index={1} />
          <StatCard title="Follow-up Compliance" value={`${data.followUpCompliance}%`} subtitle="Completed vs scheduled" icon={TrendingUp} gradient="bg-gradient-to-r from-scoring-average to-scoring-good" index={2} />
          <StatCard title="Active Treatment Plans" value={data.activePlans} subtitle="Currently running" icon={Package} gradient="bg-gradient-to-r from-category-cosmetic to-primary" index={3} />
        </div>
      </div>

      {/* Business KPIs */}
      <div>
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Business Metrics</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Revenue / Patient" value={`₹${data.revenuePerPatient.toLocaleString()}`} subtitle="Last 6 months" icon={DollarSign} gradient="bg-gradient-to-r from-scoring-excellent to-scoring-good" index={0} />
          <StatCard title="Avg Ticket Size" value={`₹${data.avgTicketSize.toLocaleString()}`} subtitle="Per invoice" icon={Receipt} gradient="bg-gradient-to-r from-category-medicine to-category-cosmetic" index={1} />
          <StatCard title="Outstanding Balance" value={`₹${data.outstandingBalance.toLocaleString()}`} subtitle="Total pending" icon={AlertCircle} gradient="bg-gradient-to-r from-scoring-poor to-scoring-average" index={2} />
          <StatCard title="Package Utilization" value={`${data.pkgUtilization}%`} subtitle="Sessions used vs total" icon={BarChart3} gradient="bg-gradient-to-r from-category-skin to-scoring-good" index={3} />
        </div>
      </div>

      {/* Charts Row 1: Clinical Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="card-elevated">
          <CardHeader><CardTitle className="text-base">Session Volume Trend</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={data.sessionTrend}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="week" className="text-xs" stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} />
                <YAxis className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                <Line type="monotone" dataKey="sessions" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-elevated">
          <CardHeader><CardTitle className="text-base">Session Category Mix</CardTitle></CardHeader>
          <CardContent>
            {data.categoryMix.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={data.categoryMix} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {data.categoryMix.map((_, i) => (
                      <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">No data yet</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Business Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="card-elevated">
          <CardHeader><CardTitle className="text-base">Revenue by Month</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data.revenueByMonth}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="month" className="text-xs" stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 11 }} />
                <YAxis className="text-xs" stroke="hsl(var(--muted-foreground))" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} formatter={(v: number) => [`₹${v.toLocaleString()}`, 'Revenue']} />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="card-elevated">
          <CardHeader><CardTitle className="text-base">Top Procedures by Revenue</CardTitle></CardHeader>
          <CardContent>
            {data.topProcedures.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={data.topProcedures} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis type="number" className="text-xs" stroke="hsl(var(--muted-foreground))" />
                  <YAxis type="category" dataKey="name" className="text-xs" stroke="hsl(var(--muted-foreground))" width={100} tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} formatter={(v: number) => [`₹${v.toLocaleString()}`, 'Revenue']} />
                  <Bar dataKey="revenue" fill="hsl(var(--scoring-good))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[250px] text-muted-foreground text-sm">No data yet</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* At-Risk Patients */}
      <Card className="card-elevated">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-scoring-poor" />
            At-Risk Patients
            <span className="text-xs font-normal text-muted-foreground ml-1">No sessions in 60+ days with active packages</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.atRiskPatients.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient</TableHead>
                  <TableHead>Last Visit</TableHead>
                  <TableHead className="text-right">Sessions Remaining</TableHead>
                  <TableHead className="text-right">Outstanding Balance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.atRiskPatients.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell>{p.lastVisit}</TableCell>
                    <TableCell className="text-right">{p.sessionsRemaining}</TableCell>
                    <TableCell className="text-right">₹{p.outstandingBalance.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-muted-foreground text-sm">No at-risk patients found</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default PatientDashboard;
