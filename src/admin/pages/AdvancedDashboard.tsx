import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, UserCheck, Activity, TrendingUp, Database, Scan, Clock, CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDistanceToNow } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  BarChart, Bar,
} from 'recharts';
import { useTimedQuery, usePageLoadTimer } from '@/lib/perf/useTimedQuery';

const ANALYSIS_COLORS = [
  'hsl(160, 60%, 45%)',  // skin - green
  'hsl(38, 92%, 50%)',   // hair - amber
  'hsl(160, 40%, 55%)',  // targeted skin
  'hsl(38, 70%, 60%)',   // targeted hair
  'hsl(262, 48%, 63%)',  // medicine - purple
  'hsl(217, 91%, 60%)',  // cosmetic - blue
  'hsl(38, 80%, 45%)',   // hair product
];

const statCards = [
  { key: 'totalUsers', label: 'Total Users', icon: Users, color: 'bg-primary', accent: 'from-primary/10 to-primary/5' },
  { key: 'totalDoctors', label: 'Doctors', icon: UserCheck, color: 'bg-category-medicine', accent: 'from-category-medicine/10 to-category-medicine/5' },
  { key: 'totalPatients', label: 'Patients', icon: Users, color: 'bg-category-skin', accent: 'from-category-skin/10 to-category-skin/5' },
  { key: 'totalAnalyses', label: 'Analyses', icon: Scan, color: 'bg-category-cosmetic', accent: 'from-category-cosmetic/10 to-category-cosmetic/5' },
  { key: 'activeSessions', label: 'Active Sessions', icon: TrendingUp, color: 'bg-scoring-average', accent: 'from-scoring-average/10 to-scoring-average/5' },
  { key: 'verifiedDoctors', label: 'Verified Doctors', icon: CheckCircle2, color: 'bg-scoring-excellent', accent: 'from-scoring-excellent/10 to-scoring-excellent/5' },
] as const;

const CustomTooltipStyle = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  padding: '8px 12px',
  fontSize: '12px',
};

interface PlatformAnalytics {
  stats: Record<string, number>;
  breakdown: { name: string; value: number }[];
  userGrowth: { month: string; new: number }[];
  topDoctors: { name: string; patients: number }[];
  recentActivity: { id: string; type: string; created_at: string; user_name: string }[];
}

export default function AdvancedDashboard() {
  // One server-side aggregate call replaces ~20 unfiltered table counts.
  const { data: analytics, isLoading: statsLoading } = useTimedQuery('advanced-dashboard.platform-analytics', {
    queryKey: ['platform-analytics'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_platform_analytics');
      if (error) throw error;
      return data as unknown as PlatformAnalytics;
    },
    staleTime: 30000,
    refetchInterval: 60000,
    refetchOnWindowFocus: false,
  }, 'metrics');

  usePageLoadTimer('Admin Advanced Dashboard', !statsLoading);

  const stats = analytics?.stats;
  const breakdown = analytics?.breakdown;

  const userGrowth = (() => {
    if (!analytics?.userGrowth?.length) return [];
    let cumulative = 0;
    return analytics.userGrowth.map((row) => {
      cumulative += Number(row.new || 0);
      return { month: row.month.slice(2), users: cumulative, new: Number(row.new || 0) };
    });
  })();

  const topDoctors = (analytics?.topDoctors || []).map((d) => ({
    name: (d.name || 'Unknown').split(' ')[0],
    patients: d.patients,
  }));

  const recentActivity = analytics?.recentActivity || [];


  const totalBreakdown = breakdown?.reduce((s, b) => s + b.value, 0) || 0;

  if (statsLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-80 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Stat Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statCards.map((card, i) => (
          <motion.div
            key={card.key}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.3 }}
          >
            <div className={cn(
              'relative overflow-hidden rounded-xl border border-border/50 p-3.5',
              'bg-gradient-to-br', card.accent,
              'hover:shadow-md transition-shadow duration-200'
            )}>
              <div className={cn('absolute top-0 left-0 right-0 h-[2px]', card.color, 'opacity-70')} />
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                  {card.label}
                </p>
                <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', card.color + '/10')}>
                  <card.icon className="w-3.5 h-3.5 text-muted-foreground" />
                </div>
              </div>
              <p className="text-xl font-bold tabular-nums">
                {(stats?.[card.key] ?? 0).toLocaleString()}
              </p>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Row 2: Donut + Area Chart */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Analysis Distribution Donut */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Scan className="h-4 w-4 text-muted-foreground" />
                Analysis Distribution
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4">
                <div className="w-44 h-44 flex-shrink-0 relative">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={breakdown || []}
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={70}
                        paddingAngle={2}
                        dataKey="value"
                        animationDuration={800}
                      >
                        {breakdown?.map((_, idx) => (
                          <Cell key={idx} fill={ANALYSIS_COLORS[idx]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={CustomTooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="text-center">
                      <p className="text-lg font-bold">{totalBreakdown}</p>
                      <p className="text-[10px] text-muted-foreground">Total</p>
                    </div>
                  </div>
                </div>
                <div className="flex-1 space-y-1.5 min-w-0">
                  {breakdown?.map((item, idx) => (
                    <div key={item.name} className="flex items-center gap-2 text-xs">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: ANALYSIS_COLORS[idx] }} />
                      <span className="truncate text-muted-foreground">{item.name}</span>
                      <span className="ml-auto font-medium tabular-nums">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* User Growth */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card className="border-border/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
                User Growth
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={userGrowth || []} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="userGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="month" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip contentStyle={CustomTooltipStyle} />
                    <Area type="monotone" dataKey="users" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#userGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Row 3: Top Doctors + Activity */}
      <div className="grid gap-4 lg:grid-cols-5">
        {/* Top Doctors Bar Chart */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="lg:col-span-2">
          <Card className="border-border/50 h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-muted-foreground" />
                Top Doctors
              </CardTitle>
            </CardHeader>
            <CardContent>
              {topDoctors?.length ? (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topDoctors} layout="vertical" margin={{ top: 0, right: 5, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="doctorGrad" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="hsl(262, 48%, 63%)" stopOpacity={0.8} />
                          <stop offset="100%" stopColor="hsl(262, 48%, 63%)" stopOpacity={0.4} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" horizontal={false} />
                      <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 10 }} width={60} stroke="hsl(var(--muted-foreground))" />
                      <Tooltip contentStyle={CustomTooltipStyle} />
                      <Bar dataKey="patients" fill="url(#doctorGrad)" radius={[0, 4, 4, 0]} barSize={18} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-8">No doctor data</p>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* System Health + Activity */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }} className="lg:col-span-3">
          <Card className="border-border/50 h-full">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Activity className="h-4 w-4 text-muted-foreground" />
                Recent Activity
              </CardTitle>
              <Badge variant="outline" className="text-[10px] font-normal">
                <span className="w-1.5 h-1.5 rounded-full bg-scoring-excellent mr-1 inline-block animate-pulse" />
                Live
              </Badge>
            </CardHeader>
            <CardContent>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {recentActivity?.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/40 transition-colors">
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Scan className="w-3 h-3 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium truncate">{a.user_name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{a.type}</p>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-muted-foreground flex-shrink-0">
                      <Clock className="w-2.5 h-2.5" />
                      {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
                    </div>
                  </div>
                ))}
                {(!recentActivity?.length) && (
                  <p className="text-sm text-muted-foreground text-center py-8">No recent activity</p>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
