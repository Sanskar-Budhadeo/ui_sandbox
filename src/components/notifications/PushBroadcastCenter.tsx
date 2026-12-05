import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Bell, Send, Users, Download, Eye, Loader2, FileBarChart, Volume2, Play } from 'lucide-react';
import {
  playFirebaseNotificationSound,
  playWhatsAppMessageSound,
  playInternalChatMessageSound,
  playReminderDueSound,
  playUrgentAlertSound,
  unlockAudio,
} from '@/lib/audioNotifications';
import { supabase } from '@/integrations/supabase/client';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';

type Scope = 'platform' | 'clinic';

const AUDIENCES: Record<Scope, { key: string; label: string; hint: string }[]> = {
  platform: [
    { key: 'consumers', label: 'Consumers', hint: 'Patient app users' },
    { key: 'doctors', label: 'Doctors', hint: 'All doctor accounts' },
    { key: 'gp_derma', label: 'GP Derma', hint: 'GP Derma practitioners' },
    { key: 'clinic_owners', label: 'Clinic owners', hint: 'Owners of every clinic' },
    { key: 'clinic_admins', label: 'Clinic admins', hint: 'All clinic admin accounts' },
    { key: 'staff', label: 'Clinic staff', hint: 'Active branch staff' },
    { key: 'super_admins', label: 'Super admins', hint: 'Medikno admin team' },
  ],
  clinic: [
    { key: 'patients', label: 'Patients', hint: 'Patients registered at this clinic' },
    { key: 'doctors', label: 'Doctors', hint: 'Doctors in this clinic' },
    { key: 'staff', label: 'Staff', hint: 'Active staff across branches' },
    { key: 'clinic_admins', label: 'Clinic admins', hint: 'Admins of this clinic' },
  ],
};

const audienceLabel = (scope: Scope, k: string) => AUDIENCES[scope].find((a) => a.key === k)?.label || k;

const statusVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  sent: 'default', partial: 'secondary', failed: 'destructive', no_devices: 'outline', sending: 'outline',
  delivered: 'default', no_device: 'outline',
};
const statusLabel: Record<string, string> = {
  sent: 'Sent', partial: 'Partly sent', failed: 'Failed', no_devices: 'No devices', sending: 'Sending',
  delivered: 'Delivered', no_device: 'No device',
};

async function readError(error: unknown) {
  if (error instanceof FunctionsHttpError) {
    try { const j = await error.context.json(); return typeof j.error === 'string' ? j.error : JSON.stringify(j.error); } catch { /* ignore */ }
  }
  return error instanceof Error ? error.message : 'Something went wrong';
}

function downloadCsv(name: string, rows: (string | number | null)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = name;
  a.click();
}

