import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

const db = supabase as any;

/** Super Admin: approve clinic API key requests and manage developer accounts (docs access). */
export default function ApiAccessAdmin() {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');

  const { data: requests = [] } = useQuery({
    queryKey: ['api-key-requests-admin'],
    queryFn: async () => {
      const { data, error } = await db
        .from('api_key_requests')
        .select('id, clinic_id, name, purpose, status, key_prefix, revealed_at, created_at, clinics(name)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: devs = [] } = useQuery({
    queryKey: ['developer-accounts'],
    queryFn: async () => {
      const { data, error } = await db.from('developer_accounts').select('*').order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const review = useMutation({
    mutationFn: async ({ id, approve }: { id: string; approve: boolean }) => {
      const { error } = await db.rpc('review_api_key_request', { p_id: id, p_approve: approve });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      toast.success(v.approve ? 'Key assigned. The clinic admin can reveal it once.' : 'Request rejected');
      qc.invalidateQueries({ queryKey: ['api-key-requests-admin'] });
    },
    onError: (e: any) => toast.error(e.message),
  });

  const addDev = useMutation({
    mutationFn: async () => {
      const { error } = await db.rpc('add_developer_by_email', { p_email: email });
      if (error) throw error;
    },
    onSuccess: () => { setEmail(''); toast.success('Developer added'); qc.invalidateQueries({ queryKey: ['developer-accounts'] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const removeDev = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await db.from('developer_accounts').delete().eq('user_id', userId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['developer-accounts'] }),
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader><CardTitle className="text-heading-sm">Clinic key requests</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {requests.length === 0 && <p className="text-body-sm text-muted-foreground">No requests yet.</p>}
          {requests.map((r: any) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border border-border rounded-md p-3">
              <div>
                <p className="text-body-sm font-medium">{r.clinics?.name || r.clinic_id} — {r.name}</p>
                {r.purpose && <p className="text-body-xs text-muted-foreground">{r.purpose}</p>}
                <p className="text-body-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleString()} {r.key_prefix && `· ${r.key_prefix}`} {r.revealed_at && '· copied by clinic'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{r.status}</Badge>
                {r.status === 'pending' && (
                  <>
                    <Button size="sm" onClick={() => review.mutate({ id: r.id, approve: true })} disabled={review.isPending}>Approve & assign</Button>
                    <Button size="sm" variant="outline" onClick={() => review.mutate({ id: r.id, approve: false })} disabled={review.isPending}>Reject</Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-heading-sm">Developer accounts (API docs access)</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input className="h-10" placeholder="developer@company.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button onClick={() => addDev.mutate()} disabled={!email || addDev.isPending}>Add</Button>
          </div>
          <p className="text-body-xs text-muted-foreground">The person must already have a Medikno login. Super Admins always have access.</p>
          {devs.map((d: any) => (
            <div key={d.user_id} className="flex items-center justify-between border border-border rounded-md p-2">
              <span className="text-body-sm">{d.email || d.user_id}</span>
              <Button size="sm" variant="ghost" onClick={() => removeDev.mutate(d.user_id)}>Remove</Button>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
