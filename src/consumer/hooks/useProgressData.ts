import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ProgressType = "skin" | "hair";

export interface ProgressPoint {
  id: string;
  createdAt: string;
  overallScore: number | null;
  metrics: Record<string, number | null>;
  imageUrl: string | null;
}

export interface ProgressSeries {
  type: ProgressType;
  points: ProgressPoint[];
}

// Sub-metrics pulled directly from real columns on skin_analysis / hair_analysis.
// (No invented fields — these exist as numeric columns on each table.)
const SKIN_METRIC_COLUMNS: { key: string; label: string }[] = [
  { key: "hydration_level", label: "Hydration" },
  { key: "elasticity_score", label: "Elasticity" },
  { key: "pigmentation_score", label: "Pigmentation" },
];

const HAIR_METRIC_COLUMNS: { key: string; label: string }[] = [
  { key: "hydration_score", label: "Hydration" },
  { key: "follicle_density", label: "Follicle Density" },
  { key: "cuticle_layer_health", label: "Cuticle Health" },
];

export const PROGRESS_METRICS: Record<ProgressType, { key: string; label: string }[]> = {
  skin: SKIN_METRIC_COLUMNS,
  hair: HAIR_METRIC_COLUMNS,
};

async function fetchScanImages(scanIds: string[]): Promise<Record<string, string | null>> {
  if (scanIds.length === 0) return {};
  const { data } = await supabase.from("scans").select("id, image_url").in("id", scanIds);
  const map: Record<string, string | null> = {};
  (data || []).forEach((s) => {
    map[s.id] = s.image_url;
  });
  return map;
}

export const useProgressData = (userId: string | undefined) => {
  return useQuery({
    queryKey: ["consumer-progress-data", userId],
    queryFn: async (): Promise<Record<ProgressType, ProgressSeries>> => {
      const empty: Record<ProgressType, ProgressSeries> = {
        skin: { type: "skin", points: [] },
        hair: { type: "hair", points: [] },
      };
      if (!userId) return empty;

      const [skinRes, hairRes] = await Promise.all([
        supabase
          .from("skin_analysis")
          .select(
            "id, created_at, overall_health_score, hydration_level, elasticity_score, pigmentation_score, scan_id"
          )
          .eq("user_id", userId)
          .eq("is_active", true)
          .order("created_at", { ascending: true }),
        supabase
          .from("hair_analysis")
          .select(
            "id, created_at, overall_health_score, hydration_score, follicle_density, cuticle_layer_health, scan_id"
          )
          .eq("user_id", userId)
          .eq("is_active", true)
          .order("created_at", { ascending: true }),
      ]);

      const skinRows = skinRes.data || [];
      const hairRows = hairRes.data || [];

      // Resolve missing scan_id links via analysis_scans (same pattern as Reports.tsx)
      const skinIds = skinRows.map((r) => r.id);
      const hairIds = hairRows.map((r) => r.id);

      const [skinLinksRes, hairLinksRes] = await Promise.all([
        skinIds.length
          ? supabase
              .from("analysis_scans")
              .select("analysis_id, scan_id")
              .eq("analysis_type", "skin")
              .in("analysis_id", skinIds)
          : Promise.resolve({ data: [] as { analysis_id: string; scan_id: string }[] }),
        hairIds.length
          ? supabase
              .from("analysis_scans")
              .select("analysis_id, scan_id")
              .eq("analysis_type", "hair")
              .in("analysis_id", hairIds)
          : Promise.resolve({ data: [] as { analysis_id: string; scan_id: string }[] }),
      ]);

      const skinLinkMap: Record<string, string> = {};
      (skinLinksRes.data || []).forEach((l) => (skinLinkMap[l.analysis_id] = l.scan_id));
      const hairLinkMap: Record<string, string> = {};
      (hairLinksRes.data || []).forEach((l) => (hairLinkMap[l.analysis_id] = l.scan_id));

      const scanIdsToFetch = [
        ...skinRows.map((r) => r.scan_id || skinLinkMap[r.id]).filter(Boolean),
        ...hairRows.map((r) => r.scan_id || hairLinkMap[r.id]).filter(Boolean),
      ] as string[];

      const imageMap = await fetchScanImages(scanIdsToFetch);

      const skinPoints: ProgressPoint[] = skinRows.map((r) => {
        const scanId = r.scan_id || skinLinkMap[r.id];
        return {
          id: r.id,
          createdAt: r.created_at,
          overallScore: r.overall_health_score,
          metrics: {
            hydration_level: r.hydration_level,
            elasticity_score: r.elasticity_score,
            pigmentation_score: r.pigmentation_score,
          },
          imageUrl: scanId ? imageMap[scanId] || null : null,
        };
      });

      const hairPoints: ProgressPoint[] = hairRows.map((r) => {
        const scanId = r.scan_id || hairLinkMap[r.id];
        return {
          id: r.id,
          createdAt: r.created_at,
          overallScore: r.overall_health_score,
          metrics: {
            hydration_score: r.hydration_score,
            follicle_density: r.follicle_density,
            cuticle_layer_health: r.cuticle_layer_health,
          },
          imageUrl: scanId ? imageMap[scanId] || null : null,
        };
      });

      return {
        skin: { type: "skin", points: skinPoints },
        hair: { type: "hair", points: hairPoints },
      };
    },
    enabled: !!userId,
    staleTime: 30000,
  });
};
