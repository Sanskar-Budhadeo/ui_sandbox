import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { AlertTriangle, CheckCircle2, FileText, Loader2, SkipForward } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';

interface ClinicSetupHistoryDialogProps {
  clinicId: string | null;
  clinicName?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const statusIcon = (status: string) => {
  if (status === 'failed') return <AlertTriangle className="h-4 w-4 text-destructive" />;
  if (status === 'skipped') return <SkipForward className="h-4 w-4 text-muted-foreground" />;
  return <CheckCircle2 className="h-4 w-4 text-primary" />;
};

export function ClinicSetupHistoryDialog({
  clinicId,
  clinicName,
  open,
  onOpenChange,
}: ClinicSetupHistoryDialogProps) {
  const { data, isLoading } = useQuery({
    queryKey: ['clinic-setup-history', clinicId],
    enabled: open && !!clinicId,
    queryFn: async () => {
      const [sessions, events, files] = await Promise.all([
        (supabase as any)
          .from('clinic_setup_sessions')
          .select('id, status, current_step, started_at, completed_at')
          .eq('clinic_id', clinicId)
          .order('started_at', { ascending: false }),
        (supabase as any)
          .from('clinic_setup_events')
          .select('id, step_number, step_key, action, status, message, error_details, created_at')
          .eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(300),
        (supabase as any)
          .from('clinic_setup_files')
          .select('id, purpose, original_name, storage_path, row_count, import_status, created_at')
          .eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(100),
      ]);
      return {
        sessions: sessions.data || [],
        events: events.data || [],
        files: files.data || [],
      };
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Setup history</DialogTitle>
          <DialogDescription>
            Every setup action, error and uploaded file for {clinicName || 'this clinic'}.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <ScrollArea className="max-h-[60vh] pr-3">
            <div className="space-y-6">
              <section>
                <h3 className="text-body-sm font-medium mb-2">Sessions</h3>
                {data?.sessions.length ? (
                  <div className="space-y-2">
                    {data.sessions.map((s: any) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg border border-border p-3"
                      >
                        <div className="text-body-sm">
                          Started {format(new Date(s.started_at), 'dd MMM yyyy, HH:mm')}
                          <span className="text-muted-foreground">
                            {' '}
                            · step {s.current_step}
                          </span>
                        </div>
                        <Badge variant={s.status === 'completed' ? 'default' : 'secondary'}>
                          {s.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-body-sm text-muted-foreground">No sessions recorded.</p>
                )}
              </section>

              <section>
                <h3 className="text-body-sm font-medium mb-2">Uploaded files</h3>
                {data?.files.length ? (
                  <div className="space-y-2">
                    {data.files.map((f: any) => (
                      <div
                        key={f.id}
                        className="flex items-center gap-3 rounded-lg border border-border p-3"
                      >
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-body-sm">{f.original_name}</p>
                          <p className="truncate text-body-xs text-muted-foreground">
                            {f.purpose}
                            {f.row_count ? ` · ${f.row_count} rows` : ''}
                          </p>
                        </div>
                        <Badge variant="secondary">{f.import_status}</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-body-sm text-muted-foreground">No files uploaded.</p>
                )}
              </section>

              <section>
                <h3 className="text-body-sm font-medium mb-2">Activity</h3>
                {data?.events.length ? (
                  <div className="space-y-2">
                    {data.events.map((e: any) => (
                      <div
                        key={e.id}
                        className="flex items-start gap-3 rounded-lg border border-border p-3"
                      >
                        {statusIcon(e.status)}
                        <div className="min-w-0 flex-1">
                          <p className="text-body-sm">
                            {e.action.replace(/_/g, ' ')}
                            {e.step_key ? (
                              <span className="text-muted-foreground"> · {e.step_key}</span>
                            ) : null}
                          </p>
                          {e.message && (
                            <p className="text-body-xs text-muted-foreground">{e.message}</p>
                          )}
                          {e.error_details && (
                            <pre className="mt-1 max-h-24 overflow-auto rounded bg-muted p-2 text-body-xs">
                              {JSON.stringify(e.error_details, null, 2)}
                            </pre>
                          )}
                        </div>
                        <span className="whitespace-nowrap text-body-xs text-muted-foreground">
                          {format(new Date(e.created_at), 'dd MMM HH:mm')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-body-sm text-muted-foreground">No activity recorded yet.</p>
                )}
              </section>
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
