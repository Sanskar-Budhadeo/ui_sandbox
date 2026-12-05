import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Loader2 } from 'lucide-react';

const STATUS_COLORS: Record<string, string> = {
  queued: 'bg-muted text-muted-foreground',
  sent: 'bg-scoring-good/20 text-scoring-good',
  delivered: 'bg-scoring-excellent/20 text-scoring-excellent',
  failed: 'bg-scoring-critical/20 text-scoring-critical',
  bounced: 'bg-scoring-poor/20 text-scoring-poor',
};

export default function CampaignHistoryDrawer({
  open, onOpenChange, campaignId, campaignTitle,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; campaignId: string; campaignTitle: string;
}) {
  const { data = [], isLoading } = useQuery({
    queryKey: ['campaign-history', campaignId],
    enabled: open,
    queryFn: async () => {
      const { data } = await supabase
        .from('campaign_send_history')
        .select('id, recipient, status, error, sent_at, created_at, patient_id')
        .eq('campaign_id', campaignId)
        .order('created_at', { ascending: false })
        .limit(500);
      return data || [];
    },
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader><SheetTitle>{campaignTitle} — Send History</SheetTitle></SheetHeader>
        <div className="mt-4 space-y-2">
          {isLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm py-8 justify-center">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : data.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No sends yet.</p>
          ) : (
            data.map((r: any) => (
              <div key={r.id} className="border rounded-md p-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm truncate">{r.recipient || '—'}</p>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(r.sent_at || r.created_at), 'PP p')}
                    {r.error && <span className="ml-2 text-destructive">{r.error}</span>}
                  </p>
                </div>
                <Badge className={STATUS_COLORS[r.status] || ''}>{r.status}</Badge>
              </div>
            ))
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
