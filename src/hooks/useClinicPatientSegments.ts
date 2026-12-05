import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type SegmentKey = 'total' | 'new_30' | 'repeat' | 'inactive_30' | 'inactive_90' | 'member';

export interface SegmentCounts {
  total: number;
  new_30: number;
  repeat: number;
  inactive_30: number;
  inactive_90: number;
  member: number;
}

export const useClinicPatientSegments = (clinicId?: string | null, branchId?: string | null) => {
  return useQuery({
    queryKey: ['patient-segments', clinicId, branchId],
    enabled: !!clinicId,
    queryFn: async (): Promise<SegmentCounts> => {
      const { data, error } = await supabase.rpc('patient_segment_counts', {
        _clinic_id: clinicId!,
        _branch_id: branchId || undefined,
      } as any);
      if (error) throw error;
      const row: any = Array.isArray(data) ? data[0] : data;
      return {
        total: Number(row?.total ?? 0),
        new_30: Number(row?.new_30 ?? 0),
        repeat: Number(row?.repeat_count ?? 0),
        inactive_30: Number(row?.inactive_30 ?? 0),
        inactive_90: Number(row?.inactive_90 ?? 0),
        member: Number(row?.member ?? 0),
      };
    },
  });
};
