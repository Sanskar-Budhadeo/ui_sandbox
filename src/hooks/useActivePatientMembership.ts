import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { ActivePatientMembership } from '@/components/billing/core/membershipRules';

/** Fetch the patient's active membership (if any) joined with program snapshot. */
export function useActivePatientMembership(patientId?: string, clinicId?: string) {
  return useQuery({
    queryKey: ['active-patient-membership', patientId, clinicId],
    enabled: !!patientId && !!clinicId,
    queryFn: async (): Promise<ActivePatientMembership | null> => {
      const { data, error } = await supabase
        .from('patient_memberships')
        .select('*, program:membership_programs!patient_memberships_program_id_fkey(*)')
        .eq('patient_id', patientId!)
        .eq('status', 'active')
        .order('end_date', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) return null;
      if (!data) return null;
      const program: any = (data as any).program;
      if (!program) return null;
      if (clinicId && program.clinic_id !== clinicId) return null;
      return {
        id: (data as any).id,
        patient_id: (data as any).patient_id,
        program_id: (data as any).program_id,
        points_balance: Number((data as any).points_balance ?? 0),
        points_expire_at: (data as any).points_expire_at ?? null,
        last_benefit_used_at: (data as any).last_benefit_used_at ?? null,
        end_date: (data as any).end_date ?? null,
        program: {
          id: program.id,
          program_name: program.program_name,
          weekday_discount_percent: Number(program.weekday_discount_percent ?? 0),
          weekend_discount_percent: Number(program.weekend_discount_percent ?? 0),
          initial_points: Number(program.initial_points ?? 0),
          point_percent: Number(program.point_percent ?? 0),
          point_value: Number(program.point_value ?? 1),
          point_duration_days: Number(program.point_duration_days ?? 365),
          applies_to: program.applies_to ?? [],
          discount_type: program.discount_type ?? 'percent',
          max_discount_amount: program.max_discount_amount,
          min_bill_amount: Number(program.min_bill_amount ?? 0),
          benefit_interval_days: program.benefit_interval_days,
          tax_inclusive: program.tax_inclusive ?? true,
          applicability_items: Array.isArray(program.applicability_items) ? program.applicability_items : [],
        },
      };
    },
  });
}
