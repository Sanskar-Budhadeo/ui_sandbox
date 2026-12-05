import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Copy, Loader2, Plus, RefreshCw, Send, Trash2 } from 'lucide-react';

const EVENT_TYPES = ['report.ready', 'appointment.updated', 'appointment.cancelled', 'waitlist.offer'];

interface EndpointRow {
  id: string;
  clinic_id: string;
  name: string;
  url: string;
  events: string[];
  signing_secret: string;
  is_active: boolean;
  created_at: string;
}

interface DeliveryRow {
  id: string;
  clinic_id: string;
  event_type: string;
  status: string;
  attempts: number;
  response_status: number | null;
  last_error: string | null;
  delivered_at: string | null;
  next_attempt_at: string;
  created_at: string;
}

interface Props {
  clinics: { id: string; clinic_name: string; clinic_code: string }[];
}

export default function VoiceWebhooksPanel({ clinics }: Props) {
  const [endpoints, setEndpoints] = useState<EndpointRow[]>([]);
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dispatching, setDispatching] = useState(false);

  const [open, setOpen] = useState(false);
  const [clinicId, setClinicId] = useState('');
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [events, setEvents] = useState<string[]>([...EVENT_TYPES.slice(0, 3)]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [{ data: eps }, { data: dels }] = await Promise.all([
      supabase.from('webhook_endpoints').select('*').order('created_at', { ascending: false }),
      supabase.from('webhook_deliveries').select('*').order('created_at', { ascending: false }).limit(100),
    ]);
    setEndpoints((eps as EndpointRow[]) || []);
    setDeliveries((dels as DeliveryRow[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const clinicName = (id: string) => clinics.find((c) => c.id === id)?.clinic_name || id.slice(0, 8);

  const createEndpoint = async () => {
    if (!clinicId || !name.trim() || !/^https:\/\//.test(url.trim())) {
      toast.error('Clinic, name and an https URL are required.');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('webhook_endpoints').insert({
      clinic_id: clinicId,
      name: name.trim(),
      url: url.trim(),
      events,
      is_active: true,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success('Webhook endpoint created');
    setOpen(false);
    setName(''); setUrl('');
    load();
  };

  const toggleActive = async (row: EndpointRow) => {
    const { error } = await supabase
      .from('webhook_endpoints')
      .update({ is_active: !row.is_active })
      .eq('id', row.id);
    if (error) { toast.error(error.message); return; }
    load();
  };

  const remove = async (row: EndpointRow) => {
    const { error } = await supabase.from('webhook_endpoints').delete().eq('id', row.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Endpoint removed');
    load();
  };

  const runDispatcher = async () => {
    setDispatching(true);
    const { data, error } = await supabase.functions.invoke('webhook-dispatcher', { body: {} });
    setDispatching(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Dispatcher ran: ${JSON.stringify(data)}`);
    load();
  };

  const statusVariant = (s: string) =>
    s === 'delivered' ? 'default' : s === 'failed' ? 'destructive' : 'secondary';

  return (
    <div className="space-y-4 pt-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Outbound webhook endpoints</CardTitle>
            <CardDescription>
              Signed with HMAC-SHA256 in the <code>X-Medikno-Signature</code> header. Retries back off up to 6 hours.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={load}>
              <RefreshCw className="mr-2 h-4 w-4" /> Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={runDispatcher} disabled={dispatching}>
              {dispatching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              Drain queue
            </Button>
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> New endpoint
            </Button>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Clinic</th>
                <th className="py-2 pr-3">Name / URL</th>
                <th className="py-2 pr-3">Events</th>
                <th className="py-2 pr-3">Secret</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3" />
              </tr>
            </thead>
            <tbody>
              {endpoints.map((e) => (
                <tr key={e.id} className="border-b last:border-0">
                  <td className="py-2 pr-3">{clinicName(e.clinic_id)}</td>
                  <td className="py-2 pr-3">
                    <div className="font-medium">{e.name}</div>
                    <div className="max-w-[280px] truncate font-mono text-xs text-muted-foreground">{e.url}</div>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex flex-wrap gap-1">
                      {(e.events || []).map((ev) => (
                        <Badge key={ev} variant="outline" className="text-[10px]">{ev}</Badge>
                      ))}
                    </div>
                  </td>
                  <td className="py-2 pr-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(e.signing_secret);
                        toast.success('Signing secret copied');
                      }}
                    >
                      <Copy className="mr-1 h-3 w-3" /> Copy
                    </Button>
                  </td>
                  <td className="py-2 pr-3">
                    <Badge variant={e.is_active ? 'default' : 'secondary'}>{e.is_active ? 'Active' : 'Paused'}</Badge>
                  </td>
                  <td className="py-2 pr-3">
                    <div className="flex gap-1">
                      <Button variant="outline" size="sm" onClick={() => toggleActive(e)}>
                        {e.is_active ? 'Pause' : 'Resume'}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => remove(e)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && endpoints.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-sm text-muted-foreground">No endpoints yet.</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent deliveries</CardTitle>
          <CardDescription>Latest 100 queued events with attempt state.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b text-xs uppercase text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 pr-3">Clinic</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Attempts</th>
                <th className="py-2 pr-3">HTTP</th>
                <th className="py-2 pr-3">Error</th>
                <th className="py-2 pr-3">Created</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((d) => (
                <tr key={d.id} className="border-b last:border-0">
                  <td className="py-2 pr-3 font-mono text-xs">{d.event_type}</td>
                  <td className="py-2 pr-3">{clinicName(d.clinic_id)}</td>
                  <td className="py-2 pr-3"><Badge variant={statusVariant(d.status)}>{d.status}</Badge></td>
                  <td className="py-2 pr-3">{d.attempts}</td>
                  <td className="py-2 pr-3">{d.response_status ?? '—'}</td>
                  <td className="py-2 pr-3 max-w-[220px] truncate text-xs text-muted-foreground">{d.last_error || '—'}</td>
                  <td className="py-2 pr-3 text-xs text-muted-foreground">
                    {new Date(d.created_at).toLocaleString()}
                  </td>
                </tr>
              ))}
              {!loading && deliveries.length === 0 && (
                <tr><td colSpan={7} className="py-8 text-sm text-muted-foreground">No webhook traffic yet.</td></tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New webhook endpoint</DialogTitle>
            <DialogDescription>A signing secret is generated automatically; copy it from the table.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label>Clinic</Label>
              <Select value={clinicId} onValueChange={setClinicId}>
                <SelectTrigger className="h-10"><SelectValue placeholder="Select clinic" /></SelectTrigger>
                <SelectContent>
                  {clinics.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.clinic_name} ({c.clinic_code})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Name</Label>
              <Input className="h-10" value={name} onChange={(e) => setName(e.target.value)} placeholder="Vendor callback (prod)" />
            </div>
            <div className="space-y-1">
              <Label>HTTPS URL</Label>
              <Input className="h-10" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://vendor.example.com/medikno/webhook" />
            </div>
            <div className="space-y-2">
              <Label>Events</Label>
              <div className="grid grid-cols-2 gap-2">
                {EVENT_TYPES.map((ev) => (
                  <label key={ev} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={events.includes(ev)}
                      onCheckedChange={(v) =>
                        setEvents((prev) => (v ? [...prev, ev] : prev.filter((x) => x !== ev)))
                      }
                    />
                    <span className="font-mono text-xs">{ev}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={createEndpoint} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
