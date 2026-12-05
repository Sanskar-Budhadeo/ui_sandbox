import { loadClinicAnalysis } from '@/lib/patients/clinicAnalysis';
import { useClinicAdminAuth } from '@/shared/hooks/useClinicAdminAuth';
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, Sparkles } from 'lucide-react';
import { format, subDays } from 'date-fns';
import { NextBestActionCard } from './overview/NextBestActionCard';
import { MetricsStrip, formatShortDate } from './overview/MetricsStrip';
import { AlertsOrdersCard } from './overview/AlertsOrdersCard';
import { PatientJourneyTab } from '@/doctor/components/DermaSheet/PatientJourneyTab';
import { PatientAISummaryDialog } from '../PatientAISummaryDialog';
import { STATUS_META, type AppointmentStatusCode } from '@/lib/appointmentStatus';
import { useSearchParams } from 'react-router-dom';

interface Props {
  patientId: string;
  appointmentId?: string | null;
}

const OverviewTab: React.FC<Props> = ({ patientId }) => {
  const { clinicId } = useClinicAdminAuth();
  const [, setSearchParams] = useSearchParams();
  const [aiOpen, setAiOpen] = useState(false);

  const { data: risk } = useQuery({
    queryKey: ['patient-overview-risk', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const ninety = subDays(new Date(), 90).toISOString();
      const today = new Date().toISOString();
      const [overdueRes, noShowsRes] = await Promise.all([
        supabase
          .from('invoices')
          .select('id, balance_amount')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .neq('payment_status', 'paid')
          .gt('balance_amount', 0)
          .lt('due_date', today),
        supabase
          .from('appointments')
          .select('id', { count: 'exact', head: true })
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('status', 'no_show')
          .gte('appointment_date', ninety),
      ]);
      const overdueAmt = (overdueRes.data || []).reduce(
        (s: number, i: any) => s + (Number(i.balance_amount) || 0), 0
      );
      return {
        overdueAmount: overdueAmt,
        overdueCount: overdueRes.data?.length || 0,
        noShowCount: noShowsRes.count || 0,
      };
    },
  });

  const { data: careGap } = useQuery({
    queryKey: ['patient-overview-caregap', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const thirty = subDays(new Date(), 30).toISOString();
      const { data } = await supabase
        .from('patient_consents')
        .select('id, created_at, consent_templates(template_name), appointments!inner(clinic_id)')
        .eq('patient_id', patientId).eq('appointments.clinic_id', clinicId)
        .or('consent_status.eq.pending,consent_status.is.null')
        .is('signature_data', null)
        .lt('created_at', thirty)
        .order('created_at', { ascending: true })
        .limit(1);
      return data?.[0] || null;
    },
  });

  const { data: lastScan } = useQuery({
    queryKey: ['patient-overview-lastscan', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const data = await loadClinicAnalysis(patientId, clinicId);
      return data[0] || null;
    },
  });

  const { data: lastVisit } = useQuery({
    queryKey: ['patient-overview-lastvisit', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const { data } = await supabase
        .from('appointments')
        .select('id, appointment_date, status, ai_scan_status')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('appointment_date', { ascending: false })
        .limit(1);
      return (data?.[0] as any) || null;
    },
  });

  const { data: visitCount } = useQuery({
    queryKey: ['patient-overview-visit-count', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const { count } = await supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', patientId).eq('clinic_id', clinicId);
      return count || 0;
    },
  });

  const { data: revenueData } = useQuery({
    queryKey: ['patient-overview-revenue', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const { data } = await supabase
        .from('invoices')
        .select('paid_amount')
        .eq('patient_id', patientId).eq('clinic_id', clinicId);
      const total = (data || []).reduce((s: number, i: any) => s + Number(i.paid_amount || 0), 0);
      return total;
    },
  });

  const { data: timeline } = useQuery({
    queryKey: ['patient-overview-timeline', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const { data } = await supabase
        .from('appointments')
        .select('id, appointment_date, appointment_type, status, visit_type')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('appointment_date', { ascending: false })
        .limit(6);
      return (data as any[]) || [];
    },
  });

  const { data: clinical } = useQuery({
    queryKey: ['patient-overview-clinical', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) throw new Error("Clinic context missing");
      const [sp, cs] = await Promise.all([
        supabase.from('patient_skin_profiles').select('fitzpatrick_type, skin_type, known_allergies').eq('patient_id', patientId).eq('clinic_id', clinicId).limit(1),
        supabase.from('derma_case_sheets').select('primary_diagnosis, visit_date, created_at').eq('patient_id', patientId).eq('clinic_id', clinicId).order('created_at', { ascending: false }).limit(10),
      ]);
      const profile: any = sp.data?.[0] || null;
      const dx = Array.from(new Set((cs.data || []).map((r: any) => r.primary_diagnosis).filter(Boolean))) as string[];
      return { profile, dx };
    },
  });

  const riskFlags = (risk?.overdueCount || 0) + (risk?.noShowCount || 0);
  const riskTone =
    riskFlags === 0 ? 'excellent' : (risk?.overdueCount || 0) > 0 ? 'critical' : 'poor';
  const scanTone =
    lastScan?.overall_health_score == null ? 'neutral'
      : lastScan.overall_health_score >= 85 ? 'excellent'
      : lastScan.overall_health_score >= 70 ? 'good'
      : lastScan.overall_health_score >= 50 ? 'average'
      : 'poor';
  const ambientLive = lastVisit?.ai_scan_status === 'in_progress' || lastVisit?.status === 'in_progress';
  const totalRevenue = revenueData || 0;

  const metrics = [
    {
      label: 'Risk',
      value: riskFlags === 0 ? 'Low' : `${riskFlags} flag${riskFlags === 1 ? '' : 's'}`,
      tone: riskTone as any,
      hint: risk?.overdueAmount ? `₹${risk.overdueAmount.toLocaleString()} overdue` : undefined,
    },
    {
      label: 'Gaps',
      value: careGap ? 'Open' : 'None',
      tone: (careGap ? 'average' : 'excellent') as any,
    },
    {
      label: 'Last Scan',
      value: lastScan ? formatShortDate(lastScan.created_at) : '—',
      tone: scanTone as any,
      hint: lastScan?.overall_health_score != null ? `Score ${Math.round(lastScan.overall_health_score)}` : undefined,
    },
    {
      label: 'Voice',
      value: ambientLive ? 'Live' : 'Idle',
      tone: (ambientLive ? 'good' : 'neutral') as any,
    },
  ];

  return (
    <div className="space-y-3">
      {(() => {
        const allergies: string[] = clinical?.profile?.known_allergies || [];
        const skin = clinical?.profile?.fitzpatrick_type || clinical?.profile?.skin_type;
        const dx = clinical?.dx || [];
        const tiles = [
          { label: 'Active diagnoses', value: dx.length ? String(dx.length) : 'None', hint: dx.slice(0, 2).join(', ') || 'No diagnosis recorded', alert: false },
          { label: 'Allergies', value: allergies.length ? `${allergies.length} known` : 'None recorded', hint: allergies.slice(0, 3).join(', ') || '—', alert: allergies.length > 0 },
          { label: 'Skin type', value: skin ? `Type ${String(skin).replace(/^type\s*/i, '')}` : '—', hint: 'Fitzpatrick', alert: false },
          { label: 'Last visit', value: lastVisit ? format(new Date(lastVisit.appointment_date), 'dd MMM yyyy') : '—', hint: `${visitCount || 0} visits total`, alert: false },
        ];
        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {tiles.map((t) => (
              <Card key={t.label} className={t.alert ? 'border-destructive/50 bg-destructive/5' : 'border-border'}>
                <CardContent className="p-3">
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{t.label}</p>
                  <p className={`text-base font-semibold ${t.alert ? 'text-destructive' : 'text-foreground'}`}>{t.value}</p>
                  <p className="text-xs text-muted-foreground truncate" title={t.hint}>{t.hint}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        );
      })()}
      <MetricsStrip
        metrics={metrics}
        action={
          <Button size="sm" className="gap-1.5" onClick={() => setAiOpen(true)}>
            <Sparkles className="h-3.5 w-3.5" /> AI Insights
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left — Timeline, Next Best Action, Alerts & Orders */}
        <div className="lg:col-span-7 space-y-3">
          <Card className="border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" /> Patient Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {!timeline || timeline.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No visits recorded</p>
              ) : (
                <div className="relative pl-4 max-h-[200px] overflow-y-auto">
                  <div className="absolute left-1.5 top-1 bottom-1 w-px bg-border" />
                  <div className="space-y-2.5">
                    {timeline.map((v: any) => {
                      const meta = STATUS_META[(v.status as AppointmentStatusCode)] ?? STATUS_META.scheduled;
                      const StatusIcon = meta.icon;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSearchParams({ tab: 'appointments', appointmentId: v.id })}
                          className="relative flex items-start gap-3 w-full text-left rounded-md p-1 -mx-1 hover:bg-muted/50 transition-colors cursor-pointer"
                        >
                          <div className="absolute -left-3 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-medium truncate capitalize">
                                {v.appointment_type?.replace(/_/g, ' ') || 'Visit'}
                              </p>
                              <Badge variant="outline" className={`text-[10px] shrink-0 gap-1 ${meta.pill}`}>
                                <StatusIcon className="h-3 w-3" />
                                {meta.label}
                              </Badge>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {format(new Date(v.appointment_date), 'dd MMM yyyy, hh:mm a')}
                              {v.visit_type && ` · ${v.visit_type}`}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <NextBestActionCard patientId={patientId} />
          <AlertsOrdersCard patientId={patientId} />
        </div>

        {/* Right — Patient Journey (Financials, BI, Scoring Trends, Procedures) */}
        <div className="lg:col-span-5">
          <PatientJourneyTab patientId={patientId} doctorId="" defaultExpandAll />
        </div>
      </div>

      <PatientAISummaryDialog open={aiOpen} onOpenChange={setAiOpen} patientId={patientId} />
    </div>
  );
};

export default OverviewTab;
