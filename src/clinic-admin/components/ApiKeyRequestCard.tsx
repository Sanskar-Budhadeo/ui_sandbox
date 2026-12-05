import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { KeyRound, Copy } from 'lucide-react';

const db = supabase as any;

/** Clinic admin: request an API key; once Super Admin assigns it, reveal it exactly once. */
export default function ApiKeyRequestCard({ clinicId }: { clinicId: string | null | undefined }) {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [revealed, setRevealed] = useState<{ id: string; key: string } | null>(null);

  const { data: requests = [] } = useQuery({
    queryKey: ['api-key-requests', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await db
        .from('api_key_requests')
        .select('id, name, purpose, status, key_prefix, revealed_at, created_at')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const request = useMutation({
    mutationFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await db.from('api_key_requests').insert({ clinic_id: clinicId, name, purpose: purpose || null, requested_by: u.user?.id });
      if (error) throw error;
    },
    onSuccess: () => { setName(''); setPurpose(''); toast.success('Request sent to Medikno Super Admin'); qc.invalidateQueries({ queryKey: ['api-key-requests', clinicId] }); },
    onError: (e: any) => toast.error(e.message),
  });

  const reveal = useMutation({
    mutationFn: async (id: string) => {
      const { data, error } = await db.rpc('reveal_api_key_once', { p_id: id });
      if (error) throw error;
      return { id, key: data as string };
    },
    onSuccess: (r) => { setRevealed(r); qc.invalidateQueries({ queryKey: ['api-key-requests', clinicId] }); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader><CardTitle className="text-heading-sm flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" />API key (n8n / WhatsApp)</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2 md:grid-cols-[1fr_2fr_auto]">
          <Input className="h-10" placeholder="Key name, e.g. n8n WhatsApp bot" value={name} onChange={(e) => setName(e.target.value)} />
          <Input className="h-10" placeholder="What will it be used for?" value={purpose} onChange={(e) => setPurpose(e.target.value)} />
          <Button onClick={() => request.mutate()} disabled={!name || !clinicId || request.isPending}>Request key</Button>
        </div>

        {revealed && (
          <Alert>
            <AlertDescription className="space-y-2">
              <p className="text-body-sm font-medium">Copy and save this key now. It will never be shown again.</p>
              <div className="flex gap-2">
                <code className="flex-1 break-all rounded-md bg-muted p-2 text-body-xs">{revealed.key}</code>
                <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(revealed.key); toast.success('Copied'); }}><Copy className="h-4 w-4" /></Button>
              </div>
              <Button size="sm" onClick={() => setRevealed(null)}>I have saved it</Button>
            </AlertDescription>
          </Alert>
        )}

        {requests.map((r: any) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border border-border rounded-md p-3">
            <div>
              <p className="text-body-sm font-medium">{r.name}</p>
              <p className="text-body-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()} {r.key_prefix && `· ${r.key_prefix}…`}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{r.status === 'approved' && r.revealed_at ? 'active' : r.status}</Badge>
              {r.status === 'approved' && !r.revealed_at && (
                <Button size="sm" onClick={() => reveal.mutate(r.id)} disabled={reveal.isPending}>Reveal once</Button>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
