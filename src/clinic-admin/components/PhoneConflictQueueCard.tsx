import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';
import { format } from 'date-fns';

interface QueueRow {
  id: string;
  profile_id: string;
  conflicting_profile_id: string;
  attempted_phone: string | null;
  normalized_phone: string | null;
  source: string | null;
  status: string;
  created_at: string;
}

interface ProfileLite { id: string; full_name: string | null; phone: string | null; }

export function PhoneConflictQueueCard({ clinicId }: { clinicId: string | null }) {
  const [rows, setRows] = useState<QueueRow[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ProfileLite>>({});
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!clinicId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profile_conflict_review_queue')
        .select('*')
        .eq('clinic_id', clinicId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      const queueRows = (data ?? []) as QueueRow[];
      setRows(queueRows);

      const ids = Array.from(new Set(queueRows.flatMap(r => [r.profile_id, r.conflicting_profile_id])));
      if (ids.length) {
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, full_name, phone')
          .in('id', ids);
        const map: Record<string, ProfileLite> = {};
        (profs ?? []).forEach((p: any) => { map[p.id] = p; });
        setProfiles(map);
      }
    } catch (err: any) {
      toast.error('Failed to load conflict queue: ' + err.message);
    } finally {
      setLoading(false);
    }
  }, [clinicId]);

  useEffect(() => { load(); }, [load]);

  const dismiss = async (id: string) => {
    const { error } = await supabase
      .from('profile_conflict_review_queue')
      .update({ status: 'kept_separate', resolved_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      toast.error('Failed to dismiss: ' + error.message);
      return;
    }
    toast.success('Marked as kept separate');
    setRows(prev => prev.filter(r => r.id !== id));
  };

  if (!rows.length && !loading) return null;

  return (
    <Card className="border-amber-500/30 bg-amber-500/5">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Phone Conflict Review Queue
              <Badge variant="secondary" className="text-xs">{rows.length}</Badge>
            </CardTitle>
            <CardDescription>
              Phone updates that were blocked because they would have created a duplicate patient identity.
            </CardDescription>
          </div>
          <Button size="sm" variant="ghost" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {rows.map(r => {
          const a = profiles[r.profile_id];
          const b = profiles[r.conflicting_profile_id];
          return (
            <div key={r.id} className="rounded-md border bg-background p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">{r.source ?? 'unknown'}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(r.created_at), 'dd MMM yyyy HH:mm')}
                    </span>
                  </div>
                  <div className="text-foreground">
                    <span className="font-medium">{a?.full_name ?? 'Patient'}</span>
                    <span className="text-muted-foreground"> tried to set phone </span>
                    <span className="font-mono">{r.attempted_phone}</span>
                    <span className="text-muted-foreground"> → collides with </span>
                    <span className="font-medium">{b?.full_name ?? 'Patient'}</span>
                    {b?.phone && <span className="text-muted-foreground font-mono"> ({b.phone})</span>}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => dismiss(r.id)}>
                  <X className="h-3 w-3 mr-1" /> Keep separate
                </Button>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
