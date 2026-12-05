import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Send, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { toast } from 'sonner';

type Filter = 'all' | 'draft' | 'pending_approval' | 'scheduled' | 'published';

const STATUS_STYLES: Record<string, string> = {
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  partially_published: 'bg-amber-50 text-amber-700 border-amber-200',
  publishing: 'bg-blue-50 text-blue-700 border-blue-200',
  pending_approval: 'bg-amber-50 text-amber-700 border-amber-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  draft: '',
  scheduled: 'bg-violet-50 text-violet-700 border-violet-200',
};

const PUBLISHABLE = new Set(['draft', 'approved', 'failed', 'partially_published']);

export default function PostsList({ filter = 'all', emptyText }: { filter?: Filter; emptyText?: string }) {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();

  const { data: posts, isLoading } = useQuery({
    queryKey: ['mkt-studio-posts', clinicId, filter],
    enabled: !!clinicId,
    queryFn: async () => {
      let q = supabase
        .from('mkt_studio_posts')
        .select(
          'id, title, topic, status, platforms, classification, requires_approval, created_at, scheduled_at, failure_reason',
        )
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false })
        .limit(100);
      if (filter !== 'all') q = q.eq('status', filter);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const publishMut = useMutation({
    mutationFn: async (postId: string) => {
      const { data, error } = await supabase.functions.invoke('mkt-studio-publish-post', {
        body: { post_id: postId },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data: any) => {
      if (data?.ok) toast.success('Post published');
      else {
        const failures = Object.entries(data?.results ?? {})
          .filter(([, v]: any) => !v.ok)
          .map(([k, v]: any) => `${k}: ${v.error}`)
          .join(' · ');
        toast.warning('Publish completed with errors', { description: failures });
      }
      queryClient.invalidateQueries({ queryKey: ['mkt-studio-posts', clinicId] });
    },
    onError: (e) =>
      toast.error('Publish failed', { description: e instanceof Error ? e.message : String(e) }),
  });

  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (!posts || posts.length === 0)
    return (
      <Card className="border-dashed">
        <CardContent className="p-10 text-center text-sm text-muted-foreground">
          {emptyText ?? 'No posts yet.'}
        </CardContent>
      </Card>
    );

  return (
    <div className="space-y-2">
      {posts.map((p) => {
        const canPublish = PUBLISHABLE.has(p.status);
        const isPublishing = publishMut.isPending && publishMut.variables === p.id;
        return (
          <Card key={p.id} className="border-border/60">
            <CardContent className="p-4 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium truncate">{p.title || p.topic || 'Untitled post'}</div>
                <div className="text-xs text-muted-foreground mt-1">
                  {formatDistanceToNow(new Date(p.created_at), { addSuffix: true })}
                  {p.scheduled_at &&
                    ` · scheduled ${formatDistanceToNow(new Date(p.scheduled_at), { addSuffix: true })}`}
                </div>
                <div className="flex gap-1 mt-2 flex-wrap">
                  {(p.platforms ?? []).map((pl: string) => (
                    <Badge key={pl} variant="outline" className="text-xs capitalize">
                      {pl}
                    </Badge>
                  ))}
                </div>
                {p.failure_reason && (
                  <div className="text-xs text-red-600 mt-2 line-clamp-2">{p.failure_reason}</div>
                )}
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <Badge variant="outline" className={STATUS_STYLES[p.status] ?? ''}>
                  {p.status.replace(/_/g, ' ')}
                </Badge>
                {p.classification && p.classification !== 'general_wellness' && (
                  <Badge variant="outline" className="text-xs">
                    {p.classification.replace('_', ' ')}
                  </Badge>
                )}
                {canPublish && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => publishMut.mutate(p.id)}
                    disabled={isPublishing}
                  >
                    {isPublishing ? (
                      <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5 mr-1.5" />
                    )}
                    Publish now
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
