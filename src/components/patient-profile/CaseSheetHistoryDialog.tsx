import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Eye, Save, ShieldCheck, Unlock, Printer, FilePlus2, Loader2, History } from 'lucide-react';
import { fetchCaseSheetEvents, type CaseSheetEventType } from '@/doctor/lib/caseSheetEvents';

const EVENT_META: Record<CaseSheetEventType, { label: string; icon: React.ElementType; tone: string }> = {
  created: { label: 'Created', icon: FilePlus2, tone: 'text-primary' },
  saved: { label: 'Saved', icon: Save, tone: 'text-blue-600' },
  signed: { label: 'Signed', icon: ShieldCheck, tone: 'text-emerald-600' },
  unlocked: { label: 'Unlocked for editing', icon: Unlock, tone: 'text-amber-600' },
  viewed: { label: 'Viewed', icon: Eye, tone: 'text-muted-foreground' },
  printed: { label: 'Printed', icon: Printer, tone: 'text-muted-foreground' },
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  caseSheetId: string | null;
  sheetLabel?: string | null;
}

export const CaseSheetHistoryDialog: React.FC<Props> = ({ open, onOpenChange, caseSheetId, sheetLabel }) => {
  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ['case-sheet-events', caseSheetId],
    enabled: open && !!caseSheetId,
    queryFn: () => fetchCaseSheetEvents(caseSheetId as string),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <History className="h-4 w-4 text-primary" /> Case sheet history
          </DialogTitle>
          <DialogDescription className="text-xs">
            {sheetLabel ? `${sheetLabel} — ` : ''}every time this sheet was saved, signed or opened.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading history...
            </div>
          ) : error ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              History could not be loaded for this case sheet.
            </p>
          ) : events.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No activity recorded yet for this case sheet.
            </p>
          ) : (
            <ScrollArea className="h-full max-h-[55vh] pr-3">
              <ol className="relative space-y-3 pl-6">
                <span className="absolute left-2 top-1 bottom-1 w-px bg-border" aria-hidden />
                {events.map((ev) => {
                  const meta = EVENT_META[ev.event_type] ?? EVENT_META.saved;
                  const Icon = meta.icon;
                  return (
                    <li key={ev.id} className="relative">
                      <span className="absolute -left-6 top-1 h-4 w-4 rounded-full bg-background border border-border flex items-center justify-center">
                        <Icon className={`h-2.5 w-2.5 ${meta.tone}`} />
                      </span>
                      <div className="rounded-lg border border-border/70 bg-card px-3 py-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-sm font-medium text-foreground">{meta.label}</span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {format(new Date(ev.created_at), 'dd MMM yyyy, HH:mm')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-xs text-muted-foreground">
                            {ev.actor_name || 'Unknown user'}
                          </span>
                          {ev.details?.status && (
                            <Badge variant="outline" className="text-[10px] capitalize font-normal">
                              {String(ev.details.status).replace(/_/g, ' ')}
                            </Badge>
                          )}
                          {ev.details?.auto && (
                            <Badge variant="secondary" className="text-[10px] font-normal">auto-save</Badge>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </ScrollArea>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CaseSheetHistoryDialog;
