import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MetricCard } from '@/components/admin/MetricCard';
import { AnalyticsChart } from '@/components/admin/AnalyticsChart';
import { Users, Activity, Stethoscope, FileText, TrendingUp, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useTimedQuery, usePageLoadTimer } from '@/lib/perf/useTimedQuery';

interface PlatformAnalytics {
  stats: Record<string, number>;
  analysesByType: Record<string, number>;
  scanCategories: { name: string; value: number }[];
  trends: { day: string; analyses: number; scans: number }[];
}

const EnhancedAnalyticsDashboard = () => {
  // Single server-side aggregate replaces five full-table reads.
  const { data: analytics, isLoading } = useTimedQuery('enhanced-analytics.platform-analytics', {
    queryKey: ['platform-analytics'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_platform_analytics');
      if (error) throw error;
      return data as unknown as PlatformAnalytics;
    },
    staleTime: 30000,
    refetchOnWindowFocus: false,
  });

  const s = analytics?.stats;

  const userMetrics = s
    ? { total: s.totalUsers, doctors: s.totalDoctors, patients: s.patientProfiles, newUsers: s.newUsers30d }
    : undefined;

  const analysisMetrics = s
    ? {
        total: s.totalAnalyses,
        byType: analytics?.analysesByType || {},
        successRate: s.totalAnalyses > 0 ? Math.round((s.completedAnalyses / s.totalAnalyses) * 100) : 0,
      }
    : undefined;

  const relationshipMetrics = s
    ? {
        active: s.activeRelationships,
        avgPatientsPerDoctor: s.distinctActiveDoctors > 0
          ? Math.round(s.activeRelationships / s.distinctActiveDoctors)
          : 0,
      }
    : undefined;

  const trendData = (analytics?.trends || []).map((t) => ({
    date: new Date(t.day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    analyses: Number(t.analyses || 0),
    scans: Number(t.scans || 0),
  }));

  const categoryData = (analytics?.scanCategories || []).map((c) => ({
    name: c.name.charAt(0).toUpperCase() + c.name.slice(1),
    value: Number(c.value || 0),
  }));


  

  usePageLoadTimer('Admin Analytics Dashboard', !isLoading);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Overview Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Total Users"
          value={userMetrics?.total || 0}
          description={`${userMetrics?.newUsers || 0} new in last 30 days`}
          icon={Users}
          trend={{
            value: userMetrics?.newUsers || 0,
            isPositive: true,
          }}
        />
        <MetricCard
          title="Total Analyses"
          value={analysisMetrics?.total || 0}
          description={`${analysisMetrics?.successRate || 0}% success rate`}
          icon={Activity}
        />
        <MetricCard
          title="Active Doctors"
          value={userMetrics?.doctors || 0}
          description={`Avg ${relationshipMetrics?.avgPatientsPerDoctor || 0} patients each`}
          icon={Stethoscope}
        />
        <MetricCard
          title="Doctor-Patient Relations"
          value={relationshipMetrics?.active || 0}
          description="Active relationships"
          icon={FileText}
        />
      </div>

      <Tabs defaultValue="trends" className="space-y-4">
        <TabsList>
          <TabsTrigger value="trends">Trends</TabsTrigger>
          <TabsTrigger value="distribution">Distribution</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="trends" className="space-y-4">
          <AnalyticsChart
            title="Activity Trends (Last 7 Days)"
            description="Daily analyses and scans"
            data={trendData || []}
            type="line"
            dataKeys={[
              { key: 'analyses', color: 'hsl(var(--category-medicine))', name: 'Analyses' },
              { key: 'scans', color: 'hsl(var(--category-cosmetic))', name: 'Scans' },
            ]}
            xAxisKey="date"
          />
        </TabsContent>

        <TabsContent value="distribution" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle>Analysis by Type</CardTitle>
                <CardDescription>Distribution across analysis categories</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analysisMetrics?.byType && Object.entries(analysisMetrics.byType).map(([type, count]) => (
                    <div key={type} className="flex items-center justify-between">
                      <span className="text-sm font-medium capitalize">{type.replace('_', ' ')}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-muted rounded-full h-2">
                          <div 
                            className="bg-primary h-2 rounded-full" 
                            style={{ 
                              width: `${((count as number) / (analysisMetrics?.total || 1)) * 100}%` 
                            }}
                          />
                        </div>
                        <span className="text-sm text-muted-foreground w-12 text-right">{count}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="card-elevated">
              <CardHeader>
                <CardTitle>Product Categories</CardTitle>
                <CardDescription>Scans by product type</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {categoryData?.map((category) => (
                    <div key={category.name} className="flex items-center justify-between">
                      <span className="text-sm font-medium">{category.name}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-24 bg-muted rounded-full h-2">
                          <div 
                            className="bg-category-cosmetic h-2 rounded-full" 
                            style={{ 
                              width: `${(category.value / (categoryData.reduce((a, b) => a + b.value, 0) || 1)) * 100}%` 
                            }}
                          />
                        </div>
                        <span className="text-sm text-muted-foreground w-12 text-right">{category.value}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="insights" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="card-elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-scoring-good" />
                  Growth Insights
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    {userMetrics?.newUsers || 0} new users joined in the last 30 days
                  </AlertDescription>
                </Alert>
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Average success rate for analyses: {analysisMetrics?.successRate || 0}%
                  </AlertDescription>
                </Alert>
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Each doctor manages an average of {relationshipMetrics?.avgPatientsPerDoctor || 0} patients
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>

            <Card className="card-elevated">
              <CardHeader>
                <CardTitle>User Breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <div className="flex justify-between mb-2">
                    <span className="text-sm font-medium">Doctors</span>
                    <span className="text-sm text-muted-foreground">
                      {userMetrics?.doctors || 0} ({((userMetrics?.doctors || 0) / (userMetrics?.total || 1) * 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2">
                    <div 
                      className="bg-category-medicine h-2 rounded-full" 
                      style={{ width: `${((userMetrics?.doctors || 0) / (userMetrics?.total || 1)) * 100}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-2">
                    <span className="text-sm font-medium">Individual Users</span>
                    <span className="text-sm text-muted-foreground">
                      {userMetrics?.patients || 0} ({((userMetrics?.patients || 0) / (userMetrics?.total || 1) * 100).toFixed(1)}%)
                    </span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-2">
                    <div 
                      className="bg-category-cosmetic h-2 rounded-full" 
                      style={{ width: `${((userMetrics?.patients || 0) / (userMetrics?.total || 1)) * 100}%` }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default EnhancedAnalyticsDashboard;
