import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, TrendingUp, Download, Image, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format, subDays } from 'date-fns';
import { useClinicDoctorIds } from '@/hooks/useClinicDoctorIds';

export default function MarketingAnalytics() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith('/clinic-admin') ? '/clinic-admin' : '/doctor';
  const { doctorIds } = useClinicDoctorIds();

  const { data: analytics } = useQuery({
    queryKey: ['marketing-analytics', doctorIds],
    queryFn: async () => {
      const thirtyDaysAgo = subDays(new Date(), 30);

      const [postsResult, recentResult, treatmentResult] = await Promise.all([
        supabase
          .from('marketing_posts')
          .select('post_status')
          .in('doctor_id', doctorIds),
        supabase
          .from('marketing_posts')
          .select('*')
          .in('doctor_id', doctorIds)
          .gte('created_at', thirtyDaysAgo.toISOString()),
        supabase
          .from('marketing_posts')
          .select('treatment_type')
          .in('doctor_id', doctorIds)
          .not('treatment_type', 'is', null)
      ]);

      const totalPosts = postsResult.data?.length || 0;
      const draftPosts = postsResult.data?.filter(p => p.post_status === 'draft').length || 0;
      const downloadedPosts = postsResult.data?.filter(p => p.post_status === 'downloaded').length || 0;
      const postedPosts = postsResult.data?.filter(p => p.post_status === 'posted').length || 0;
      const recentPosts = recentResult.data?.length || 0;

      // Treatment type breakdown
      const treatmentBreakdown = treatmentResult.data?.reduce((acc: any, post) => {
        const type = post.treatment_type || 'Other';
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {});

      const topTreatments = Object.entries(treatmentBreakdown || {})
        .sort((a: any, b: any) => b[1] - a[1])
        .slice(0, 5);

      return {
        totalPosts,
        draftPosts,
        downloadedPosts,
        postedPosts,
        recentPosts,
        topTreatments
      };
    },
    enabled: doctorIds.length > 0
  });

  return (
    <div className="space-y-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(`${basePath}/marketing`)}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="sr-only">Marketing Analytics</h1>
            <p className="text-sm text-muted-foreground">
              Track your social media marketing performance
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Image className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics?.totalPosts || 0}</p>
                <p className="text-sm text-muted-foreground">Total Posts</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-green-500/10">
                <Download className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics?.downloadedPosts || 0}</p>
                <p className="text-sm text-muted-foreground">Downloaded</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-blue-500/10">
                <TrendingUp className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics?.postedPosts || 0}</p>
                <p className="text-sm text-muted-foreground">Posted</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-orange-500/10">
                <Calendar className="h-6 w-6 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{analytics?.recentPosts || 0}</p>
                <p className="text-sm text-muted-foreground">Last 30 Days</p>
              </div>
            </div>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4">Post Status Breakdown</h3>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Draft</span>
                <div className="flex items-center gap-2">
                  <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-yellow-500"
                      style={{
                        width: `${analytics?.totalPosts ? (analytics.draftPosts / analytics.totalPosts) * 100 : 0}%`
                      }}
                    />
                  </div>
                  <span className="text-sm font-medium w-8 text-right">{analytics?.draftPosts || 0}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Downloaded</span>
                <div className="flex items-center gap-2">
                  <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-green-500"
                      style={{
                        width: `${analytics?.totalPosts ? (analytics.downloadedPosts / analytics.totalPosts) * 100 : 0}%`
                      }}
                    />
                  </div>
                  <span className="text-sm font-medium w-8 text-right">{analytics?.downloadedPosts || 0}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Posted</span>
                <div className="flex items-center gap-2">
                  <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500"
                      style={{
                        width: `${analytics?.totalPosts ? (analytics.postedPosts / analytics.totalPosts) * 100 : 0}%`
                      }}
                    />
                  </div>
                  <span className="text-sm font-medium w-8 text-right">{analytics?.postedPosts || 0}</span>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4">Top Treatment Types</h3>
            <div className="space-y-4">
              {analytics?.topTreatments && analytics.topTreatments.length > 0 ? (
                analytics.topTreatments.map(([treatment, count]: any) => (
                  <div key={treatment} className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground capitalize">{treatment}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary"
                          style={{
                            width: `${analytics.totalPosts ? (count / analytics.totalPosts) * 100 : 0}%`
                          }}
                        />
                      </div>
                      <span className="text-sm font-medium w-8 text-right">{count}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No treatment data available yet
                </p>
              )}
            </div>
          </Card>
        </div>

        <Card className="p-6 bg-gradient-to-br from-primary/5 to-accent/5 border-primary/10">
          <h3 className="text-lg font-semibold mb-2">Performance Insights</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>• Keep creating consistent content to build your social media presence</li>
            <li>• Track which treatment types generate the most engagement</li>
            <li>• Download posts regularly to maintain an active posting schedule</li>
            <li>• Monitor your consent status to ensure you have patient authorization</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
