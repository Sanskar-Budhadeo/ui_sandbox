import { Sparkles, FileClock } from "lucide-react";

/**
 * Detects whether a targeted-skin analysis payload conforms to the
 * Medikno DermAI Vision v1 schema (classification + abcde + image_quality).
 */
export function isDermAIVisionSchema(data: any): boolean {
  const payload = data?.analysis_data ?? data?.unified_analysis_data ?? data;
  if (!payload || typeof payload !== "object") return false;
  if (payload.schema_version === "medikno_dermai_vision_v1") return true;
  return Boolean(payload.classification && payload.abcde && payload.image_quality);
}

export interface ReportSchemaBadgeInfo {
  label: string;
  tone: "primary" | "muted";
  version: string | null;
}

export function getReportSchemaBadge(data: any): ReportSchemaBadgeInfo {
  const payload = data?.analysis_data ?? data?.unified_analysis_data ?? data;
  if (isDermAIVisionSchema(payload)) {
    const v = payload?.prompt_version ? `v${payload.prompt_version}` : "v1";
    return { label: `DermAI Vision · ${v}`, tone: "primary", version: v };
  }
  return { label: "Standard Report", tone: "muted", version: null };
}

interface Props {
  data: any;
  className?: string;
}

/**
 * Small chip that surfaces the report schema (Medikno DermAI Vision vs Legacy).
 * Uses semantic tokens only.
 */
export function ReportSchemaBadge({ data, className = "" }: Props) {
  const info = getReportSchemaBadge(data);
  const Icon = info.tone === "primary" ? Sparkles : FileClock;
  const toneClasses =
    info.tone === "primary"
      ? "border-primary/30 bg-primary/10 text-primary"
      : "border-border bg-muted text-muted-foreground";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase ${toneClasses} ${className}`}
      title={
        info.tone === "primary"
          ? "Generated with Medikno DermAI Vision"
          : "Rendered from the standard analysis report schema"
      }
    >
      <Icon className="h-3 w-3" />
      {info.label}
    </span>
  );
}
