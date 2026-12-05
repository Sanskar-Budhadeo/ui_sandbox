import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { QrCode, RefreshCw, Plus, Wrench } from 'lucide-react';
import { toast } from 'sonner';

export async function clinicPartnerAction(clinicId: string, action: string, extra: Record<string, unknown> = {}) {
  const { data, error } = await invokeWhatsApp('green-api-partner-manager', { body: { ...extra, action, clinic_id: clinicId } });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      try { message = (await error.context.json()).error || message; } catch { /* retain original */ }
    }
    throw new Error(message);
  }
  if (data?.error || data?.type === 'error') throw new Error(data.error || data.message);
  return data;
}

export function ClinicConnectionPanel({ clinicId, admin = false }: { clinicId: string; admin?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);
  const connection = useQuery({
    queryKey: ['whatsapp-clinic-connection', clinicId],
    queryFn: () => clinicPartnerAction(clinicId, 'diagnose_webhook'), retry: false,
  });
  async function run(action: string) {
    if (action === 'provision_instance' && !window.confirm('Create a paid WhatsApp instance for this clinic? Partner charges may apply.')) return;
    setBusy(true);
    try {
      const result = await clinicPartnerAction(clinicId, action, { tariff: 'standard', plan_type: 'standard', voice_calls_requested: false });
      if (action === 'get_qr') {
        if (result.type === 'qrCode' && result.message) setQr(result.message.startsWith('data:') ? result.message : `data:image/png;base64,${result.message}`);
        else if (result.type === 'alreadyLogged') { setQr(null); toast.success('Phone is already paired'); }
        else throw new Error('No pairing code returned. Please refresh and try again.');
      } else {
        if (action === 'request_instance') setRequested(true);
        toast.success(action === 'request_instance' ? 'Setup requested from Super Admin' : action === 'repair_webhook' ? 'Message connection repaired' : 'WhatsApp instance created');
      }
      await connection.refetch();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Connection action failed'); }
    finally { setBusy(false); }
  }
  return <section className="space-y-5 py-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">WhatsApp connection</h2>
      <Badge variant={connection.data?.healthy ? 'default' : 'secondary'}>{connection.isPending ? 'Checking…' : connection.isError ? 'Unavailable' : connection.data?.state || 'Not paired'}</Badge>
    </div>
    {connection.isError && <p role="alert" className="break-words text-sm text-destructive">{connection.error.message}</p>}
    {connection.data && <dl className="grid gap-4 border-y border-border py-4 sm:grid-cols-3">
      <div><dt className="text-sm text-muted-foreground">Phone pairing</dt><dd>{connection.data.phone_authorized ? 'Paired' : 'Not paired'}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Incoming messages</dt><dd>{connection.data.incoming_enabled ? 'Enabled' : 'Disabled'}</dd></div>
      <div><dt className="text-sm text-muted-foreground">Message connection</dt><dd>{connection.data.healthy ? 'Healthy' : 'Needs attention'}</dd></div>
    </dl>}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" disabled={busy} onClick={() => void run('get_qr')}><QrCode className="mr-2 h-4 w-4"/>Pair / refresh QR</Button>
      <Button variant="outline" disabled={busy || connection.isFetching} onClick={() => { setQr(null); void connection.refetch(); }}><RefreshCw className="mr-2 h-4 w-4"/>Check connection</Button>
      <Button variant="outline" disabled={busy} onClick={() => void run('repair_webhook')}><Wrench className="mr-2 h-4 w-4"/>Repair connection</Button>
      {admin ? <Button disabled={busy} onClick={() => void run('provision_instance')}><Plus className="mr-2 h-4 w-4"/>Create instance</Button> : <Button disabled={busy || requested} onClick={() => void run('request_instance')}>{requested ? 'Setup requested' : 'Request WhatsApp setup'}</Button>}
    </div>
    {qr && <img src={qr} alt="Clinic WhatsApp pairing QR code" className="h-64 w-64 max-w-full rounded-md border border-border object-contain"/>}
  </section>;
}