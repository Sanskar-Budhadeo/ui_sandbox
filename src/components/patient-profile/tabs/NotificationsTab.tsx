import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Smartphone } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, MessageSquare, Phone, Mail, Mic } from 'lucide-react';
import { VoiceNoteDialog } from '@/components/communications/VoiceNoteDialog';
import { format } from 'date-fns';
import EntityDetailSheet from '../EntityDetailSheet';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';

interface Props { patientId: string; appointmentId?: string | null; }

const channelIcon: Record<string, React.ElementType> = {
  whatsapp: MessageSquare,
  sms: Phone,
  email: Mail,
  push: Smartphone,
};

const NotificationsTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [detail, setDetail] = useState<any | null>(null);
  const [open, setOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState('');
  const [sending, setSending] = useState(false);
  const qc = useQueryClient();
  const sendPush = async () => {
    setSending(true);
    const { data, error } = await supabase.functions.invoke('send-push-notification', {
      body: { patient_id: patientId, title: title.trim(), body: msg.trim(), message_type: 'manual' },
    });
    setSending(false);
    if (error) toast.error('Could not send app notification');
    else if (!data?.success) toast.error(data?.error || 'Not delivered');
    else { toast.success(`Delivered to ${data.delivered} device(s)`); setOpen(false); setTitle(''); setMsg(''); }
    qc.invalidateQueries({ queryKey: ['patient-notifications-tab', patientId, clinicId] });
  };

  const { data, isLoading } = useQuery({
    queryKey: ['patient-notifications-tab', patientId, clinicId],
    refetchInterval: 20000,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data } = await supabase
        .from('communication_logs')
        .select('id, channel, message_type, template_name, recipient_phone, recipient_name, message_content, status, sent_at, delivered_at, error_message, created_at, metadata')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(200);
      return data || [];
    },
  });

  const ctl = useTabListControls<any>(data, { getSearchText: (r: any) => `${r.message_content || ''} ${r.template_name || ''} ${r.channel || ''}`, getStatus: (r: any) => r.status || 'pending', pageSize: 10 });
  const cnt = countBy<any>(data, (r: any) => r.status || 'pending');
  const failed = cnt.failed || 0;
  const okPct = data?.length ? Math.round((((cnt.delivered || 0) + (cnt.sent || 0)) / data.length) * 100) : 0;
  if (isLoading) return <div className="text-sm text-muted-foreground">Loading notifications...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-lg font-semibold text-foreground">Notification Logs ({data?.length || 0})</h3>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setVoiceOpen(true)}><Mic className="h-4 w-4" /> Voice note</Button>
          <Button size="sm" className="gap-1.5" onClick={() => setOpen(true)}><Smartphone className="h-4 w-4" /> Send app notification</Button>
        </div>
      </div>
      <VoiceNoteDialog open={voiceOpen} onOpenChange={setVoiceOpen} patientId={patientId}
        onSent={() => qc.invalidateQueries({ queryKey: ['patient-notifications-tab', patientId, clinicId] })} />
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Send app notification</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Title" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
            <Textarea placeholder="Message" maxLength={1000} rows={4} value={msg} onChange={(e) => setMsg(e.target.value)} />
            <p className="text-xs text-muted-foreground">Goes to the patient's Medikno app, if they have turned on notifications.</p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={sendPush} disabled={sending || !title.trim() || !msg.trim()}>{sending ? 'Sending…' : 'Send'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {!!data?.length && (
        <div className="grid grid-cols-3 gap-3">
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Total sent</p><p className="text-xl font-bold">{data.length}</p></CardContent></Card>
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Reached patient</p><p className="text-xl font-bold">{okPct}%</p></CardContent></Card>
          <Card className="rounded-2xl"><CardContent className="p-4"><p className="text-xs text-muted-foreground">Failed</p><p className={`text-xl font-bold ${failed > 0 ? 'text-destructive' : ''}`}>{failed}</p></CardContent></Card>
        </div>
      )}
      {!!data?.length && <TabFilterBar search={ctl.search} onSearch={ctl.setSearch} placeholder="Search messages…" status={ctl.status} onStatus={ctl.setStatus} counts={cnt} statusOptions={[{value:'delivered',label:'Delivered'},{value:'sent',label:'Sent'},{value:'pending',label:'Scheduled'},{value:'failed',label:'Failed'}]} />}
      {data?.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <Bell className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No notifications sent to this patient yet</p>
          </CardContent>
        </Card>
      )}
      {ctl.paginatedData.map((n: any) => {
        const ChannelIcon = channelIcon[n.channel] || Bell;
        return (
          <Card
            key={n.id}
            className="cursor-pointer hover:bg-muted/40 transition-colors"
            onClick={() => setDetail(n)}
          >
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <ChannelIcon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <Badge variant="outline" className="text-xs capitalize">{n.channel}</Badge>
                    {n.template_name && <span className="text-xs text-muted-foreground">{n.template_name}</span>}
                  </div>
                  <p className="text-sm text-foreground truncate">{n.message_content || '—'}</p>
                  {n.status === 'failed' && n.error_message && <p className="text-xs text-destructive mt-1 line-clamp-2">{n.error_message}</p>}
                  <p className="text-xs text-muted-foreground mt-1">
                    {n.sent_at ? format(new Date(n.sent_at), 'dd MMM yyyy, HH:mm') : format(new Date(n.created_at), 'dd MMM yyyy, HH:mm')}
                  </p>
                </div>
                <Badge
                  variant={n.status === 'delivered' || n.status === 'sent' ? 'default' : n.status === 'failed' ? 'destructive' : 'secondary'}
                  className="text-xs capitalize shrink-0"
                >
                  {({ pending: 'Scheduled', queued: 'Scheduled', sent: 'Sent', delivered: 'Delivered', failed: 'Failed', read: 'Read' } as Record<string,string>)[(n.status || 'pending') as string] || (n.status || 'pending')}
                </Badge>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <TabPager currentPage={ctl.currentPage} pageSize={ctl.pageSize} totalItems={ctl.totalItems} onPageChange={ctl.setCurrentPage} />

      <EntityDetailSheet
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.template_name || detail?.message_type || 'Notification'}
        subtitle={detail?.sent_at ? format(new Date(detail.sent_at), 'dd MMM yyyy, HH:mm') : ''}
        entity={detail}
        type="notification"
      />
    </div>
  );
};

export default NotificationsTab;
