import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent } from '@/components/ui/card';
import { Sparkles, Clock, CheckCircle2, Send, AlertCircle, PenSquare, Video } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function MarketingStudioDashboard() {
  const { clinicId } = useClinicAdminAuth();

  const { data: counts } = useQuery({
    queryKey: ['mkt-studio-counts', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const statuses = ['draft', 'pending_approval', 'scheduled', 'published', 'failed'] as const;
      const result: Record<string, number> = {};
      await Promise.all(
        statuses.map(async (s) => {
          const { count } = await supabase
            .from('mkt_studio_posts')
            .select('id', { count: 'exact', head: true })
            .eq('clinic_id', clinicId!)
            .eq('status', s);
          result[s] = count ?? 0;
        }),
      );
      return result;
    },
  });

  const stats = [
    { label: 'Drafts', value: counts?.draft ?? 0, icon: PenSquare, color: 'text-category-cosmetic', bg: 'bg-category-cosmetic-light' },
    { label: 'Pending Approval', value: counts?.pending_approval ?? 0, icon: Clock, color: 'text-scoring-average', bg: 'bg-amber-50' },
    { label: 'Scheduled', value: counts?.scheduled ?? 0, icon: CheckCircle2, color: 'text-category-skin', bg: 'bg-category-skin-light' },
    { label: 'Published', value: counts?.published ?? 0, icon: Send, color: 'text-scoring-excellent', bg: 'bg-emerald-50' },
    { label: 'Failed', value: counts?.failed ?? 0, icon: AlertCircle, color: 'text-scoring-poor', bg: 'bg-red-50' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 grid-cols-2 md:grid-cols-5">
        {stats.map((s) => (
          <Card key={s.label} className="border-border/60">
            <CardContent className="p-4">
              <div className={`inline-flex items-center justify-center h-10 w-10 rounded-lg ${s.bg} mb-3`}>
                <s.icon className={`h-5 w-5 ${s.color}`} />
              </div>
              <div className="text-2xl font-bold">{s.value}</div>
              <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-border/60">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-lg bg-category-cosmetic-light flex items-center justify-center">
                <PenSquare className="h-5 w-5 text-category-cosmetic" />
              </div>
              <h3 className="font-semibold text-lg">Create a social post</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              AI generates the caption, hashtags, platform variants and a branded image. Medical claims are auto-flagged for approval.
            </p>
            <Button asChild>
              <Link to="compose">Start composing</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-lg bg-category-skin-light flex items-center justify-center">
                <Video className="h-5 w-5 text-category-skin" />
              </div>
              <h3 className="font-semibold text-lg">Doctor explainer video</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              Upload a doctor's photo and voice once. Then generate Reels-ready explainer videos for any procedure with HeyGen + Veo b-roll.
            </p>
            <Button asChild variant="outline">
              <Link to="avatar-studio">Open Avatar Studio</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
