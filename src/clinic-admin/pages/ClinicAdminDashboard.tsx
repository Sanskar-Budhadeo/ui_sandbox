import { useEffect, useState, useMemo } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { useClinicSetupStatus } from '../hooks/useClinicSetupStatus';
import { supabase } from '@/integrations/supabase/client';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { format, subDays, isSameDay, startOfDay } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarPicker } from '@/components/ui/calendar';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, PieChart, Pie, Cell, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import {
  Users, Calendar, CreditCard, Package, TrendingUp, AlertCircle,
  IndianRupee, Ticket, Wand2, AlertTriangle, Clock, BarChart3,
  FileText, UserPlus, Activity, ChevronLeft, ChevronRight
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { PremiumGreetingBanner } from '@/components/shared/PremiumGreetingBanner';
import PinnedSegmentsStrip from '../components/segments/PinnedSegmentsStrip';

interface DashboardStats {
  todayPatients: number;
  todayAppointments: number;
  todayRevenue: number;
  pendingInvoices: number;
  lowStockItems: number;
  waitingPatients: number;
}

const DONUT_COLORS = [
  'hsl(var(--primary))',
  'hsl(142 76% 36%)',
  'hsl(38 92% 50%)',
  'hsl(0 84% 60%)',
  'hsl(215 20% 65%)',
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg px-3 py-2 shadow-lg text-sm">
      <p className="font-medium text-foreground">{label}</p>
      {payload.map((entry: any, i: number) => (
        <p key={i} style={{ color: entry.color }} className="text-xs">
          {entry.name}: {entry.name === 'Revenue' ? `₹${entry.value.toLocaleString('en-IN')}` : entry.value}
        </p>
      ))}
    </div>
  );
};

