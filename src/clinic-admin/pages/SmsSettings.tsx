import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Loader2, Save, MessageSquare, Calendar, Megaphone, BarChart3 } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

type Prefs = {
  id?: string;
  clinic_id: string;
  booking_queue_alert: boolean;
  top_of_queue: boolean;
  second_in_queue: boolean;
  thirty_mins_before_start: boolean;
  fifteen_mins_before_start: boolean;
  move_down_in_queue: boolean;
  drop_from_queue: boolean;
  service_completion_with_bill: boolean;
  service_completion_without_bill: boolean;
  future_appointment: boolean;
  appointment_modification: boolean;
  appointment_cancel: boolean;
  auto_reminders_monthly: boolean;
  auto_offers_special_days: boolean;
  promotional_messages: boolean;
  bad_feedback: boolean;
  feedback_messages: boolean;
  otp_messages: boolean;
  daily_finance_report: boolean;
  form_messages: boolean;
};

const DEFAULTS: Omit<Prefs, 'clinic_id'> = {
  booking_queue_alert: true,
  top_of_queue: true,
  second_in_queue: true,
  thirty_mins_before_start: true,
  fifteen_mins_before_start: true,
  move_down_in_queue: false,
  drop_from_queue: true,
  service_completion_with_bill: true,
  service_completion_without_bill: false,
  future_appointment: true,
  appointment_modification: true,
  appointment_cancel: true,
  auto_reminders_monthly: true,
  auto_offers_special_days: false,
  promotional_messages: false,
  bad_feedback: true,
  feedback_messages: true,
  otp_messages: true,
  daily_finance_report: false,
  form_messages: true,
};

type Row = { key: keyof Omit<Prefs, 'id' | 'clinic_id'>; label: string; desc: string };

const GROUPS: { title: string; icon: React.ReactNode; rows: Row[] }[] = [
  {
    title: 'Booking & Queue Alerts',
    icon: <MessageSquare className="h-4 w-4" />,
    rows: [
      { key: 'booking_queue_alert', label: 'Booking / Queue Alert', desc: 'Send booking confirmation and queue status updates.' },
      { key: 'top_of_queue', label: 'Top of the Queue', desc: 'Notify the customer when they reach the top of the queue.' },
      { key: 'second_in_queue', label: '2nd in Queue', desc: 'Notify when the customer is second in queue.' },
      { key: 'thirty_mins_before_start', label: '30 Minutes Before Start', desc: 'Reminder 30 minutes before the service starts.' },
      { key: 'fifteen_mins_before_start', label: '15 Minutes Before Start', desc: 'Reminder 15 minutes before the service starts.' },
      { key: 'move_down_in_queue', label: 'Move Down in Queue', desc: 'Alert when the customer is moved down in the queue.' },
      { key: 'drop_from_queue', label: 'Drop from Queue', desc: 'Alert when the customer is dropped from the queue.' },
    ],
  },
  {
    title: 'Service & Appointment Alerts',
    icon: <Calendar className="h-4 w-4" />,
    rows: [
      { key: 'service_completion_with_bill', label: 'Service Completion with Bill Amount', desc: 'Send completion message including the bill amount.' },
      { key: 'service_completion_without_bill', label: 'Service Completion without Bill Amount', desc: 'Send completion message without bill amount.' },
      { key: 'future_appointment', label: 'Future Appointment', desc: 'Notify the customer of scheduled follow-up appointments.' },
      { key: 'appointment_modification', label: 'Appointment Modification', desc: 'Alert when an appointment is updated.' },
      { key: 'appointment_cancel', label: 'Appointment Cancel', desc: 'Alert when an appointment is cancelled.' },
    ],
  },
  {
    title: 'Marketing & Reminders',
    icon: <Megaphone className="h-4 w-4" />,
    rows: [
      { key: 'auto_reminders_monthly', label: 'Auto Reminders for Monthly Service', desc: 'Automatically remind customers of their monthly service.' },
      { key: 'auto_offers_special_days', label: 'Auto Offers on Special Days', desc: 'Send offer SMS on birthdays, anniversaries and special days.' },
      { key: 'promotional_messages', label: 'Promotional Messages', desc: 'Allow promotional texts for events, occasions and campaigns.' },
    ],
  },
  {
    title: 'Feedback & Reports',
    icon: <BarChart3 className="h-4 w-4" />,
    rows: [
      { key: 'bad_feedback', label: 'Bad Feedback', desc: 'Notify the business when a customer leaves negative feedback.' },
      { key: 'feedback_messages', label: 'Feedback Messages', desc: 'Request feedback from customers after a service is completed.' },
      { key: 'otp_messages', label: 'OTP Messages', desc: 'Send OTP SMS for verification and security.' },
      { key: 'daily_finance_report', label: 'Daily Finance Report', desc: 'Send a daily financial summary to the business.' },
      { key: 'form_messages', label: 'Form', desc: 'Send a link to the customer for submitting feedback forms.' },
    ],
  },
];

export default function SmsSettings() {
  const { clinicId } = useClinicAdminAuth();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Prefs | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['sms-alert-prefs', clinicId],
    queryFn: async (): Promise<Prefs> => {
      if (!clinicId) throw new Error('clinicId required');
      const { data, error } = await supabase
        .from('clinic_sms_alert_preferences' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return { clinic_id: clinicId, ...DEFAULTS };
      return data as unknown as Prefs;
    },
    enabled: !!clinicId,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (data) setDraft(data);
  }, [data]);

  const save = useMutation({
    mutationFn: async (next: Prefs) => {
      const payload: any = { ...next };
      delete payload.id;
      const { error } = await supabase
        .from('clinic_sms_alert_preferences' as any)
        .upsert(payload, { onConflict: 'clinic_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sms-alert-prefs', clinicId] });
      toast.success('SMS settings saved');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to save SMS settings'),
  });

  const setKey = (key: keyof Prefs, value: boolean) => {
    setDraft(prev => (prev ? { ...prev, [key]: value } : prev));
  };

  const allOn = useMemo(() => {
    if (!draft) return false;
    return GROUPS.every(g => g.rows.every(r => draft[r.key]));
  }, [draft]);

  const toggleAll = (value: boolean) => {
    if (!draft) return;
    const next = { ...draft };
    GROUPS.forEach(g => g.rows.forEach(r => { (next as any)[r.key] = value; }));
    setDraft(next);
  };

  if (isLoading || !draft) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FEFEFD] px-4 py-3">
        <div>
          <h1 className="sr-only">
            <MessageSquare className="h-6 w-6 text-primary" />
            SMS Settings
          </h1>
          <p className="text-xs text-stone-600">
            Enable or disable promotional and booking SMS alerts for your customers and business.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => toggleAll(!allOn)} className="border-stone-200 bg-white">
          {allOn ? 'Disable All' : 'Enable All'}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GROUPS.map(group => (
          <Card key={group.title} className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                {group.icon} {group.title}
              </CardTitle>
              <CardDescription>
                Toggle individual alerts within this category.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {group.rows.map(row => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3 rounded-md border border-stone-200 bg-[#FCFCFB] px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <Label className="text-sm font-medium text-slate-800">{row.label}</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">{row.desc}</p>
                  </div>
                  <Switch
                    checked={!!draft[row.key]}
                    onCheckedChange={(v) => setKey(row.key, v)}
                    className="shrink-0"
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <p className="text-xs text-stone-600">
          Changes apply to automated booking, reminder, and billing SMS alerts.
        </p>
        <Button onClick={() => save.mutate(draft)} disabled={save.isPending} className="bg-slate-900 hover:bg-slate-800 text-white">
          {save.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          {save.isPending ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
}
