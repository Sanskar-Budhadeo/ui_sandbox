import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Star, TrendingUp, Users, CheckCircle, Clock, ThumbsUp, ThumbsDown, Minus } from 'lucide-react';
import { SurveyAnalytics as SurveyAnalyticsType } from '@/hooks/useSurveyAnalytics';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, LineChart, Line } from 'recharts';

interface SurveyAnalyticsProps {
  analytics: SurveyAnalyticsType;
  loading?: boolean;
}

export const SurveyAnalytics = ({ analytics, loading }: SurveyAnalyticsProps) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  // Calculate NPS categories
  const detractors = analytics.npsDistribution
    .filter(n => n.score <= 6)
    .reduce((sum, n) => sum + n.count, 0);
  const passives = analytics.npsDistribution
    .filter(n => n.score >= 7 && n.score <= 8)
    .reduce((sum, n) => sum + n.count, 0);
  const promoters = analytics.npsDistribution
    .filter(n => n.score >= 9)
    .reduce((sum, n) => sum + n.count, 0);
  const totalNps = detractors + passives + promoters;
  
  const npsScore = totalNps > 0
    ? Math.round(((promoters - detractors) / totalNps) * 100)
    : 0;

  const getRatingColor = (rating: number) => {
    if (rating >= 4.5) return 'text-scoring-excellent';
    if (rating >= 3.5) return 'text-scoring-good';
    if (rating >= 2.5) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  const getNpsColor = (score: number) => {
    if (score >= 50) return 'text-scoring-excellent';
    if (score >= 0) return 'text-scoring-good';
    return 'text-scoring-poor';
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Surveys</p>
                <p className="text-2xl font-bold">{analytics.totalSurveys}</p>
              </div>
              <Users className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Completion Rate</p>
                <p className="text-2xl font-bold">{analytics.completionRate}%</p>
              </div>
              <CheckCircle className="h-8 w-8 text-scoring-good" />
            </div>
            <Progress value={analytics.completionRate} className="mt-2 h-2" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Avg Rating</p>
                <div className="flex items-center gap-2">
                  <p className={`text-2xl font-bold ${getRatingColor(analytics.averageRating)}`}>
                    {analytics.averageRating}
                  </p>
                  <Star className={`h-5 w-5 ${getRatingColor(analytics.averageRating)}`} fill="currentColor" />
                </div>
              </div>
              <div className="flex gap-0.5">
                {[1, 2, 3, 4, 5].map(star => (
                  <Star
                    key={star}
                    className={`h-4 w-4 ${star <= Math.round(analytics.averageRating) ? 'text-scoring-average' : 'text-muted'}`}
                    fill={star <= Math.round(analytics.averageRating) ? 'currentColor' : 'none'}
                  />
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">NPS Score</p>
                <p className={`text-2xl font-bold ${getNpsColor(npsScore)}`}>{npsScore}</p>
              </div>
              <TrendingUp className={`h-8 w-8 ${getNpsColor(npsScore)}`} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Rating Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Rating Distribution</CardTitle>
            <CardDescription>Breakdown of satisfaction ratings</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.ratingDistribution}>
                  <XAxis dataKey="rating" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* NPS Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">NPS Breakdown</CardTitle>
            <CardDescription>Promoters, Passives & Detractors</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 w-28">
                  <ThumbsUp className="h-4 w-4 text-scoring-excellent" />
                  <span className="text-sm">Promoters</span>
                </div>
                <Progress value={totalNps > 0 ? (promoters / totalNps) * 100 : 0} className="flex-1 h-3 [&>div]:bg-scoring-excellent" />
                <span className="text-sm font-medium w-12 text-right">{promoters}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 w-28">
                  <Minus className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Passives</span>
                </div>
                <Progress value={totalNps > 0 ? (passives / totalNps) * 100 : 0} className="flex-1 h-3 [&>div]:bg-muted-foreground" />
                <span className="text-sm font-medium w-12 text-right">{passives}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 w-28">
                  <ThumbsDown className="h-4 w-4 text-scoring-poor" />
                  <span className="text-sm">Detractors</span>
                </div>
                <Progress value={totalNps > 0 ? (detractors / totalNps) * 100 : 0} className="flex-1 h-3 [&>div]:bg-scoring-poor" />
                <span className="text-sm font-medium w-12 text-right">{detractors}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Trend Chart */}
      {analytics.trendData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Satisfaction Trend</CardTitle>
            <CardDescription>Average rating over time</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.trendData}>
                  <XAxis dataKey="date" tickFormatter={(d) => new Date(d).toLocaleDateString('en', { month: 'short', day: 'numeric' })} />
                  <YAxis domain={[0, 5]} />
                  <Tooltip
                    labelFormatter={(d) => new Date(d).toLocaleDateString()}
                    formatter={(value: number, name: string) => [
                      name === 'avgRating' ? value.toFixed(1) : value,
                      name === 'avgRating' ? 'Avg Rating' : 'Completed',
                    ]}
                  />
                  <Line type="monotone" dataKey="avgRating" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pending Surveys */}
      {analytics.pendingSurveys > 0 && (
        <Card className="border-scoring-average/30 bg-scoring-average/5">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-scoring-average" />
              <div>
                <p className="font-medium">{analytics.pendingSurveys} surveys pending</p>
                <p className="text-sm text-muted-foreground">
                  Awaiting patient responses
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
