import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export type KpiAnomaly = {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  metric: string;
  metric_label: string;
  value: number;
  baseline_mean: number;
  baseline_stddev: number;
  z_score: number;
  direction: 'up' | 'down';
  detected_for: string;
  acknowledged: boolean;
  created_at: string;
  severity: 'warn' | 'critical';
};

export const useKpiAnomalies = (clinicId?: string, branchId?: string | null) => {
  return useQuery({
    queryKey: ['kpi-anomalies', clinicId, branchId || 'all'],
    enabled: !!clinicId,
    queryFn: async () => {
      // Include clinic-wide (branch_id is null) AND the selected branch's rows
      let q = supabase
        .from('kpi_anomalies')
        .select('*')
        .eq('clinic_id', clinicId!)
        .eq('acknowledged', false)
        .order('detected_for', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(40);
      if (branchId) q = q.or(`branch_id.eq.${branchId},branch_id.is.null`);
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as KpiAnomaly[];
    },
  });
};

export const useAcknowledgeAnomaly = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data: u } = await supabase.auth.getUser();
      const { error } = await supabase
        .from('kpi_anomalies')
        .update({ acknowledged: true, acknowledged_by: u.user?.id ?? null, acknowledged_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kpi-anomalies'] });
      toast.success('Anomaly acknowledged');
    },
    onError: (e: any) => toast.error(e.message || 'Failed to acknowledge'),
  });
};

export const useRunAnomalyDetection = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke('detect-kpi-anomalies', { body: {} });
      if (error) throw error;
      return data as { success: boolean; flagged: number };
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['kpi-anomalies'] });
      toast.success(`Scan complete — ${data?.flagged ?? 0} anomaly signal(s)`);
    },
    onError: (e: any) => toast.error(e.message || 'Scan failed'),
  });
};
