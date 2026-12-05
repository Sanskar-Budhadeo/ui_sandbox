import { loadClinicConsents } from '@/lib/patients/clinicConsents';
import { useClinic } from '@/hooks/useClinic';
import { patientProfileBase } from '@/lib/patientProfilePath';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';

interface Props {
  patientId: string;
}

export const NextBestActionCard: React.FC<Props> = ({ patientId }) => {
  const navigate = useNavigate();

  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { data: nba } = useQuery({
    queryKey: ['patient-nba', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return null;
      const today = new Date().toISOString();
      const [overdueInv, upcomingAppt, pendingConsent] = await Promise.all([
        supabase
          .from('invoices')
          .select('id, balance_amount, due_date')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .neq('payment_status', 'paid')
          .gt('balance_amount', 0)
          .lt('due_date', today)
          .order('due_date', { ascending: true })
          .limit(1),
        supabase
          .from('appointments')
          .select('id, appointment_date, appointment_type')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .gte('appointment_date', today)
          .order('appointment_date', { ascending: true })
          .limit(1),
        loadClinicConsents(patientId, clinicId, 'id, consent_status, signature_data, consent_templates(template_name)').then(rows => ({
          data: rows.filter(row => (!row.consent_status || row.consent_status === 'pending') && !row.signature_data), error: null,
        })),
      ]);

      for (const result of [overdueInv, upcomingAppt, pendingConsent]) if (result.error) throw result.error;

      if (overdueInv.data?.[0]) {
        const inv = overdueInv.data[0];
        return {
          title: 'Collect overdue payment',
          detail: `₹${Number(inv.balance_amount).toLocaleString()} overdue since ${format(new Date(inv.due_date as string), 'dd MMM')}`,
          cta: 'Open invoice',
          tab: 'invoices',
        };
      }
      if (pendingConsent.data?.[0]) {
        const c: any = pendingConsent.data[0];
        return {
          title: 'Capture pending consent',
          detail: c.consent_templates?.template_name || 'Consent awaiting signature',
          cta: 'Open consents',
          tab: 'consent',
        };
      }
      if (upcomingAppt.data?.[0]) {
        const a = upcomingAppt.data[0];
        return {
          title: 'Prepare for next visit',
          detail: `${a.appointment_type?.replace(/_/g, ' ') || 'Visit'} · ${format(new Date(a.appointment_date), 'dd MMM yyyy, hh:mm a')}`,
          cta: 'View appointments',
          tab: 'appointments',
        };
      }
      return {
        title: 'No urgent actions',
        detail: 'All caught up — schedule routine follow-up if appropriate.',
        cta: 'Book appointment',
        tab: 'appointments',
      };
    },
  });

  if (!nba) return null;

  return (
    <Card className="border-l-4 border-l-category-skin bg-category-skin/5 p-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-10 w-10 rounded-lg bg-category-skin/15 text-category-skin flex items-center justify-center shrink-0">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-category-skin font-semibold">
            Next Best Action
          </p>
          <p className="text-base font-bold text-foreground truncate">{nba.title}</p>
          <p className="text-xs text-muted-foreground truncate">{nba.detail}</p>
        </div>
      </div>
      <Button
        size="sm"
        onClick={() => navigate(`${patientProfileBase()}/${patientId}?tab=${nba.tab}`)}
        className="gap-1.5 shrink-0"
      >
        {nba.cta} <ArrowRight className="h-3.5 w-3.5" />
      </Button>
    </Card>
  );
};
