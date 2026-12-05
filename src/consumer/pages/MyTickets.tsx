import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { MobilePageTemplate } from '@/components/mobile/MobilePageTemplate';
import { MobileCard } from '@/components/ui/mobile-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ConsumerSheet } from '@/consumer/components/ConsumerSheet';
import {
  ArrowLeft, Inbox, Clock, Loader2, CheckCircle2, XCircle, Image as ImageIcon, AlertCircle,
} from 'lucide-react';

type Ticket = {
  id: string;
  category: string;
  subject: string;
  message: string;
  status: string;
  priority: string;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  screenshots: string[] | null;
  app_version: string | null;
};

const STATUS_META: Record<string, { label: string; icon: any; className: string }> = {
  pending: { label: 'Pending', icon: Clock, className: 'bg-scoring-average/15 text-scoring-average border-scoring-average/30' },
  open: { label: 'Pending', icon: Clock, className: 'bg-scoring-average/15 text-scoring-average border-scoring-average/30' },
  in_progress: { label: 'In Progress', icon: Loader2, className: 'bg-category-cosmetic-light text-category-cosmetic border-category-cosmetic/30' },
  resolved: { label: 'Resolved', icon: CheckCircle2, className: 'bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30' },
  closed: { label: 'Closed', icon: CheckCircle2, className: 'bg-muted text-muted-foreground border-border' },
  rejected: { label: 'Rejected', icon: XCircle, className: 'bg-scoring-poor/15 text-scoring-poor border-scoring-poor/30' },
};

const PRIORITY_META: Record<string, string> = {
  low: 'text-muted-foreground',
  medium: 'text-scoring-average',
  high: 'text-scoring-poor',
  urgent: 'text-scoring-critical font-semibold',
};

export default function MyTickets() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [signedScreens, setSignedScreens] = useState<string[]>([]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('support_tickets')
        .select('id, category, subject, message, status, priority, created_at, updated_at, resolved_at, screenshots, app_version')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (cancelled) return;
      if (!error && data) setTickets(data as Ticket[]);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (!selected?.screenshots?.length) {
      setSignedScreens([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const results = await Promise.all(
        selected.screenshots!.map(async (path) => {
          const { data } = await supabase.storage
            .from('support-attachments')
            .createSignedUrl(path, 60 * 30);
          return data?.signedUrl ?? '';
        })
      );
      if (!cancelled) setSignedScreens(results.filter(Boolean));
    })();
    return () => { cancelled = true; };
  }, [selected]);

  const renderStatus = (status: string) => {
    const meta = STATUS_META[status] ?? STATUS_META.pending;
    const Icon = meta.icon;
    return (
      <Badge variant="outline" className={`${meta.className} gap-1 text-[11px] font-medium`}>
        <Icon className={`h-3 w-3 ${status === 'in_progress' ? 'animate-spin' : ''}`} />
        {meta.label}
      </Badge>
    );
  };

  return (
    <MobilePageTemplate>
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <h1 className="sr-only">My Support Tickets</h1>
          <p className="text-sm text-muted-foreground">Track the status of your reports</p>
        </div>
      </div>

      {!user && (
        <MobileCard>
          <div className="flex flex-col items-center text-center py-6 gap-2">
            <AlertCircle className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Please log in to view your tickets.</p>
          </div>
        </MobileCard>
      )}

      {user && loading && (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24 w-full rounded-lg" />
          ))}
        </div>
      )}

      {user && !loading && tickets.length === 0 && (
        <MobileCard>
          <div className="flex flex-col items-center text-center py-8 gap-3">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
              <Inbox className="h-6 w-6 text-muted-foreground" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No tickets yet</p>
              <p className="text-xs text-muted-foreground mt-1">Reports you submit will appear here.</p>
            </div>
            <Button size="sm" onClick={() => navigate('/support')}>Contact support</Button>
          </div>
        </MobileCard>
      )}

      {user && !loading && tickets.length > 0 && (
        <div className="space-y-3">
          {tickets.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelected(t)}
              className="w-full text-left"
            >
              <MobileCard className="hover:bg-muted/40 transition-colors">
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground line-clamp-1">{t.subject}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 capitalize">
                      {t.category.replace(/_/g, ' ')}
                      {t.priority && t.priority !== 'medium' && (
                        <> · <span className={PRIORITY_META[t.priority] ?? ''}>{t.priority} priority</span></>
                      )}
                    </p>
                  </div>
                  {renderStatus(t.status)}
                </div>
                <p className="text-xs text-muted-foreground line-clamp-2">{t.message}</p>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
                  <span className="text-[11px] text-muted-foreground">
                    {format(new Date(t.created_at), 'MMM d, yyyy · h:mm a')}
                  </span>
                  {t.screenshots && t.screenshots.length > 0 && (
                    <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                      <ImageIcon className="h-3 w-3" />
                      {t.screenshots.length}
                    </span>
                  )}
                </div>
              </MobileCard>
            </button>
          ))}
        </div>
      )}

      <ConsumerSheet
        open={!!selected}
        onOpenChange={(o) => !o && setSelected(null)}
        desktopMaxWidth="sm:max-w-lg"
        title={selected?.subject}
        description={
          selected
            ? `${selected.category.replace(/_/g, ' ')} · ${format(new Date(selected.created_at), 'PPp')}`
            : undefined
        }
      >
        {selected && (
          <>
            <div className="flex justify-end">{renderStatus(selected.status)}</div>

            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Message</p>
              <p className="text-sm text-foreground whitespace-pre-wrap">{selected.message}</p>
            </div>

            {selected.resolved_at && (
              <div className="rounded-md bg-scoring-excellent/10 border border-scoring-excellent/20 p-3">
                <p className="text-xs font-medium text-scoring-excellent">
                  Resolved on {format(new Date(selected.resolved_at), 'PPp')}
                </p>
              </div>
            )}

            {signedScreens.length > 0 && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Screenshots</p>
                <div className="grid grid-cols-2 gap-2">
                  {signedScreens.map((url, i) => (
                    <a key={i} href={url} target="_blank" rel="noreferrer" className="block">
                      <img
                        src={url}
                        alt={`Attachment ${i + 1}`}
                        className="w-full h-32 object-cover rounded-md border border-border"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {selected.app_version && (
              <p className="text-[11px] text-muted-foreground">App version: {selected.app_version}</p>
            )}
          </>
        )}
      </ConsumerSheet>
    </MobilePageTemplate>
  );
}
