import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlarmClock, MessageSquare, Phone, CheckCircle, XCircle, Clock } from 'lucide-react';
import { format } from 'date-fns';
import EntityDetailSheet from '../EntityDetailSheet';
import { useTabListControls, TabFilterBar, TabPager, countBy } from '../components/TabListControls';

interface Props { patientId: string; appointmentId?: string | null; }

const statusConfig: Record<string, { icon: React.ElementType; color: string }> = {
  delivered: { icon: CheckCircle, color: 'text-scoring-excellent' },
  sent: { icon: Clock, color: 'text-scoring-average' },
  failed: { icon: XCircle, color: 'text-scoring-poor' },
  pending: { icon: Clock, color: 'text-muted-foreground' },
};

const channelIcon: Record<string, React.ElementType> = {
  whatsapp: MessageSquare,
  sms: Phone,
};

const RemindersTab: React.FC<Props> = ({ patientId }) => {
  const [detail, setDetail] = useState<any | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const qc = useQueryClient();
  const sendNow = async (id: string) => {
    setSendingId(id);
    const { data, error } = await supabase.functions.invoke('send-whatsapp-reminder', { body: { reminder_id: id } });
    setSendingId(null);
    if (error || !data?.success) {
      const d = error instanceof FunctionsHttpError ? await error.context.json().catch(() => ({})) : {};
      toast.error((d as any)?.error || data?.error || 'Could not send on WhatsApp');
    } else toast.success('Sent on WhatsApp — delivery will update shortly');
    qc.invalidateQueries({ queryKey: ['patient-reminders-tab', patientId] });
  };

  const { data, isLoading } = useQuery({
    queryKey: ['patient-reminders-tab', patientId],
    refetchInterval: 20000,
    queryFn: async () => {
      const { data } = await supabase
        .from('procedure_reminders')
        .select('id, reminder_type, reminder_content, delivery_method, delivery_status, scheduled_time, sent_at, created_at, delivered_at, failure_reason, push_status')
        .eq('patient_id', patientId)
        .order('scheduled_time', { ascending: false });
      return data || [];
    },
  });

  const ctl = useTabListControls<any>(data, { getSearchText: (r: any) => `${r.reminder_content || ''} ${r.reminder_type || ''}`, getStatus: (r: any) => r.delivery_status || 'pending', pageSize: 10 });
  const cnt = countBy<any>(data, (r: any) => r.delivery_status || 'pending');
  const failed = cnt.failed || 0;
  const okPct = data?.length ? Math.round((((cnt.delivered || 0) + (cnt.sent || 0)) / data.length) * 100) : 0;
  if (isLoading) return <div className="text-sm text-muted-foreground">Loading reminders...</div>;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold text-foreground">Reminder Logs ({data?.length || 0})</h3>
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
            <AlarmClock className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground text-sm">No reminders sent to this patient yet</p>
          </CardContent>
        </Card>
      )}
      {ctl.paginatedData.map((rem: any) => {
        const config = statusConfig[rem.delivery_status] || statusConfig.pending;
        const StatusIcon = config.icon;
        const ChannelIcon = channelIcon[rem.delivery_method] || MessageSquare;
        return (
          <Card
            key={rem.id}
            className="cursor-pointer hover:bg-muted/40 transition-colors"
            onClick={() => setDetail(rem)}
          >
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 ${config.color}`}>
                  <StatusIcon className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs capitalize">{rem.reminder_type?.replace(/_/g, ' ')}</Badge>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <ChannelIcon className="h-3 w-3" />
                      <span className="capitalize">{rem.delivery_method}</span>
                    </div>
                  </div>
                  <p className="text-sm text-foreground">{rem.reminder_content}</p>
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span>Scheduled: {format(new Date(rem.scheduled_time), 'dd MMM yyyy, HH:mm')}</span>
                    {rem.sent_at && <span>Sent: {format(new Date(rem.sent_at), 'HH:mm')}</span>}
                    {rem.delivered_at && <span>Delivered: {format(new Date(rem.delivered_at), 'dd MMM, HH:mm')}</span>}
                    {rem.push_status && <span>App: {({ delivered: 'notified', failed: 'failed', no_device: 'not installed' } as Record<string,string>)[rem.push_status] || rem.push_status}</span>}
                  </div>
                  {rem.delivery_status === 'failed' && rem.failure_reason && <p className="text-xs text-destructive mt-1 line-clamp-2">{rem.failure_reason}</p>}
                </div>
                <Badge
                  variant={rem.delivery_status === 'delivered' ? 'default' : rem.delivery_status === 'failed' ? 'destructive' : 'secondary'}
                  className="text-xs capitalize shrink-0"
                >
                  {({ pending: 'Scheduled', queued: 'Scheduled', sent: 'Sent', delivered: 'Delivered', failed: 'Failed', read: 'Read' } as Record<string,string>)[(rem.delivery_status) as string] || (rem.delivery_status)}
                </Badge>
                {rem.delivery_status !== 'delivered' && rem.delivery_status !== 'sent' && (
                  <Button size="sm" variant="outline" className="shrink-0" disabled={sendingId === rem.id}
                    onClick={(e) => { e.stopPropagation(); sendNow(rem.id); }}>
                    {sendingId === rem.id ? 'Sending…' : rem.delivery_status === 'failed' ? 'Resend' : 'Send now'}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}

      <TabPager currentPage={ctl.currentPage} pageSize={ctl.pageSize} totalItems={ctl.totalItems} onPageChange={ctl.setCurrentPage} />

      <EntityDetailSheet
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.reminder_type?.replace(/_/g, ' ') || 'Reminder'}
        subtitle={detail?.scheduled_time ? format(new Date(detail.scheduled_time), 'dd MMM yyyy, HH:mm') : ''}
        entity={detail}
        type="reminder"
      />
    </div>
  );
};

export default RemindersTab;
