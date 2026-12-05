import { useClinic } from '@/hooks/useClinic';
import React, { useState, useEffect } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { 
  Clock, 
  User, 
  Calendar, 
  CheckCircle, 
  XCircle, 
  Lock, 
  Unlock,
  Edit,
  Play,
  CreditCard,
  RefreshCw
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface AppointmentLogSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string | null;
  patientName?: string;
}

interface LogEntry {
  id: string;
  action: string;
  action_details: string | null;
  old_value: any;
  new_value: any;
  performed_by_name: string | null;
  created_at: string;
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  created: <Calendar className="h-4 w-4" />,
  status_changed: <RefreshCw className="h-4 w-4" />,
  rescheduled: <Clock className="h-4 w-4" />,
  provider_changed: <User className="h-4 w-4" />,
  locked: <Lock className="h-4 w-4" />,
  unlocked: <Unlock className="h-4 w-4" />,
  deleted: <XCircle className="h-4 w-4" />,
  modified: <Edit className="h-4 w-4" />,
  checked_in: <CheckCircle className="h-4 w-4" />,
  service_started: <Play className="h-4 w-4" />,
  completed: <CheckCircle className="h-4 w-4" />,
  payment: <CreditCard className="h-4 w-4" />,
};

const ACTION_COLORS: Record<string, string> = {
  created: 'bg-green-100 text-green-700 border-green-200',
  status_changed: 'bg-blue-100 text-blue-700 border-blue-200',
  rescheduled: 'bg-amber-100 text-amber-700 border-amber-200',
  provider_changed: 'bg-purple-100 text-purple-700 border-purple-200',
  locked: 'bg-gray-100 text-gray-700 border-gray-200',
  unlocked: 'bg-gray-100 text-gray-700 border-gray-200',
  deleted: 'bg-red-100 text-red-700 border-red-200',
  modified: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const AppointmentLogSheet: React.FC<AppointmentLogSheetProps> = ({
  open,
  onOpenChange,
  appointmentId,
  patientName,
}) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && appointmentId) {
      fetchLogs();
    }
  }, [open, appointmentId, clinicId]);

  const [people, setPeople] = useState<{ doctor: string | null; therapist: string | null; bookedBy: string | null; soldBy: string | null }>({ doctor: null, therapist: null, bookedBy: null, soldBy: null });

  const fetchLogs = async () => {
    setLogs([]);
    if (!appointmentId || !clinicId) return;
    
    setLoading(true);
    try {
      const { data: appt, error: appointmentError } = await supabase.from('appointments')
        .select('doctor_id, therapist_id, created_by').eq('id', appointmentId).eq('clinic_id', clinicId).maybeSingle();
      if (appointmentError) throw appointmentError;
      if (!appt) return;
      const { data, error } = await supabase.from('appointment_logs').select('*')
        .eq('appointment_id', appointmentId).order('created_at', { ascending: false });
      if (error) throw error;
      const rows: any[] = data || [];
      // Sellers come from this visit's bill lines (and the bill header).
      const { data: bills } = await supabase.from('invoices')
        .select('sold_by_user_id, invoice_items(sold_by)')
        .eq('token_id', appointmentId).eq('clinic_id', clinicId).neq('status', 'cancelled');
      const sellerIds = Array.from(new Set((bills || []).flatMap((b: any) => [
        b.sold_by_user_id, ...((b.invoice_items || []).map((it: any) => it.sold_by)),
      ]).filter(Boolean))) as string[];
      const ids = Array.from(new Set([
        ...sellerIds,
        ...rows.map((r) => r.performed_by),
        (appt as any)?.doctor_id, (appt as any)?.therapist_id, (appt as any)?.created_by,
      ].filter(Boolean)));
      const names = new Map<string, string>();
      if (ids.length) {
        const { data: profs } = await supabase.from('profiles').select('id, full_name, email').in('id', ids as string[]);
        (profs || []).forEach((p: any) => names.set(p.id, p.full_name || p.email?.split('@')[0] || 'Staff'));
      }
      setPeople({
        doctor: names.get((appt as any)?.doctor_id) || null,
        therapist: names.get((appt as any)?.therapist_id) || null,
        bookedBy: names.get((appt as any)?.created_by) || null,
        soldBy: sellerIds.map((id) => names.get(id)).filter(Boolean).join(', ') || null,
      });
      setLogs(rows.map((r) => ({ ...r, performed_by_name: r.performed_by_name || names.get(r.performed_by) || null })));
    } catch (error) {
      console.error('Error fetching appointment logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const getActionLabel = (action: string): string => {
    const labels: Record<string, string> = {
      created: 'Created',
      status_changed: 'Status Changed',
      rescheduled: 'Rescheduled',
      provider_changed: 'Provider Changed',
      locked: 'Locked',
      unlocked: 'Unlocked',
      deleted: 'Deleted',
      modified: 'Modified',
      hard_deleted: 'Permanently Deleted',
    };
    return labels[action] || action.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg">
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Appointment Log
            {patientName && (
              <span className="text-muted-foreground font-normal">
                — {patientName}
              </span>
            )}
          </SheetTitle>
        </SheetHeader>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {([['Doctor', people.doctor], ['Performed by', people.therapist], ['Sold by', people.soldBy], ['Booked by', people.bookedBy]] as const).map(([k, v]) => (
            <div key={k} className="rounded-md border border-border bg-muted/40 p-2">
              <div className="text-muted-foreground">{k}</div>
              <div className="font-medium text-foreground truncate" title={v || ''}>{v || '—'}</div>
            </div>
          ))}
        </div>

        <ScrollArea className="h-[calc(100vh-190px)] mt-4 pr-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No activity logs found
            </div>
          ) : (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />

              <div className="space-y-4">
                {logs.map((log, index) => (
                  <div key={log.id} className="relative pl-10">
                    {/* Timeline dot */}
                    <div 
                      className={cn(
                        "absolute left-2 w-5 h-5 rounded-full border-2 bg-background flex items-center justify-center",
                        ACTION_COLORS[log.action] || 'border-gray-300'
                      )}
                    >
                      <div className="h-2 w-2 rounded-full bg-current" />
                    </div>

                    <div className="bg-card border rounded-lg p-3 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "text-xs",
                              ACTION_COLORS[log.action] || ''
                            )}
                          >
                            {ACTION_ICONS[log.action] || <Edit className="h-3 w-3" />}
                            <span className="ml-1">{getActionLabel(log.action)}</span>
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {format(new Date(log.created_at), 'MMM d, h:mm a')}
                        </span>
                      </div>

                      {log.action_details && (
                        <p className="text-sm text-foreground mt-2">
                          {log.action_details}
                        </p>
                      )}

                      {log.performed_by_name && (
                        <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                          <User className="h-3 w-3" />
                          <span>by {log.performed_by_name}</span>
                        </div>
                      )}

                      {/* Show status transition for status changes */}
                      {log.action === 'status_changed' && log.old_value && log.new_value && (
                        <div className="flex items-center gap-2 mt-2 text-xs">
                          <Badge variant="outline" className="bg-muted">
                            {log.old_value.status}
                          </Badge>
                          <span className="text-muted-foreground">→</span>
                          <Badge variant="outline" className="bg-primary/10 text-primary">
                            {log.new_value.status}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};