export default function ClinicAdminDashboard() {
  const { clinic, loading: clinicLoading } = useClinic();
  const setupStatus = useClinicSetupStatus(clinic?.id || null);
  const { selectedBranchId } = useBranchFilter();
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentTokens, setRecentTokens] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<{ date: string; revenue: number }[]>([]);
  const [appointmentStatusData, setAppointmentStatusData] = useState<{ name: string; value: number }[]>([]);
  const [tokenFlowData, setTokenFlowData] = useState<{ hour: string; tokens: number }[]>([]);
  const [recentSummary, setRecentSummary] = useState<{ appointments: number; revenue: number; days: number } | null>(null);
  const [loading, setLoading] = useState(true);
  // Dashboard day selector — every "today" figure below is anchored to this
  // date so admins can review any past day, not just the current one.
  const [selectedDate, setSelectedDate] = useState<Date>(() => startOfDay(new Date()));
  const isToday = isSameDay(selectedDate, new Date());
  const selectedDateKey = format(selectedDate, 'yyyy-MM-dd');

  useEffect(() => {
    if (clinic?.id) {
      fetchDashboardData();
      if (!isToday) return;
      const interval = setInterval(fetchDashboardData, 120_000);
      return () => clearInterval(interval);
    }
  }, [clinic?.id, selectedBranchId, selectedDateKey]);

  const fetchDashboardData = async () => {
    if (!clinic?.id) return;
    try {
      const anchor = selectedDate;
      const today = format(anchor, 'yyyy-MM-dd');
      const bf = (q: any) => selectedBranchId ? q.eq('branch_id', selectedBranchId) : q;

      // Existing stat queries
      const [tokensRes, waitingRes, apptRes, paymentsRes, pendingRes, lowStockRes, tokensListRes] = await Promise.all([
        bf(supabase.from('clinic_tokens').select('id', { count: 'exact', head: true }).eq('clinic_id', clinic.id).eq('token_date', today)),
        bf(supabase.from('clinic_tokens').select('id', { count: 'exact', head: true }).eq('clinic_id', clinic.id).eq('token_date', today).eq('status', 'waiting')),
        bf(supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('clinic_id', clinic.id).gte('appointment_date', `${today}T00:00:00`).lt('appointment_date', `${today}T23:59:59`)),
        supabase.from('payments').select('amount').eq('clinic_id', clinic.id).eq('payment_date', today).eq('status', 'completed'),
        bf(supabase.from('invoices').select('id', { count: 'exact', head: true }).eq('clinic_id', clinic.id).in('status', ['issued', 'partially_paid'])),
        supabase.rpc('get_low_stock_count', { p_clinic_id: clinic.id, p_branch_id: selectedBranchId || null }),
        bf(supabase.from('clinic_tokens').select(`id, token_number, token_prefix, status, created_at, patient_id, patient:profiles!clinic_tokens_patient_id_fkey(full_name)`).eq('clinic_id', clinic.id).eq('token_date', today).order('token_number', { ascending: false }).limit(8)),
      ]);

      const todayRevenue = paymentsRes.data?.reduce((s, p) => s + Number(p.amount), 0) || 0;

      setStats({
        todayPatients: tokensRes.count || 0,
        todayAppointments: apptRes.count || 0,
        todayRevenue,
        pendingInvoices: pendingRes.count || 0,
        lowStockItems: (lowStockRes.data as number) || 0,
        waitingPatients: waitingRes.count || 0,
      });
      setRecentTokens(tokensListRes.data || []);

      // Revenue trend (last 7 days)
      const sevenDaysAgo = format(subDays(anchor, 6), 'yyyy-MM-dd');
      const { data: weekPayments } = await supabase
        .from('payments')
        .select('amount, payment_date')
        .eq('clinic_id', clinic.id)
        .eq('status', 'completed')
        .gte('payment_date', sevenDaysAgo)
        .lte('payment_date', today)
        .order('payment_date');

      const revenueMap: Record<string, number> = {};
      for (let i = 6; i >= 0; i--) {
        const d = format(subDays(anchor, i), 'yyyy-MM-dd');
        revenueMap[d] = 0;
      }
      weekPayments?.forEach(p => {
        if (revenueMap[p.payment_date] !== undefined) revenueMap[p.payment_date] += Number(p.amount);
      });

      const weekTotal = Object.values(revenueMap).reduce((s, v) => s + v, 0);

      // If week is all zeros, try last 30 days
      if (weekTotal === 0) {
        const thirtyDaysAgo = format(subDays(anchor, 29), 'yyyy-MM-dd');
        const { data: monthPayments } = await supabase
          .from('payments')
          .select('amount, payment_date')
          .eq('clinic_id', clinic.id)
          .eq('status', 'completed')
          .gte('payment_date', thirtyDaysAgo)
          .lte('payment_date', today)
          .order('payment_date');

        const monthMap: Record<string, number> = {};
        for (let i = 29; i >= 0; i--) {
          const d = format(subDays(anchor, i), 'yyyy-MM-dd');
          monthMap[d] = 0;
        }
        monthPayments?.forEach(p => {
          if (monthMap[p.payment_date] !== undefined) monthMap[p.payment_date] += Number(p.amount);
        });
        setRevenueData(Object.entries(monthMap).map(([date, revenue]) => ({
          date: format(new Date(date + 'T00:00:00'), 'dd MMM'),
          revenue,
        })));
      } else {
        setRevenueData(Object.entries(revenueMap).map(([date, revenue]) => ({
          date: format(new Date(date + 'T00:00:00'), 'EEE'),
          revenue,
        })));
      }

      // Recent activity fallback — last 7 days summary
      const sevenDaysAgoDate = format(subDays(anchor, 6), 'yyyy-MM-dd');
      const [recentApptRes, recentPayRes] = await Promise.all([
        bf(supabase.from('appointments').select('id', { count: 'exact', head: true }).eq('clinic_id', clinic.id).gte('appointment_date', `${sevenDaysAgoDate}T00:00:00`).is('deleted_at', null)),
        supabase.from('payments').select('amount').eq('clinic_id', clinic.id).eq('status', 'completed').gte('payment_date', sevenDaysAgoDate),
      ]);
      const recentRev = recentPayRes.data?.reduce((s, p) => s + Number(p.amount), 0) || 0;
      setRecentSummary({ appointments: recentApptRes.count || 0, revenue: recentRev, days: 7 });

      // Appointment status breakdown (today)
      const { data: todayAppts } = await bf(supabase
        .from('appointments')
        .select('status')
        .eq('clinic_id', clinic.id)
        .gte('appointment_date', `${today}T00:00:00`)
        .lt('appointment_date', `${today}T23:59:59`));

      const statusMap: Record<string, number> = {};
      todayAppts?.forEach(a => {
        statusMap[a.status] = (statusMap[a.status] || 0) + 1;
      });
      setAppointmentStatusData(Object.entries(statusMap).map(([name, value]) => ({
        name: name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        value,
      })));

      // Token flow by hour
      const { data: allTokens } = await bf(supabase
        .from('clinic_tokens')
        .select('created_at')
        .eq('clinic_id', clinic.id)
        .eq('token_date', today));

      const hourMap: Record<string, number> = {};
      for (let h = 8; h <= 20; h++) {
        hourMap[`${h > 12 ? h - 12 : h}${h >= 12 ? 'PM' : 'AM'}`] = 0;
      }
      allTokens?.forEach(t => {
        const h = new Date(t.created_at).getHours();
        const label = `${h > 12 ? h - 12 : h}${h >= 12 ? 'PM' : 'AM'}`;
        if (hourMap[label] !== undefined) hourMap[label]++;
      });
      setTokenFlowData(Object.entries(hourMap).map(([hour, tokens]) => ({ hour, tokens })));

    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const appointmentTotal = useMemo(() => appointmentStatusData.reduce((s, d) => s + d.value, 0), [appointmentStatusData]);

  if (clinicLoading || loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (!clinic) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold mb-2">No Clinic Found</h2>
        <p className="text-muted-foreground">You are not associated with any clinic.</p>
      </div>
    );
  }

  const statCards = [
    { label: isToday ? "Today's Patients" : "Patients", value: stats?.todayPatients || 0, sub: `${stats?.waitingPatients || 0} waiting`, icon: Users, gradient: 'from-category-cosmetic/15 to-category-cosmetic/5', border: 'border-t-category-cosmetic', iconBg: 'bg-category-cosmetic/15', iconColor: 'text-category-cosmetic' },
    { label: 'Revenue', value: `₹${(stats?.todayRevenue || 0).toLocaleString('en-IN')}`, sub: isToday ? 'Collected today' : `Collected ${format(selectedDate, 'dd MMM')}`, icon: IndianRupee, gradient: 'from-scoring-excellent/15 to-scoring-excellent/5', border: 'border-t-scoring-excellent', iconBg: 'bg-scoring-excellent/15', iconColor: 'text-scoring-excellent' },
    { label: 'Appointments', value: stats?.todayAppointments || 0, sub: isToday ? 'Scheduled today' : `Scheduled ${format(selectedDate, 'dd MMM')}`, icon: Calendar, gradient: 'from-scoring-average/15 to-scoring-average/5', border: 'border-t-scoring-average', iconBg: 'bg-scoring-average/15', iconColor: 'text-scoring-average' },
    { label: 'Pending Invoices', value: stats?.pendingInvoices || 0, sub: 'Awaiting payment', icon: CreditCard, gradient: 'from-scoring-poor/15 to-scoring-poor/5', border: 'border-t-scoring-poor', iconBg: 'bg-scoring-poor/15', iconColor: 'text-scoring-poor' },
  ];

  const quickActions = [
    { label: 'Queue', icon: Ticket, href: '/clinic-admin/queue', color: 'text-category-cosmetic' },
    { label: 'Invoice', icon: CreditCard, href: '/clinic-admin/billing', color: 'text-scoring-excellent' },
    { label: 'Inventory', icon: Package, href: '/clinic-admin/inventory-dashboard', color: 'text-scoring-average' },
    { label: 'Reports', icon: TrendingUp, href: '/clinic-admin/reports', color: 'text-category-medicine' },
    { label: 'Patients', icon: UserPlus, href: '/clinic-admin/patients', color: 'text-category-skin' },
    { label: 'Calendar', icon: Calendar, href: '/clinic-admin/appointments', color: 'text-category-hair' },
  ];

  return (
    <div className="space-y-5">
      {/* Premium Greeting Banner */}
      <PremiumGreetingBanner
        userName={clinic.clinic_name || 'Clinic Admin'}
        fullName
        subtitle={`${clinic.clinic_name} · ${format(selectedDate, 'EEE, MMM d, yyyy')}`}
        stats={[
          { label: 'Patients', value: stats?.todayPatients || 0, color: 'text-category-cosmetic' },
          { label: 'Revenue', value: `₹${(stats?.todayRevenue || 0).toLocaleString('en-IN')}`, color: 'text-scoring-excellent' },
          { label: 'Appts', value: stats?.todayAppointments || 0, color: 'text-scoring-average' },
        ]}
      />

      {/* Day selector — applies to every stat and chart on this dashboard */}
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9"
          aria-label="Previous day"
          onClick={() => setSelectedDate(d => subDays(d, 1))}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="h-9 gap-2 font-medium">
              <Calendar className="h-4 w-4" />
              {isToday ? 'Today' : format(selectedDate, 'EEE, dd MMM yyyy')}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <CalendarPicker
              mode="single"
              selected={selectedDate}
              disabled={{ after: new Date() }}
              onSelect={(d) => d && setSelectedDate(startOfDay(d))}
              initialFocus
            />
          </PopoverContent>
        </Popover>
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9"
          aria-label="Next day"
          disabled={isToday}
          onClick={() => setSelectedDate(d => subDays(d, -1))}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
        {!isToday && (
          <Button variant="ghost" size="sm" onClick={() => setSelectedDate(startOfDay(new Date()))}>
            Back to today
          </Button>
        )}
      </div>

      {/* Setup Banner */}
      {!setupStatus.loading && !setupStatus.isComplete && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="py-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1">
                <Wand2 className="h-5 w-5 text-primary" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Setup {setupStatus.completionPercentage}% complete</p>
                  <Progress value={setupStatus.completionPercentage} className="h-1.5 mt-1 max-w-xs" />
                </div>
              </div>
              <Button size="sm" asChild><Link to="/clinic-admin/setup-wizard">Complete</Link></Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pinned Segments */}
      {clinic?.id && <PinnedSegmentsStrip clinicId={clinic.id} />}

      {/* Gradient Stat Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        {statCards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
          >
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

      {/* Alert Badges */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg border border-border/50 bg-card/80 backdrop-blur-sm"
      >
        <span className="text-xs font-medium text-muted-foreground mr-1">Alerts</span>
        <Link to="/clinic-admin/stockout-alerts">
          <Badge variant={stats?.lowStockItems ? 'destructive' : 'secondary'} className="text-[11px] gap-1">
            {(stats?.lowStockItems || 0) > 0 && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
            <Package className="h-3 w-3" /> {stats?.lowStockItems || 0} Low Stock
          </Badge>
        </Link>
        <Link to="/clinic-admin/queue">
          <Badge variant={stats?.waitingPatients ? 'default' : 'secondary'} className="text-[11px] gap-1">
            {(stats?.waitingPatients || 0) > 0 && <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />}
            <Clock className="h-3 w-3" /> {stats?.waitingPatients || 0} Waiting
          </Badge>
        </Link>
        <Link to="/clinic-admin/invoices">
          <Badge variant="outline" className="text-[11px] gap-1">
            <AlertTriangle className="h-3 w-3" /> {stats?.pendingInvoices || 0} Unpaid
          </Badge>
        </Link>
      </motion.div>

      {/* Recent Activity Fallback — show when today is empty */}
      {stats && stats.todayPatients === 0 && stats.todayAppointments === 0 && stats.todayRevenue === 0 && recentSummary && (recentSummary.appointments > 0 || recentSummary.revenue > 0) && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.32 }}>
          <Card className="border-scoring-average/30 bg-scoring-average/5">
            <CardContent className="py-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-scoring-average/15 flex items-center justify-center">
                  <BarChart3 className="h-4 w-4 text-scoring-average" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">No activity today yet — here's your last {recentSummary.days} days</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    <span className="font-medium text-foreground">{recentSummary.appointments}</span> appointments · <span className="font-medium text-foreground">₹{recentSummary.revenue.toLocaleString('en-IN')}</span> revenue
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Charts Row */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Revenue Trend */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-scoring-excellent" />
                Weekly Revenue
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-3">
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={revenueData}>
                  <defs>
                    <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(142 76% 36%)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="hsl(142 76% 36%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                  <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="hsl(142 76% 36%)" fill="url(#revenueGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Appointment Donut */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                Appointment Status
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-3">
              {appointmentStatusData.length === 0 ? (
                <div className="flex items-center justify-center h-[200px] text-sm text-muted-foreground">No appointments today</div>
              ) : (
                <div className="relative">
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={appointmentStatusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {appointmentStatusData.map((_, i) => (
                          <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                      <Legend iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ marginBottom: 24 }}>
                    <div className="text-center">
                      <p className="text-2xl font-bold">{appointmentTotal}</p>
                      <p className="text-[10px] text-muted-foreground">Total</p>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Second Row: Token Flow, Quick Actions, Activity */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Token Flow */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }}>
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Activity className="h-4 w-4 text-scoring-average" />
                Token Flow
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-3">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={tokenFlowData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="hour" tick={{ fontSize: 9 }} stroke="hsl(var(--muted-foreground))" interval={1} />
                  <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="tokens" name="Tokens" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick Actions Grid */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="pb-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {quickActions.map((action) => (
                  <Link key={action.label} to={action.href}>
                    <motion.div
                      whileHover={{ scale: 1.04, y: -2 }}
                      className="flex flex-col items-center gap-1.5 p-2.5 rounded-lg border border-border hover:border-primary/30 hover:bg-muted/50 transition-colors cursor-pointer"
                    >
                      <action.icon className={cn('h-4 w-4', action.color)} />
                      <span className="text-[10px] font-medium text-foreground">{action.label}</span>
                    </motion.div>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Recent Activity */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }}>
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                Recent Tokens
                {recentTokens.length > 0 && (
                  <span className="flex items-center gap-1 text-[10px] text-scoring-excellent font-normal">
                    <span className="w-1.5 h-1.5 rounded-full bg-scoring-excellent animate-pulse" />
                    Live
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-3">
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
                {recentTokens.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">No tokens today</p>
                ) : (
                  recentTokens.map((token) => (
                    <div
                      key={token.id}
                      role={token.patient_id ? 'button' : undefined}
                      tabIndex={token.patient_id ? 0 : undefined}
                      onClick={() => token.patient_id && navigate(`/clinic-admin/patient-profile/${token.patient_id}`)}
                      onKeyDown={(e) => {
                        if (token.patient_id && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          navigate(`/clinic-admin/patient-profile/${token.patient_id}`);
                        }
                      }}
                      className={`flex items-center justify-between py-1.5 px-2 rounded-md bg-muted/40 hover:bg-muted/70 transition-colors ${token.patient_id ? 'cursor-pointer' : ''}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-primary whitespace-nowrap">
                          {token.token_prefix}{token.token_number}
                        </span>
                        <span className="text-xs text-foreground truncate">
                          {token.patient?.full_name || 'Unknown'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="text-[10px] text-muted-foreground">{format(new Date(token.created_at), 'h:mm a')}</span>
                        <Badge variant={
                          token.status === 'waiting' ? 'outline' :
                          token.status === 'in_consultation' ? 'default' : 'secondary'
                        } className="text-[9px] px-1.5 py-0">
                          {token.status === 'in_consultation' ? 'In Consult' : token.status}
                        </Badge>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
