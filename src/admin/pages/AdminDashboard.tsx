import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, UserCheck, BarChart3, Activity, TrendingUp, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useTimedQuery, usePageLoadTimer } from '@/lib/perf/useTimedQuery';

const AdminDashboard = () => {
  // Fetch dashboard metrics
  const { data: metrics, isLoading } = useTimedQuery('admin-dashboard.metrics', {
    queryKey: ['admin-dashboard-metrics'],
    queryFn: async () => {
      const [statsResult, scansResult, reportsResult] = await Promise.all([
        (supabase as any).rpc('get_admin_user_stats'),
        supabase.from('scans').select('id', { count: 'exact', head: true }),
        supabase.from('reports').select('id', { count: 'exact', head: true })
      ]);
      const s = (statsResult.data || {}) as Record<string, number>;

      return {
        totalUsers: s.total || 0,
        totalDoctors: s.doctor_profiles || 0,
        totalScans: scansResult.count || 0,
        totalReports: reportsResult.count || 0
      };
    }
  }, 'metrics');

  const { data: recentActivity } = useTimedQuery('admin-dashboard.recent-activity', {
    queryKey: ['admin-recent-activity'],
    queryFn: async () => {
      const { data } = await supabase
        .from('scans')
        .select(`
          id,
          product_name,
          product_category,
          created_at,
          user_id
        `)
        .order('created_at', { ascending: false })
        .limit(5);

      return data || [];
    }
  }, 'list');

  usePageLoadTimer('Admin Dashboard', !isLoading);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-4 bg-muted rounded w-1/2 mb-2"></div>
                <div className="h-8 bg-muted rounded w-1/3"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    {
      title: 'Total Users',
      value: metrics?.totalUsers || 0,
      icon: Users,
      description: 'Registered users'
    },
    {
      title: 'Total Doctors',
      value: metrics?.totalDoctors || 0,
      icon: UserCheck,
      description: 'Verified doctors'
    },
    {
      title: 'Total Scans',
      value: metrics?.totalScans || 0,
      icon: BarChart3,
      description: 'Product scans performed'
    },
    {
      title: 'Total Reports',
      value: metrics?.totalReports || 0,
      icon: Activity,
      description: 'Analysis reports generated'
    }
  ];

  return (
    <div className="space-y-6">
      <div className="text-sm text-muted-foreground">
        Welcome to MediKnow Admin Panel
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <Card key={stat.title}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {stat.title}
                  </p>
                  <p className="text-2xl font-bold">{stat.value.toLocaleString()}</p>
                </div>
                <stat.icon className="h-8 w-8 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {stat.description}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Activity className="mr-2 h-5 w-5" />
              Recent Activity
            </CardTitle>
            <CardDescription>Latest product scans across the platform</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentActivity?.map((activity) => (
                <div key={activity.id} className="flex items-center justify-between border-b pb-2">
                  <div>
                    <p className="font-medium">{activity.product_name}</p>
                    <p className="text-sm text-muted-foreground">
                      User ID: {activity.user_id} • {activity.product_category}
                    </p>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(activity.created_at).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <TrendingUp className="mr-2 h-5 w-5" />
              Quick Actions
            </CardTitle>
            <CardDescription>Common administrative tasks</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Card className="p-4 hover:bg-muted cursor-pointer transition-colors">
                <div className="text-center">
                  <Users className="h-6 w-6 mx-auto mb-2" />
                  <p className="text-sm">Manage Users</p>
                </div>
              </Card>
              <Card className="p-4 hover:bg-muted cursor-pointer transition-colors">
                <div className="text-center">
                  <UserCheck className="h-6 w-6 mx-auto mb-2" />
                  <p className="text-sm">Verify Doctors</p>
                </div>
              </Card>
              <Card className="p-4 hover:bg-muted cursor-pointer transition-colors">
                <div className="text-center">
                  <BarChart3 className="h-6 w-6 mx-auto mb-2" />
                  <p className="text-sm">View Analytics</p>
                </div>
              </Card>
              <Card className="p-4 hover:bg-muted cursor-pointer transition-colors">
                <div className="text-center">
                  <AlertTriangle className="h-6 w-6 mx-auto mb-2" />
                  <p className="text-sm">System Alerts</p>
                </div>
              </Card>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;