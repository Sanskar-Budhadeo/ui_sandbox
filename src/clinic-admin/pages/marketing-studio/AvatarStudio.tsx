import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Video, Sparkles, Loader2, RefreshCw, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

interface VideoRow {
  id: string;
  status: string;
  provider: string;
  script: string | null;
  prompt: string | null;
  output_url: string | null;
  thumbnail_url: string | null;
  duration_seconds: number | null;
  error: string | null;
  created_at: string;
  meta: Record<string, unknown> | null;
}

const RATIOS = [
  { id: '9:16', label: 'Reels / Shorts (9:16)' },
  { id: '1:1', label: 'Square (1:1)' },
  { id: '16:9', label: 'Landscape (16:9)' },
];

export default function AvatarStudio() {
  const { clinicId } = useClinicAdminAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'explainer' | 'avatar'>('explainer');

  // Explainer form state
  const [topic, setTopic] = useState('');
  const [procedure, setProcedure] = useState('');
  const [language, setLanguage] = useState('English');
  const [ratio, setRatio] = useState('9:16');

  // Avatar form state
  const [avatarId, setAvatarId] = useState('');
  const [voiceId, setVoiceId] = useState('');
  const [script, setScript] = useState('');

  const { data: videos, refetch } = useQuery({
    queryKey: ['mkt-studio-videos', clinicId],
    enabled: !!clinicId,
    queryFn: async (): Promise<VideoRow[]> => {
      const { data, error } = await supabase
        .from('mkt_studio_videos')
        .select(
          'id, status, provider, script, prompt, output_url, thumbnail_url, duration_seconds, error, created_at, meta',
        )
        .eq('clinic_id', clinicId!)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as VideoRow[];
    },
  });

  // Poll while any video is still processing
  useEffect(() => {
    const hasProcessing = videos?.some((v) => v.status === 'processing' || v.status === 'queued');
    if (!hasProcessing) return;
    const interval = setInterval(async () => {
      await supabase.functions.invoke('mkt-studio-video-status', { body: {} });
      refetch();
    }, 15_000);
    return () => clearInterval(interval);
  }, [videos, refetch]);

  const explainerMut = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('mkt-studio-generate-explainer-video', {
        body: {
          clinic_id: clinicId,
          topic,
          procedure_name: procedure || null,
          language,
          ratio,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: () => {
      toast.success('Video queued', { description: 'HeyGen typically takes 1–3 minutes.' });
      setTopic('');
      setProcedure('');
      queryClient.invalidateQueries({ queryKey: ['mkt-studio-videos', clinicId] });
    },
    onError: (e: any) =>
      toast.error('Could not start video', {
        description: e?.message?.includes('not configured')
          ? 'HeyGen API key not set. Add HEYGEN_API_KEY in project secrets.'
          : e?.message ?? String(e),
      }),
  });

  const avatarMut = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('mkt-studio-generate-avatar-video', {
        body: {
          clinic_id: clinicId,
          avatar_id: avatarId,
          voice_id: voiceId,
          script,
          ratio,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      return data;
    },
    onSuccess: () => {
      toast.success('Avatar video queued');
      setScript('');
      queryClient.invalidateQueries({ queryKey: ['mkt-studio-videos', clinicId] });
    },
    onError: (e: any) =>
      toast.error('Could not start video', { description: e?.message ?? String(e) }),
  });

  return (
    <div className="space-y-6">
      <Card className="border-border/60">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-category-skin-light flex items-center justify-center">
              <Video className="h-5 w-5 text-category-skin" />
            </div>
            <div>
              <CardTitle className="text-lg">AI video studio</CardTitle>
              <p className="text-xs text-muted-foreground">
                Generate explainer videos with a stock avatar, or use a custom doctor avatar. Powered by HeyGen.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={tab} onValueChange={(v) => setTab(v as 'explainer' | 'avatar')}>
            <TabsList>
              <TabsTrigger value="explainer">
                <Sparkles className="h-3.5 w-3.5 mr-1.5" /> Explainer video
              </TabsTrigger>
              <TabsTrigger value="avatar">
                <Video className="h-3.5 w-3.5 mr-1.5" /> Doctor avatar
              </TabsTrigger>
            </TabsList>

            <TabsContent value="explainer" className="space-y-4 pt-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="md:col-span-2">
                  <Label>Topic</Label>
                  <Input
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g. How chemical peels work and what to expect after"
                  />
                </div>
                <div>
                  <Label>Procedure (optional)</Label>
                  <Input
                    value={procedure}
                    onChange={(e) => setProcedure(e.target.value)}
                    placeholder="Glycolic acid peel"
                  />
                </div>
                <div>
                  <Label>Language</Label>
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['English', 'Hindi', 'Marathi', 'Tamil', 'Telugu', 'Spanish', 'Arabic'].map((l) => (
                        <SelectItem key={l} value={l}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Aspect ratio</Label>
                  <Select value={ratio} onValueChange={setRatio}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {RATIOS.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={() => explainerMut.mutate()} disabled={!topic || explainerMut.isPending}>
                {explainerMut.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 mr-2" />
                )}
                Generate explainer video
              </Button>
              <p className="text-xs text-muted-foreground">
                We'll draft a 90–120 word narration with Gemini AI, then render it via HeyGen with a stock avatar.
                Custom doctor avatars are on the “Doctor avatar” tab.
              </p>
            </TabsContent>

            <TabsContent value="avatar" className="space-y-4 pt-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>HeyGen avatar id</Label>
                  <Input
                    value={avatarId}
                    onChange={(e) => setAvatarId(e.target.value)}
                    placeholder="Daisy-inskirt-20220818 or your trained avatar id"
                  />
                </div>
                <div>
                  <Label>HeyGen voice id</Label>
                  <Input
                    value={voiceId}
                    onChange={(e) => setVoiceId(e.target.value)}
                    placeholder="2d5b0e6cf36f460aa7fc47e3eee4ba54"
                  />
                </div>
                <div className="md:col-span-2">
                  <Label>Script</Label>
                  <Textarea
                    value={script}
                    onChange={(e) => setScript(e.target.value)}
                    rows={5}
                    placeholder="Hi, I'm Dr. Mehta. Today I want to talk about retinol — what it does, who it's for…"
                  />
                </div>
                <div>
                  <Label>Aspect ratio</Label>
                  <Select value={ratio} onValueChange={setRatio}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {RATIOS.map((r) => (
                        <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                onClick={() => avatarMut.mutate()}
                disabled={!avatarId || !voiceId || !script || avatarMut.isPending}
              >
                {avatarMut.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Video className="h-4 w-4 mr-2" />
                )}
                Render avatar video
              </Button>
              <p className="text-xs text-muted-foreground">
                Trained doctor avatars take ~15 min to provision in HeyGen the first time. Once trained, the
                avatar id can be reused for every video.
              </p>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent videos</CardTitle>
          <Button size="sm" variant="ghost" onClick={() => refetch()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {!videos || videos.length === 0 ? (
            <p className="text-sm text-muted-foreground">No videos yet.</p>
          ) : (
            videos.map((v) => (
              <div key={v.id} className="flex gap-3 border border-border/60 rounded-md p-3">
                <div className="w-32 aspect-video bg-muted rounded overflow-hidden shrink-0 flex items-center justify-center">
                  {v.thumbnail_url ? (
                    <img src={v.thumbnail_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Video className="h-6 w-6 text-muted-foreground" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={
                        v.status === 'completed'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : v.status === 'failed'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                      }
                    >
                      {v.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(v.created_at), { addSuffix: true })}
                      {v.duration_seconds ? ` · ${v.duration_seconds}s` : ''}
                    </span>
                  </div>
                  <div className="text-sm line-clamp-2">{v.prompt ?? v.script ?? '—'}</div>
                  {v.error && <div className="text-xs text-red-600">{v.error}</div>}
                  {v.output_url && (
                    <a
                      href={v.output_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary hover:underline inline-flex items-center gap-1"
                    >
                      Open video <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
