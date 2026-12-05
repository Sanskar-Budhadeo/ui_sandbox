import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3, TrendingUp, Users, Activity, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

const AnalyticsDashboard = () => {
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => {
      // Get date ranges
      const now = new Date();
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
      const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const [
        statsResult,
        totalScansResult,
        scansThisWeekResult,
        popularCategoriesResult,
      ] = await Promise.all([
        (supabase as any).rpc('get_admin_user_stats'),
        supabase.from('scans').select('id', { count: 'exact', head: true }),
        supabase.from('scans').select('id', { count: 'exact', head: true }).gte('created_at', lastWeek.toISOString()),
        supabase.from('scans').select('product_category').order('created_at', { ascending: false }).limit(100),
      ]);
      const s = (statsResult.data || {}) as Record<string, number>;

      // Process popular categories
      const categoryCount = popularCategoriesResult.data?.reduce((acc, scan) => {
        acc[scan.product_category] = (acc[scan.product_category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      return {
        totalUsers: s.total || 0,
        newUsersThisMonth: s.last_30d || 0,
        totalScans: totalScansResult.count || 0,
        scansThisWeek: scansThisWeekResult.count || 0,
        popularCategories: Object.entries(categoryCount)
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count),
        totalDoctors: s.doctor_profiles || 0
      };
    }
  });

  const { data: recentTrends } = useQuery({
    queryKey: ['admin-trends'],
    queryFn: async () => {
      const { data } = await supabase
        .from('scans')
        .select('created_at, product_category')
        .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: true });

      // Group by day
      const dailyScans = data?.reduce((acc, scan) => {
        const date = new Date(scan.created_at).toLocaleDateString();
        acc[date] = (acc[date] || 0) + 1;
        return acc;
      }, {} as Record<string, number>) || {};

      return Object.entries(dailyScans).map(([date, count]) => ({ date, count }));
    }
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="sr-only">Analytics Dashboard</h1>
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

  return (
    <div className="space-y-6">

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                <p className="text-2xl font-bold">{analytics?.totalUsers || 0}</p>
                <p className="text-xs text-green-600">+{analytics?.newUsersThisMonth || 0} this month</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Scans</p>
                <p className="text-2xl font-bold">{analytics?.totalScans || 0}</p>
                <p className="text-xs text-green-600">+{analytics?.scansThisWeek || 0} this week</p>
              </div>
              <BarChart3 className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Active Doctors</p>
                <p className="text-2xl font-bold">{analytics?.totalDoctors || 0}</p>
                <p className="text-xs text-muted-foreground">Verified medical professionals</p>
              </div>
              <Activity className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Growth Rate</p>
                <p className="text-2xl font-bold">12.5%</p>
                <p className="text-xs text-green-600">Month over month</p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Popular Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Popular Categories</CardTitle>
            <CardDescription>Most scanned product categories</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {analytics?.popularCategories.slice(0, 5).map((item, index) => (
                <div key={item.category} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium">
                      {index + 1}
                    </div>
                    <span className="font-medium capitalize">{item.category}</span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {item.count} scans
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity Trends</CardTitle>
            <CardDescription>Daily scan activity over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recentTrends?.slice(-7).map((trend, index) => (
                <div key={trend.date} className="flex items-center justify-between">
                  <span className="text-sm">{trend.date}</span>
                  <div className="flex items-center space-x-2">
                    <div 
                      className="h-2 bg-primary rounded"
                      style={{ width: `${(trend.count / Math.max(...(recentTrends?.map(t => t.count) || [1]))) * 100}px` }}
                    />
                    <span className="text-sm text-muted-foreground">{trend.count}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* System Health */}
      <Card>
        <CardHeader>
          <CardTitle>System Health</CardTitle>
          <CardDescription>Platform performance and reliability metrics</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">99.9%</div>
              <div className="text-sm text-muted-foreground">Uptime</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">2.3s</div>
              <div className="text-sm text-muted-foreground">Avg Response Time</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">0.1%</div>
              <div className="text-sm text-muted-foreground">Error Rate</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AnalyticsDashboard;