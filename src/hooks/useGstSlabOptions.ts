import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface GstSlabOption { percent: number; label: string }

/** Clinic GST settings (Masters → Tax rates) win; else Super Admin global GST master; else statutory slabs. */
export function useGstSlabOptions(clinicId?: string | null) {
  return useQuery({
    queryKey: ['gst-slab-options', clinicId ?? null],
    queryFn: async (): Promise<GstSlabOption[]> => {
      const dedupe = (rows: GstSlabOption[]) => {
        const m = new Map<number, GstSlabOption>();
        rows.forEach((r) => { if (Number.isFinite(r.percent) && !m.has(r.percent)) m.set(r.percent, r); });
        return [...m.values()].sort((a, b) => a.percent - b.percent);
      };
      if (clinicId) {
        const { data } = await supabase.from('clinic_tax_rates')
          .select('tax_name, tax_percent').eq('clinic_id', clinicId).eq('is_active', true).is('deleted_at', null);
        const rows = dedupe((data || []).map((r: any) => ({ percent: Number(r.tax_percent), label: r.tax_name || `${r.tax_percent}%` })));
        if (rows.length) return rows;
      }
      const { data: g } = await supabase.from('gst_rates')
        .select('rate_percent, description, rate_code').eq('is_active', true).order('display_order');
      const global = dedupe((g || []).map((r: any) => ({ percent: Number(r.rate_percent), label: r.description || r.rate_code || `${r.rate_percent}%` })));
      if (global.length) return global;
      return [0, 5, 12, 18, 28].map((p) => ({ percent: p, label: `${p}%` }));
    },
    staleTime: 5 * 60_000,
  });
}
