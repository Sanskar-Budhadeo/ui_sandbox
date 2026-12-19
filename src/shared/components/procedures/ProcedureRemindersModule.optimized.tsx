import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { format } from 'date-fns';
import {
  Bell,
  Search,
  Filter,
  Clock,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Loader2,
  Send,
  Calendar,
  User,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { WhatsAppPreview } from './WhatsAppPreview';
import { loadProcedureReminders } from '@/lib/auditedQueries';
import { doctorClinicId } from '@/lib/doctorClinic';

export interface ProcedureReminderRecord {
  id: string;
  patient_id?: string;
  doctor_id?: string;
  booking_id?: string;
  procedure_name?: string;
  reminder_type?: string;
  reminder_content?: string;
  reminder_date?: string;
  scheduled_time?: string;
  sent_at?: string | null;
  channel?: 'whatsapp' | 'sms' | 'email' | string;
  delivery_method?: 'whatsapp' | 'sms' | 'email' | string;
  status?: 'pending' | 'sent' | 'failed' | 'cancelled' | string;
  delivery_status?: 'pending' | 'sent' | 'failed' | 'cancelled' | string;
  patient?: { id: string; full_name?: string; phone?: string } | null;
  doctor?: { id: string; full_name?: string } | null;
}

export interface ProcedureRemindersModuleProps {
  clinicId?: string;
  doctorId?: string;
  selectedBranchId?: string;
  title?: string;
  subtitle?: string;
}

export const ProcedureRemindersModule: React.FC<ProcedureRemindersModuleProps> = ({
  clinicId,
  doctorId,
  selectedBranchId,
  title = 'Procedure Reminders',
  subtitle = 'View and manage pre-procedure, post-procedure, and follow-up reminders',
}) => {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'sent'>('all');
  const [previewContent, setPreviewContent] = useState<string | null>(null);

  // Send single reminder
  const sendMutation = useMutation({
    mutationFn: async (reminderId: string) => {
      const { data, error } = await supabase.functions.invoke('send-whatsapp-reminder', {
        body: { reminder_id: reminderId },
      });
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.error || 'Failed to send');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['procedure-reminders'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-procedure-reminders'] });
      toast.success('WhatsApp reminder sent successfully');
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to send reminder');
    },
  });

  // Regenerate all content
  const regenerateMutation = useMutation({
    mutationFn: async () => {
      const scopedClinicId = clinicId || await doctorClinicId(doctorId);
      const { data, error } = await supabase.functions.invoke('regenerate-reminder-content', {
        body: { clinic_id: scopedClinicId, doctor_id: doctorId, branch_id: selectedBranchId },
      });
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.message || 'Regeneration failed');
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['procedure-reminders'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-procedure-reminders'] });
      toast.success(`Successfully updated ${data?.updated_count || 'all'} reminders`);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to regenerate reminder content');
    },
  });

  // Query reminders
  const { data: reminders = [], isLoading, isError, refetch } = useQuery<ProcedureReminderRecord[]>({
    queryKey: ['clinic-procedure-reminders', clinicId, doctorId, selectedBranchId, statusFilter, channelFilter],
    queryFn: async () => {
      const scopedClinicId = clinicId || await doctorClinicId(doctorId);
      return loadProcedureReminders({ clinicId: scopedClinicId, doctorId,
        branchId: selectedBranchId, status: statusFilter, channel: channelFilter });
    },
    enabled: !!(clinicId || doctorId),
  });

  const getEffectiveStatus = (r: ProcedureReminderRecord): string => {
    return r.status || r.delivery_status || 'pending';
  };

  const getEffectiveChannel = (r: ProcedureReminderRecord): string => {
    return r.channel || r.delivery_method || 'whatsapp';
  };

  const filteredReminders = reminders.filter((r) => {
    const effectiveStatus = getEffectiveStatus(r);
    if (activeTab === 'pending' && effectiveStatus !== 'pending') return false;
    if (activeTab === 'sent' && effectiveStatus !== 'sent') return false;

    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const patientName = r.patient?.full_name?.toLowerCase() || '';
    const procedureName = r.procedure_name?.toLowerCase() || '';
    const reminderType = r.reminder_type?.toLowerCase() || '';
    return patientName.includes(q) || procedureName.includes(q) || reminderType.includes(q);
  });

  const pendingCount = reminders.filter((r) => getEffectiveStatus(r) === 'pending').length;
  const sentCount = reminders.filter((r) => getEffectiveStatus(r) === 'sent').length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <Badge variant="outline" className="gap-1 bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300">
            <Clock className="h-3 w-3" /> Pending
          </Badge>
        );
      case 'sent':
      case 'delivered':
        return (
          <Badge className="gap-1 bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300">
            <CheckCircle className="h-3 w-3" /> Sent
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="destructive" className="gap-1">
            <XCircle className="h-3 w-3" /> Failed
          </Badge>
        );
      case 'cancelled':
        return (
          <Badge variant="secondary" className="gap-1">
            <XCircle className="h-3 w-3" /> Cancelled
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getChannelBadge = (channel: string) => {
    switch (channel.toLowerCase()) {
      case 'whatsapp':
        return <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40">WhatsApp</Badge>;
      case 'sms':
        return <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40">SMS</Badge>;
      case 'email':
        return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40">Email</Badge>;
      default:
        return <Badge variant="outline">{channel}</Badge>;
    }
  };

  return (
    <div className="min-h-full bg-white px-4 py-5 sm:px-6 space-y-5">
      {isError && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-sm text-destructive">
          Unable to load reminders.
          <Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">{title}</h1>
          <p className="text-sm text-neutral-500 mt-0.5">{subtitle}</p>
        </div>
        <div className="shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={() => regenerateMutation.mutate()}
            disabled={regenerateMutation.isPending}
            className="h-9 px-3.5 rounded-lg border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150 text-xs sm:text-sm font-medium"
          >
            <RefreshCw className={`h-4 w-4 mr-1.5 ${regenerateMutation.isPending ? 'animate-spin' : ''}`} />
            Regenerate Content
          </Button>
        </div>
      </div>

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-neutral-200 rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`px-4 py-3 flex items-center gap-3 text-left transition-colors ${
            activeTab === 'all' ? 'bg-[#FAF8F4]' : 'bg-white hover:bg-[#FAF8F4]/50'
          }`}
        >
          <div className="h-9 w-9 rounded-lg bg-[#FAF8F4] border border-neutral-200 flex items-center justify-center shrink-0">
            <Bell className="h-4 w-4 text-neutral-800" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{reminders.length}</div>
            <div className="text-xs text-neutral-500 mt-1">Total Reminders</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`px-4 py-3 flex items-center gap-3 text-left transition-colors ${
            activeTab === 'pending' ? 'bg-[#FAF8F4]' : 'bg-white hover:bg-[#FAF8F4]/50'
          }`}
        >
          <div className="h-9 w-9 rounded-lg bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
            <Clock className="h-4 w-4 text-amber-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{pendingCount}</div>
            <div className="text-xs text-neutral-500 mt-1">Pending Dispatch</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sent')}
          className={`px-4 py-3 flex items-center gap-3 text-left transition-colors ${
            activeTab === 'sent' ? 'bg-[#FAF8F4]' : 'bg-white hover:bg-[#FAF8F4]/50'
          }`}
        >
          <div className="h-9 w-9 rounded-lg bg-emerald-50 border border-emerald-200/80 flex items-center justify-center shrink-0">
            <CheckCircle className="h-4 w-4 text-emerald-700" />
          </div>
          <div>
            <div className="text-lg font-bold text-neutral-950 leading-none tabular-nums">{sentCount}</div>
            <div className="text-xs text-neutral-500 mt-1">Delivered / Sent</div>
          </div>
        </button>
      </div>

      {/* Compact Toolbar + Reminder Queue */}
      <Card className="rounded-xl border border-neutral-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-3.5 border-b border-neutral-200 bg-[#FAF8F4]/60 flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400 pointer-events-none" />
            <Input
              placeholder="Search by patient, procedure, or reminder type..."
              className="pl-9 h-9 rounded-lg border-neutral-200 bg-white focus-visible:ring-neutral-950 text-sm"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[150px] h-9 rounded-lg border-neutral-200 bg-white text-xs sm:text-sm">
                <Filter className="h-3.5 w-3.5 mr-1.5 text-neutral-500" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>

            <Select value={channelFilter} onValueChange={setChannelFilter}>
              <SelectTrigger className="w-full sm:w-[150px] h-9 rounded-lg border-neutral-200 bg-white text-xs sm:text-sm">
                <SelectValue placeholder="Channel" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Channels</SelectItem>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
                <SelectItem value="sms">SMS</SelectItem>
                <SelectItem value="email">Email</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Queue Header */}
        <div className="px-4 py-2.5 border-b border-neutral-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-neutral-600">
            <Bell className="h-3.5 w-3.5" />
            <span>Reminders Queue ({filteredReminders.length})</span>
          </div>
        </div>

        {/* Queue Rows */}
        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-5 w-5 animate-spin text-neutral-500" />
          </div>
        ) : filteredReminders.length === 0 ? (
          <div className="text-center py-10 px-4 text-neutral-500">
            <Bell className="h-8 w-8 mx-auto mb-2 text-neutral-300" />
            <p className="text-sm font-medium text-neutral-900">No procedure reminders found</p>
            <p className="text-xs text-neutral-500 mt-1">
              Reminders scheduled after procedure bookings will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-neutral-100">
            {filteredReminders.map((reminder) => {
              const status = getEffectiveStatus(reminder);
              const channel = getEffectiveChannel(reminder);
              const dateStr = reminder.reminder_date || reminder.scheduled_time;

              return (
                <div
                  key={reminder.id}
                  className="p-3.5 sm:px-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-[#FAF8F4]/60 transition-colors"
                >
                  {/* Left: Procedure + Patient + Doctor + Schedule */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-neutral-950">
                        {reminder.procedure_name || reminder.reminder_type || 'Follow-Up Reminder'}
                      </span>
                      {reminder.reminder_type && (
                        <span className="text-[11px] text-neutral-500 capitalize">
                          · {reminder.reminder_type.replace('_', ' ')}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600">
                      <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800">
                        <User className="h-3.5 w-3.5 text-neutral-400" />
                        {reminder.patient?.full_name || 'Patient'}
                        {reminder.patient?.phone ? ` (${reminder.patient.phone})` : ''}
                      </span>
                      <span className="text-neutral-500">
                        Doctor: <span className="text-neutral-700">{reminder.doctor?.full_name || '—'}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-neutral-500 tabular-nums">
                        <Calendar className="h-3 w-3 text-neutral-400" />
                        {dateStr ? format(new Date(dateStr), 'dd MMM yyyy, HH:mm') : '—'}
                      </span>
                    </div>
                  </div>

                  {/* Right: Channel + Status + Actions */}
                  <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-neutral-100 shrink-0">
                    <div className="flex items-center gap-1.5">
                      {getChannelBadge(channel)}
                      {getStatusBadge(status)}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {reminder.reminder_content && (
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 w-8 p-0 rounded-lg border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-950 hover:text-white hover:border-neutral-950 transition-all duration-150"
                              title="Preview Reminder"
                              onClick={() => setPreviewContent(reminder.reminder_content || '')}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-md">
                            <DialogHeader>
                              <DialogTitle>Reminder Message Preview</DialogTitle>
                            </DialogHeader>
                            <div className="pt-2 flex justify-center">
                              <WhatsAppPreview content={reminder.reminder_content} />
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}

                      {status === 'pending' && (
                        <Button
                          size="sm"
                          className="h-8 px-3.5 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 text-xs font-semibold"
                          onClick={() => sendMutation.mutate(reminder.id)}
                          disabled={sendMutation.isPending}
                        >
                          <Send className="h-3 w-3 mr-1.5" />
                          Send
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
