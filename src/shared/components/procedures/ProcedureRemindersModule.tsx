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
    <div className="space-y-6">
      {isError && <div role="alert" className="flex items-center gap-2 text-destructive">
        Unable to load reminders.
        <Button variant="outline" size="sm" onClick={() => refetch()}>Retry</Button>
      </div>}
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => regenerateMutation.mutate()}
            disabled={regenerateMutation.isPending}
            className="h-9"
          >
            <RefreshCw className={`h-4 w-4 mr-1.5 ${regenerateMutation.isPending ? 'animate-spin' : ''}`} />
            Regenerate Content
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card
          className={`cursor-pointer transition-all ${activeTab === 'all' ? 'border-primary shadow-sm' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2.5 rounded-lg bg-primary/10">
              <Bell className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{reminders.length}</p>
              <p className="text-xs text-muted-foreground">Total Reminders</p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={`cursor-pointer transition-all ${activeTab === 'pending' ? 'border-amber-500 shadow-sm' : ''}`}
          onClick={() => setActiveTab('pending')}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2.5 rounded-lg bg-amber-500/10">
              <Clock className="h-5 w-5 text-amber-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{pendingCount}</p>
              <p className="text-xs text-muted-foreground">Pending Dispatch</p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={`cursor-pointer transition-all ${activeTab === 'sent' ? 'border-emerald-500 shadow-sm' : ''}`}
          onClick={() => setActiveTab('sent')}
        >
          <CardContent className="flex items-center gap-3 p-4">
            <div className="p-2.5 rounded-lg bg-emerald-500/10">
              <CheckCircle className="h-5 w-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">{sentCount}</p>
              <p className="text-xs text-muted-foreground">Delivered / Sent</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by patient, procedure, or reminder type..."
                className="pl-9 h-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[150px] h-9">
                <Filter className="h-4 w-4 mr-2 text-muted-foreground" />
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
              <SelectTrigger className="w-full md:w-[150px] h-9">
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
        </CardContent>
      </Card>

      {/* Reminders Table */}
      <Card>
        <CardHeader className="py-4 px-6 border-b">
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Bell className="h-4 w-4" />
              Reminders Queue ({filteredReminders.length})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredReminders.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Bell className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <p className="font-medium text-foreground">No procedure reminders found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Reminders scheduled after procedure bookings will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Procedure / Type</TableHead>
                    <TableHead>Doctor</TableHead>
                    <TableHead>Date / Schedule</TableHead>
                    <TableHead>Channel</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredReminders.map((reminder) => {
                    const status = getEffectiveStatus(reminder);
                    const channel = getEffectiveChannel(reminder);
                    const dateStr = reminder.reminder_date || reminder.scheduled_time;

                    return (
                      <TableRow key={reminder.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-1.5">
                            <User className="h-3.5 w-3.5 text-muted-foreground" />
                            <span>{reminder.patient?.full_name || 'Patient'}</span>
                          </div>
                          {reminder.patient?.phone && (
                            <span className="text-xs text-muted-foreground pl-5 block">
                              {reminder.patient.phone}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-sm">
                            {reminder.procedure_name || reminder.reminder_type || 'Follow-Up Reminder'}
                          </div>
                          {reminder.reminder_type && (
                            <span className="text-xs text-muted-foreground capitalize">
                              {reminder.reminder_type.replace('_', ' ')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          {reminder.doctor?.full_name || '—'}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {dateStr ? format(new Date(dateStr), 'dd MMM yyyy, HH:mm') : '—'}
                        </TableCell>
                        <TableCell>{getChannelBadge(channel)}</TableCell>
                        <TableCell>{getStatusBadge(status)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            {reminder.reminder_content && (
                              <Dialog>
                                <DialogTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-8 w-8 p-0"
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
                                variant="outline"
                                className="h-8 px-2.5 text-xs"
                                onClick={() => sendMutation.mutate(reminder.id)}
                                disabled={sendMutation.isPending}
                              >
                                <Send className="h-3 w-3 mr-1" />
                                Send
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
