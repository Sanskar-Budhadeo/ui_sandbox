import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface SegmentFilter {
  gender?: 'male' | 'female' | 'other';
  age_min?: number;
  age_max?: number;
  has_membership?: boolean;
  last_visit_before_days?: number;
  visited_within_days?: number;
  visited_between_days?: [number, number];
  registered_within_days?: number;
  has_birthday?: boolean;
  has_anniversary?: boolean;
  visited_year?: number;
  avg_spend_min?: number;
  avg_spend_max?: number;
  visits_per_month_min?: number;
}

async function segmentPage(clinicId: string, filter: SegmentFilter, limit: number, offset = 0) {
  if (!clinicId) return { total: 0, rows: [] as any[] };
  const { data, error } = await supabase.rpc('get_clinic_segment_customers', {
    p_clinic_id: clinicId, p_filter: filter as any, p_limit: limit, p_offset: offset,
  });
  if (error) throw error;
  return data as unknown as { total: number; rows: any[] };
}

export async function fetchSegmentCount(clinicId: string, filter: SegmentFilter): Promise<number> {
  return (await segmentPage(clinicId, filter, 0)).total;
}

export async function fetchSegmentCustomers(clinicId: string, filter: SegmentFilter) {
  const rows: any[] = [];
  for (let offset = 0; ; offset += 500) {
    const page = await segmentPage(clinicId, filter, 500, offset);
    rows.push(...page.rows);
    if (page.rows.length < 500 || rows.length >= page.total) return rows;
  }
}

export function useSegmentCount(clinicId: string | undefined, segmentId: string, filter: SegmentFilter) {
  return useQuery({
    queryKey: ['segment-count', clinicId, segmentId, filter],
    enabled: !!clinicId,
    queryFn: () => clinicId ? fetchSegmentCount(clinicId, filter) : Promise.resolve(0),
    staleTime: 60_000,
  });
}
