import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface KpiAnomaly {
  id: string;
  metric: string;
  metric_label: string | null;
  value: number;
  z_score: number | null;
  direction: string | null;
  detected_for: string;
  acknowledged: boolean;
  branch_id: string | null;
}

export const useAnomalies = (clinicId?: string, branchId?: string | null, limit = 20) => {
  return useQuery({
    queryKey: ['kpi-anomalies', clinicId, branchId, limit],
    enabled: !!clinicId,
    queryFn: async (): Promise<KpiAnomaly[]> => {
      let q = supabase
        .from('kpi_anomalies')
        .select('id,metric,metric_label,value,z_score,direction,detected_for,acknowledged,branch_id')
        .eq('clinic_id', clinicId!)
        .eq('acknowledged', false)
        .order('detected_for', { ascending: false })
        .limit(limit);
      if (branchId) q = q.eq('branch_id', branchId);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as KpiAnomaly[];
    },
  });
};
