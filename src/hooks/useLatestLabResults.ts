import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface LatestLabResult {
  id: string;
  order_id: string;
  test_name: string;
  test_category: string | null;
  result_value: string | null;
  result_numeric: number | null;
  unit: string | null;
  normal_range: string | null;
  is_abnormal: boolean;
  abnormality_type: string | null;
  interpretation: string | null;
  attachment_urls: string[];
  completed_at: string | null;
  age_days: number;
  is_stale: boolean;
}

export interface UseLatestLabResultsOptions {
  freshnessDays?: number;
}

/**
 * Returns the latest completed lab result per distinct test_name for a patient.
 * Marks results older than `freshnessDays` (default 90) as stale.
 */
export function useLatestLabResults(
  patientId: string | undefined,
  options: UseLatestLabResultsOptions = {}
) {
  const freshnessDays = options.freshnessDays ?? 90;

  return useQuery({
    queryKey: ['latest-lab-results', patientId, freshnessDays],
    enabled: !!patientId,
    queryFn: async (): Promise<LatestLabResult[]> => {
      if (!patientId) return [];

      const { data: orders, error: oErr } = await supabase
        .from('lab_test_orders')
        .select('id, test_name, test_category, completed_at, status')
        .eq('patient_id', patientId)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false });
      if (oErr) throw oErr;
      if (!orders || orders.length === 0) return [];

      const orderIds = orders.map((o: any) => o.id);
      const { data: results, error: rErr } = await supabase
        .from('lab_test_results')
        .select('*')
        .in('order_id', orderIds);
      if (rErr) throw rErr;

      const resultMap = new Map<string, any>();
      (results || []).forEach((r: any) => resultMap.set(r.order_id, r));

      const seen = new Set<string>();
      const now = Date.now();
      const out: LatestLabResult[] = [];

      for (const order of orders as any[]) {
        const key = (order.test_name || '').trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        const r = resultMap.get(order.id);
        if (!r) continue;
        seen.add(key);
        const completed_at = order.completed_at;
        const age_days = completed_at
          ? Math.floor((now - new Date(completed_at).getTime()) / 86400000)
          : 9999;
        out.push({
          id: r.id,
          order_id: order.id,
          test_name: order.test_name,
          test_category: order.test_category,
          result_value: r.result_value,
          result_numeric: r.result_numeric,
          unit: r.unit,
          normal_range: r.normal_range,
          is_abnormal: !!r.is_abnormal,
          abnormality_type: r.abnormality_type,
          interpretation: r.interpretation,
          attachment_urls: Array.isArray(r.attachment_urls) ? (r.attachment_urls as string[]) : [],
          completed_at,
          age_days,
          is_stale: age_days > freshnessDays,
        });
      }
      return out;
    },
  });
}
