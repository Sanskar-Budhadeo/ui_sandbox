import { supabase } from '@/integrations/supabase/client';

export type ReportSectionConfig = {
  key: string;
  label: string;
  order: number;
  visible: boolean;
};

export type ReportLayoutConfig = {
  sections: ReportSectionConfig[];
  settings: Record<string, boolean>;
};

const EMPTY: ReportLayoutConfig = { sections: [], settings: {} };
const cache = new Map<string, Promise<ReportLayoutConfig>>();

/**
 * Non-hook accessor for DB-driven report layouts (Super Admin → AI Prompts &
 * Report Studio). Used by PDF builders and other imperative code paths.
 * Missing rows resolve to an empty layout, in which case callers keep their
 * built-in defaults (everything visible).
 */
export async function fetchReportLayout(
  portal: string,
  reportType: string,
  audience = 'patient',
): Promise<ReportLayoutConfig> {
  const key = `${portal}:${reportType}:${audience}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const promise = (async (): Promise<ReportLayoutConfig> => {
    try {
      const fetchRow = async (aud: string) => {
        const { data, error } = await (supabase as any)
          .from('report_layouts')
          .select('sections, settings')
          .eq('portal', portal)
          .eq('report_type', reportType)
          .eq('audience', aud)
          .eq('is_active', true)
          .maybeSingle();
        return error ? null : data;
      };

      let data = await fetchRow(audience);
      if (!data && audience !== 'patient') data = await fetchRow('patient');
      if (!data) return EMPTY;
      const sections = Array.isArray(data.sections) ? (data.sections as ReportSectionConfig[]) : [];
      return {
        sections: [...sections].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
        settings: (data.settings ?? {}) as Record<string, boolean>,
      };
    } catch {
      return EMPTY;
    }
  })();

  cache.set(key, promise);
  return promise;
}

/** Section-key → visible map; unknown keys default to visible. */
export async function fetchReportSectionVisibility(
  portal: string,
  reportType: string,
  audience = 'patient',
): Promise<Record<string, boolean>> {
  const layout = await fetchReportLayout(portal, reportType, audience);
  const map: Record<string, boolean> = {};
  layout.sections.forEach((s) => {
    map[s.key] = s.visible !== false;
  });
  return map;
}

export function clearReportLayoutCache() {
  cache.clear();
}
