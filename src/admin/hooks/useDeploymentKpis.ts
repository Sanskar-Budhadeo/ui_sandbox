import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { timedQuery } from '@/lib/perf/queryTimer';

export interface ClinicDeploymentRow {
  id: string;
  clinic_name: string;
  created_at: string;
  is_active: boolean;
  assigned_officer_id: string | null;
  branches: number;
  businessHours: number;
  doctors: number;
  staff: number;
  procedures: number;
  proceduresMissingPrice: number;
  proceduresMissingHsn: number;
  rooms: number;
  appointments30d: number;
  invoices30d: number;
  firstAppointmentAt: string | null;
  stage: string;
  stagePercent: number;
  daysSinceCreated: number;
  liveSinceDays: number | null;
}

export interface PendingGpRow {
  id: string;
  full_name: string | null;
  email: string | null;
  specialization: string | null;
  created_at: string;
  daysPending: number;
}

export const SLA_DAYS = 7;


const STAGES = [
  'Clinic created',
  'Branch + hours',
  'Doctors added',
  'Staff added',
  'Services priced',
  'First appointment',
  'First invoice',
];

export const useDeploymentKpis = () => {
  return useQuery({
    queryKey: ['deployment-kpis'],
    queryFn: async () => {
      // All counters are aggregated in Postgres — the browser no longer pulls
      // tens of thousands of rows just to count them.
      const { data, error } = await timedQuery('admin.deploymentKpis', async () =>
        await supabase.rpc('get_deployment_kpis')
      );
      if (error) throw error;

      const payload = (data || {}) as {
        clinics?: any[];
        pendingGPs?: any[];
        pendingDoctorVerifications?: number;
      };

      const clinics: ClinicDeploymentRow[] = (payload.clinics || [])
        .map((c) => {
          const row = {
            id: c.id,
            clinic_name: c.clinic_name,
            created_at: c.created_at,
            is_active: c.is_active,
            assigned_officer_id: c.assigned_officer_id ?? null,
            branches: Number(c.branches) || 0,
            businessHours: Number(c.businessHours) || 0,
            doctors: Number(c.doctors) || 0,
            staff: Number(c.staff) || 0,
            procedures: Number(c.procedures) || 0,
            proceduresMissingPrice: Number(c.proceduresMissingPrice) || 0,
            proceduresMissingHsn: Number(c.proceduresMissingHsn) || 0,
            rooms: Number(c.rooms) || 0,
            appointments30d: Number(c.appointments30d) || 0,
            invoices30d: Number(c.invoices30d) || 0,
            firstAppointmentAt: c.firstAppointmentAt ?? null,
          };

          const checks = [
            true,
            row.branches > 0 && row.businessHours > 0,
            row.doctors > 0,
            row.staff > 0,
            row.procedures > 0 && row.proceduresMissingPrice === 0,
            row.appointments30d > 0,
            row.invoices30d > 0,
          ];
          const completed = checks.filter(Boolean).length;
          const stageIndex = Math.max(0, checks.findIndex((c) => !c) - 1);
          const daysSinceCreated = Math.floor(
            (Date.now() - new Date(c.created_at).getTime()) / (24 * 60 * 60 * 1000)
          );

          return {
            ...row,
            stage: checks.every(Boolean) ? 'Live' : STAGES[stageIndex === -1 ? 0 : stageIndex],
            stagePercent: checks.length ? Math.round((completed / checks.length) * 100) : 0,
            daysSinceCreated,
            liveSinceDays: row.firstAppointmentAt
              ? Math.floor(
                  (Date.now() - new Date(row.firstAppointmentAt).getTime()) / (24 * 60 * 60 * 1000)
                )
              : null,
          };
        });

      const live = clinics.filter((c) => c.invoices30d > 0 || c.appointments30d > 0);
      const onboarding = clinics.filter((c) => c.stagePercent < 100);
      const blocked = onboarding.filter((c) => c.daysSinceCreated > 7 && c.stagePercent < 70);
      const notTransacting = clinics.filter((c) => c.stagePercent >= 70 && c.appointments30d === 0);

      const pendingGPRows: PendingGpRow[] = (payload.pendingGPs || []).map((g: any) => ({
        id: g.id,
        full_name: g.full_name,
        email: g.email,
        specialization: g.specialization,
        created_at: g.created_at,
        daysPending: Math.floor(
          (Date.now() - new Date(g.created_at).getTime()) / (24 * 60 * 60 * 1000)
        ),
      }));

      const slaClinics = onboarding
        .filter((c) => c.daysSinceCreated > SLA_DAYS)
        .sort((a, b) => b.daysSinceCreated - a.daysSinceCreated);
      const slaGps = pendingGPRows
        .filter((g) => g.daysPending > SLA_DAYS)
        .sort((a, b) => b.daysPending - a.daysPending);

      const avgReadiness = clinics.length
        ? Math.round(clinics.reduce((sum, c) => sum + c.stagePercent, 0) / clinics.length)
        : 0;

      return {
        clinics,
        totals: {
          clinics: clinics.length,
          live: live.length,
          onboarding: onboarding.length,
          blocked: blocked.length,
          notTransacting: notTransacting.length,
          avgReadiness,
          pendingGPs: pendingGPRows.length,
          pendingDoctorVerifications: payload.pendingDoctorVerifications || 0,
          slaBreaches: slaClinics.length + slaGps.length,
        },
        blocked,
        notTransacting,
        pendingGPs: pendingGPRows,
        slaClinics,
        slaGps,
      };

    },
    staleTime: 60_000,
  });
};