export const PushBroadcastCenter = ({ scope, clinicId }: { scope: Scope; clinicId?: string }) => {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [audiences, setAudiences] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [linkPath, setLinkPath] = useState('');
  const [preview, setPreview] = useState<{ total_recipients: number; recipients_with_devices: number; by_audience: Record<string, number> } | null>(null);
  const [busy, setBusy] = useState<'preview' | 'send' | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  const ready = scope === 'platform' || Boolean(clinicId);
  const payload = { scope, clinic_id: clinicId, audiences, title, body, link_path: linkPath || undefined };

  const history = useQuery({
    queryKey: ['push-broadcasts', scope, clinicId],
    enabled: ready,
    queryFn: async () => {
      let q = supabase.from('push_broadcasts').select('*').order('created_at', { ascending: false }).limit(500);
      q = scope === 'clinic' ? q.eq('scope', 'clinic').eq('clinic_id', clinicId!) : q;
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  const recipients = useQuery({
    queryKey: ['push-broadcast-recipients', openId],
    enabled: Boolean(openId),
    queryFn: async () => {
      const { data, error } = await supabase.from('push_broadcast_recipients').select('*').eq('broadcast_id', openId!).limit(1000);
      if (error) throw error;
      const ids = [...new Set(data.map((r) => r.user_id))];
      const { data: profs } = ids.length
        ? await supabase.from('profiles').select('id, full_name, email, phone').in('id', ids.slice(0, 1000))
        : { data: [] as any[] };
      const map = new Map((profs || []).map((p: any) => [p.id, p]));
      return data.map((r) => ({ ...r, profile: map.get(r.user_id) as any }));
    },
  });

  const toggle = (k: string) => { setPreview(null); setAudiences((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k])); };

  const run = async (previewOnly: boolean) => {
    if (!audiences.length) return toast({ title: 'Choose who should receive it', variant: 'destructive' });
    if (!previewOnly && (!title.trim() || !body.trim())) return toast({ title: 'Add a title and message', variant: 'destructive' });
    setBusy(previewOnly ? 'preview' : 'send');
    const { data, error } = await supabase.functions.invoke('send-push-broadcast', {
      body: { ...payload, title: title || 'Preview', body: body || 'Preview', preview_only: previewOnly },
    });
    setBusy(null);
    if (error) return toast({ title: 'Could not send', description: await readError(error), variant: 'destructive' });
    if (previewOnly) { setPreview(data); return; }
    toast({
      title: 'Notification sent',
      description: `${data.delivered} of ${data.total_recipients} people received it. ${data.total_recipients - data.recipients_with_devices} have not turned on notifications yet.`,
    });
    setTitle(''); setBody(''); setLinkPath(''); setPreview(null);
    qc.invalidateQueries({ queryKey: ['push-broadcasts'] });
  };

  const rows = useMemo(() => {
    const f = filter.toLowerCase();
    return (history.data || []).filter((b: any) => !f || `${b.title} ${b.body} ${b.sender_name}`.toLowerCase().includes(f));
  }, [history.data, filter]);

  const totals = useMemo(() => rows.reduce((t: any, b: any) => ({
    sent: t.sent + 1, reached: t.reached + b.total_recipients, delivered: t.delivered + b.delivered_count, failed: t.failed + b.failed_count,
  }), { sent: 0, reached: 0, delivered: 0, failed: 0 }), [rows]);

  const opened = (history.data || []).find((b: any) => b.id === openId);

  if (!ready) return <div className="p-6 text-muted-foreground">Loading clinic…</div>;

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-accent flex items-center justify-center"><Bell className="h-5 w-5 text-primary" /></div>
        <div>
          <h1 className="text-xl font-bold text-foreground">App Notifications</h1>
          <p className="text-sm text-muted-foreground">
            {scope === 'platform' ? 'Send to any group of Medikno users across all portals.' : 'Send to your clinic’s patients, doctors, staff and admins.'}
          </p>
        </div>
      </div>

      <Tabs defaultValue="compose">
        <TabsList>
          <TabsTrigger value="compose"><Send className="h-4 w-4 mr-1.5" />Send</TabsTrigger>
          <TabsTrigger value="audit"><FileBarChart className="h-4 w-4 mr-1.5" />Audit report</TabsTrigger>
        </TabsList>

        <TabsContent value="compose" className="mt-4">
          <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
            <Card className="rounded-2xl">
              <CardHeader><CardTitle className="text-base">New notification</CardTitle></CardHeader>
              <CardContent className="space-y-5">
                <div>
                  <Label className="mb-2 block">Who should receive it?</Label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {AUDIENCES[scope].map((a) => (
                      <label key={a.key} className={`flex items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${audiences.includes(a.key) ? 'border-primary bg-accent' : 'border-border hover:bg-muted'}`}>
                        <Checkbox checked={audiences.includes(a.key)} onCheckedChange={() => toggle(a.key)} className="mt-0.5" />
                        <span>
                          <span className="block text-sm font-medium text-foreground">{a.label}</span>
                          <span className="block text-xs text-muted-foreground">{a.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pb-title">Title</Label>
                  <Input id="pb-title" className="h-10" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Clinic closed on Diwali" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pb-body">Message</Label>
                  <Textarea id="pb-body" rows={4} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write the message people will see" />
                  <p className="text-xs text-muted-foreground text-right">{body.length}/500</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pb-link">Open page when tapped (optional)</Label>
                  <Input id="pb-link" className="h-10" value={linkPath} onChange={(e) => setLinkPath(e.target.value)} placeholder="/dashboard" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" className="h-10" onClick={() => run(true)} disabled={busy !== null}>
                    {busy === 'preview' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Users className="h-4 w-4 mr-1.5" />}Count recipients
                  </Button>
                  <Button className="h-10" onClick={() => run(false)} disabled={busy !== null}>
                    {busy === 'send' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />}Send now
                  </Button>
                </div>
                {preview && (
                  <div className="rounded-xl border border-border bg-muted p-3 text-sm">
                    <p className="font-medium text-foreground">{preview.total_recipients} people selected · {preview.recipients_with_devices} can receive it now</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {Object.entries(preview.by_audience).map(([k, v]) => `${audienceLabel(scope, k)}: ${v}`).join(' · ')}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">People only get it once they’ve turned on notifications in the app.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card className="rounded-2xl h-fit">
                <CardHeader><CardTitle className="text-base">Preview</CardTitle><CardDescription>How it looks on a phone</CardDescription></CardHeader>
                <CardContent>
                  <div className="rounded-2xl border border-border bg-card p-3 shadow-sm flex gap-3">
                    <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center shrink-0"><Bell className="h-4 w-4 text-primary-foreground" /></div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{title || 'Notification title'}</p>
                      <p className="text-xs text-muted-foreground line-clamp-3">{body || 'Your message will appear here.'}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-2xl h-fit">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-primary" />
                    Audio & Chime Test
                  </CardTitle>
                  <CardDescription>Audition distinct synthesized notification sounds</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs"
                    onClick={() => {
                      unlockAudio();
                      playFirebaseNotificationSound();
                      toast({ title: 'Playing Firebase push notification chime (G5 → C6)' });
                    }}
                  >
                    <Play className="h-3.5 w-3.5 mr-2 text-primary" />
                    Firebase Push Notification Chime
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs"
                    onClick={() => {
                      unlockAudio();
                      playWhatsAppMessageSound();
                      toast({ title: 'Playing WhatsApp marimba chime (F#5 → B5)' });
                    }}
                  >
                    <Play className="h-3.5 w-3.5 mr-2 text-emerald-600" />
                    WhatsApp Message Sound
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs"
                    onClick={() => {
                      unlockAudio();
                      playInternalChatMessageSound();
                      toast({ title: 'Playing Internal Team Chat bell ping (D5 → A5)' });
                    }}
                  >
                    <Play className="h-3.5 w-3.5 mr-2 text-blue-600" />
                    Internal Team Chat Bell Ping
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs"
                    onClick={() => {
                      unlockAudio();
                      playReminderDueSound();
                      toast({ title: 'Playing Due Reminder chime (C5 → E5 → G5)' });
                    }}
                  >
                    <Play className="h-3.5 w-3.5 mr-2 text-amber-500" />
                    Due Reminder Chime
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-start text-xs"
                    onClick={() => {
                      unlockAudio();
                      playUrgentAlertSound();
                      toast({ title: 'Playing Urgent Clinical Alert pulse' });
                    }}
                  >
                    <Play className="h-3.5 w-3.5 mr-2 text-rose-500" />
                    Urgent Clinical Alert Pulse
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="audit" className="mt-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[['Notifications sent', totals.sent], ['People targeted', totals.reached], ['Delivered', totals.delivered], ['Failed', totals.failed]].map(([l, v]) => (
              <Card key={l as string} className="rounded-2xl"><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{l}</p><p className="text-2xl font-bold text-foreground">{v as number}</p>
              </CardContent></Card>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <Input className="h-10 max-w-xs" placeholder="Search title, message or sender" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <Button variant="outline" className="h-10" onClick={() => downloadCsv(`notification-audit-${format(new Date(), 'yyyy-MM-dd')}.csv`, [
              ['Sent at', 'Sent by', 'Audience', 'Title', 'Message', 'Targeted', 'With devices', 'Delivered', 'Failed', 'Status'],
              ...rows.map((b: any) => [format(new Date(b.created_at), 'yyyy-MM-dd HH:mm'), b.sender_name, b.audiences.map((a: string) => audienceLabel(scope, a)).join(' + '), b.title, b.body, b.total_recipients, b.recipients_with_devices, b.delivered_count, b.failed_count, statusLabel[b.status] || b.status]),
            ])}><Download className="h-4 w-4 mr-1.5" />Download CSV</Button>
          </div>
          <Card className="rounded-2xl overflow-hidden">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Sent at</TableHead><TableHead>Sent by</TableHead><TableHead>Audience</TableHead><TableHead>Title</TableHead>
                <TableHead className="text-right">Targeted</TableHead><TableHead className="text-right">Delivered</TableHead><TableHead className="text-right">Failed</TableHead>
                <TableHead>Status</TableHead><TableHead />
              </TableRow></TableHeader>
              <TableBody>
                {history.isLoading && <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground">Loading…</TableCell></TableRow>}
                {!history.isLoading && rows.length === 0 && <TableRow><TableCell colSpan={9} className="text-center text-muted-foreground py-8">No notifications sent yet.</TableCell></TableRow>}
                {rows.map((b: any) => (
                  <TableRow key={b.id}>
                    <TableCell className="whitespace-nowrap text-sm">{format(new Date(b.created_at), 'dd MMM yyyy, HH:mm')}</TableCell>
                    <TableCell className="text-sm">{b.sender_name || '—'}</TableCell>
                    <TableCell className="text-sm">{b.audiences.map((a: string) => audienceLabel(scope, a)).join(', ')}</TableCell>
                    <TableCell className="text-sm max-w-[220px] truncate">{b.title}</TableCell>
                    <TableCell className="text-right text-sm">{b.total_recipients}</TableCell>
                    <TableCell className="text-right text-sm">{b.delivered_count}</TableCell>
                    <TableCell className="text-right text-sm">{b.failed_count}</TableCell>
                    <TableCell><Badge variant={statusVariant[b.status] || 'outline'}>{statusLabel[b.status] || b.status}</Badge></TableCell>
                    <TableCell><Button size="sm" variant="ghost" onClick={() => setOpenId(b.id)}><Eye className="h-4 w-4" /></Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(openId)} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{opened?.title}</DialogTitle></DialogHeader>
          {opened && (
            <p className="text-sm text-muted-foreground -mt-2">{opened.body}<br />
              Sent by {opened.sender_name} on {format(new Date(opened.created_at), 'dd MMM yyyy, HH:mm')}{opened.link_path ? ` · opens ${opened.link_path}` : ''}</p>
          )}
          <div className="flex justify-end">
            <Button size="sm" variant="outline" disabled={!recipients.data} onClick={() => downloadCsv(`notification-recipients-${openId}.csv`, [
              ['Name', 'Email', 'Phone', 'Group', 'Devices', 'Status', 'Error'],
              ...(recipients.data || []).map((r: any) => [r.profile?.full_name, r.profile?.email, r.profile?.phone, audienceLabel(scope, r.audience), r.device_count, statusLabel[r.status] || r.status, r.error_message]),
            ])}><Download className="h-4 w-4 mr-1.5" />Download recipients</Button>
          </div>
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Group</TableHead><TableHead>Devices</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {recipients.isLoading && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground">Loading…</TableCell></TableRow>}
              {(recipients.data || []).map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell className="text-sm">{r.profile?.full_name || r.profile?.email || 'User'}</TableCell>
                  <TableCell className="text-sm">{audienceLabel(scope, r.audience)}</TableCell>
                  <TableCell className="text-sm">{r.device_count}</TableCell>
                  <TableCell><Badge variant={statusVariant[r.status] || 'outline'} title={r.error_message || ''}>{statusLabel[r.status] || r.status}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DialogContent>
      </Dialog>
    </div>
  );
};
