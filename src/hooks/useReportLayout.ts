import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type ReportLayoutSection = {
  key: string;
  label: string;
  order: number;
  visible: boolean;
};

export type ReportLayout = {
  sections: ReportLayoutSection[];
  settings: Record<string, boolean>;
};

const EMPTY: ReportLayout = { sections: [], settings: {} };

/**
 * DB-driven report layout (managed in Super Admin → AI Prompts & Report Studio).
 * Falls back to an empty layout, in which case callers should render their
 * default section order.
 */
export function useReportLayout(portal: string, reportType: string, audience = 'patient') {
  const query = useQuery({
    queryKey: ['report-layout', portal, reportType, audience],
    queryFn: async (): Promise<ReportLayout> => {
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

      // Audience-aware: use the requested audience row, fall back to the
      // patient row only while a dedicated row is missing.
      let data = await fetchRow(audience);
      if (!data && audience !== 'patient') data = await fetchRow('patient');
      if (!data) return EMPTY;

      const sections = Array.isArray(data.sections) ? (data.sections as ReportLayoutSection[]) : [];
      return {
        sections: [...sections].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
        settings: (data.settings ?? {}) as Record<string, boolean>,
      };
    },
    staleTime: 5 * 60 * 1000,
  });

  const layout = query.data ?? EMPTY;

  return {
    ...query,
    layout,
    /** true when no layout row exists (caller should use its own defaults) */
    isUnconfigured: layout.sections.length === 0,
    isSectionVisible: (key: string) => {
      const section = layout.sections.find((s) => s.key === key);
      return section ? section.visible : true;
    },
    sectionLabel: (key: string, fallback: string) =>
      layout.sections.find((s) => s.key === key)?.label ?? fallback,
    setting: (key: string, fallback = true) =>
      layout.settings[key] === undefined ? fallback : layout.settings[key],
    orderedSections: layout.sections.filter((s) => s.visible),
  };
}
