import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Hand, Loader2, MessageCircle, RefreshCw } from 'lucide-react';
import { format } from 'date-fns';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ClinicBotInbox } from '@/components/marketing/ClinicBotInbox';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { useLiveWhatsAppInquiries, type LiveInquiry } from './useLiveWhatsAppInquiries';

export function LiveWhatsAppInquiries({ clinicId }: { clinicId: string }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [chatId, setChatId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const query = useLiveWhatsAppInquiries(clinicId, page);
  const total = query.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 25));
  useEffect(() => { setPage(0); setChatId(null); setOpen(false); }, [clinicId]);
  useEffect(() => { if (query.data && page >= pages) setPage(pages - 1); }, [page, pages, query.data]);

  const takeOver = async (inquiry: LiveInquiry) => {
    setBusyId(inquiry.id);
    try {
      const { error } = await invokeWhatsApp('clinic-whatsapp-bot', {
        body: { action: 'takeover', clinic_id: clinicId, conversation_id: inquiry.id },
      });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['live-whatsapp-inquiries', clinicId] });
      setChatId(inquiry.id);
      toast.success('Chat taken over. The bot is paused.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not take over chat');
    } finally { setBusyId(null); }
  };

  return <>
    <Button variant="outline" size="sm" className="h-8 gap-1.5 shrink-0" title="Live WhatsApp inquiries" onClick={() => setOpen(true)}>
      <MessageCircle className="h-4 w-4 text-primary" />
      <span className="hidden sm:inline">WhatsApp Inquiries</span>
      <Badge variant={query.isError ? 'destructive' : 'secondary'} className="min-w-5 justify-center px-1.5" aria-live="polite">
        {query.isError ? '!' : query.isPending ? '…' : total > 99 ? '99+' : total}
      </Badge>
    </Button>
    <Dialog open={open} onOpenChange={value => { setOpen(value); if (!value) setChatId(null); }}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-6xl max-h-[95dvh] overflow-hidden p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Live WhatsApp Inquiries</DialogTitle>
          <DialogDescription>{chatId ? 'Clinic WhatsApp chat' : `${total} active inquiries · Last 24 hours · All clinic branches`}</DialogDescription>
        </DialogHeader>
        {chatId ? <>
          <Button variant="ghost" size="sm" className="w-fit gap-2" onClick={() => setChatId(null)}><ArrowLeft className="h-4 w-4" />Back to inquiries</Button>
          <ClinicBotInbox key={`${clinicId}-${chatId}`} clinicId={clinicId} initialConversationId={chatId} className="h-[65dvh] min-h-0 max-h-none rounded-lg" />
        </> : <>
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <span className="text-sm text-muted-foreground">Recent incoming messages</span>
            <Button variant="ghost" size="icon" title="Refresh inquiries" aria-label="Refresh inquiries" disabled={query.isFetching} onClick={() => void query.refetch()}><RefreshCw className="h-4 w-4" /></Button>
          </div>
          <div className="max-h-[60dvh] overflow-y-auto divide-y divide-border" aria-busy={query.isFetching}>
            {query.isError ? <div className="py-8 text-center text-sm text-destructive">Could not load inquiries. Please refresh to retry.</div>
              : query.isPending ? <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
              : !query.data?.inquiries.length ? <p className="py-10 text-center text-sm text-muted-foreground">No active WhatsApp inquiries.</p>
              : query.data.inquiries.map(inquiry => <div key={inquiry.id} className="flex flex-col sm:flex-row sm:items-center gap-3 py-4">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{inquiry.patient_name || 'New inquiry'}</span>
                    <span className="text-xs text-muted-foreground">{inquiry.phone}</span>
                    <Badge variant={inquiry.status === 'human' ? 'outline' : 'secondary'}>{inquiry.status === 'human' ? 'Staff handling' : 'Bot active'}</Badge>
                  </div>
                  <p className="text-sm break-words line-clamp-2">{inquiry.last_message || 'Attachment received'}</p>
                  <p className="text-xs text-muted-foreground break-words">{format(new Date(inquiry.last_inbound_at), 'dd MMM, h:mm a')}{inquiry.treatment_key ? ` · ${inquiry.treatment_key.replace(/_/g, ' ')}` : ''}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="outline" size="sm" onClick={() => setChatId(inquiry.id)}><MessageCircle className="h-4 w-4 mr-1.5" />Open chat</Button>
                  {inquiry.status !== 'human' && <Button size="sm" disabled={Boolean(busyId)} onClick={() => void takeOver(inquiry)}>
                    {busyId === inquiry.id ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Hand className="h-4 w-4 mr-1.5" />}Take over
                  </Button>}
                </div>
              </div>)}
          </div>
          <div className="flex justify-end items-center gap-2 border-t border-border pt-3">
            <span className="text-xs text-muted-foreground">Page {page + 1} of {pages}</span>
            <Button variant="outline" size="icon" aria-label="Previous inquiries" disabled={page === 0 || query.isFetching} onClick={() => setPage(p => p - 1)}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" aria-label="Next inquiries" disabled={page + 1 >= pages || query.isFetching} onClick={() => setPage(p => p + 1)}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}