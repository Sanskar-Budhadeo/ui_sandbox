import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  RefreshCw,
  Zap,
  AlertTriangle,
  Link2,
  Lightbulb,
  Info,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { HealthInsight } from "@/hooks/useCrossAnalysisInsights";
import { useNavigate } from "react-router-dom";

interface QuietInsightsListProps {
  insights: HealthInsight[];
  isLoading?: boolean;
  isGenerating?: boolean;
  onRegenerate?: () => void;
  onGenerate?: () => void;
  source?: "ai" | "default" | string | null;
  maxVisible?: number;
  dense?: boolean;
}

type InsightType = HealthInsight["type"];

/**
 * Quiet Cards palette — each insight type gets a soft tonal surface that
 * mirrors the Bento Wellness category-light tones used by BentoTile.
 */
const typeMeta: Record<
  InsightType,
  {
    label: string;
    surface: string;     // soft tinted background (matches BentoTile light tones)
    accent: string;      // left accent stripe color (via before:)
    iconBg: string;      // icon orb background
    iconText: string;    // icon color
    labelText: string;   // type label color
    Icon: typeof AlertTriangle;
  }
> = {
  warning: {
    label: "Watch",
    surface: "bg-scoring-average/10",
    accent: "before:bg-scoring-average",
    iconBg: "bg-scoring-average/15",
    iconText: "text-scoring-average",
    labelText: "text-scoring-average",
    Icon: AlertTriangle,
  },
  connection: {
    label: "Connection",
    surface: "bg-category-skin-light",
    accent: "before:bg-category-skin",
    iconBg: "bg-category-skin/15",
    iconText: "text-category-skin",
    labelText: "text-category-skin",
    Icon: Link2,
  },
  recommendation: {
    label: "Recommendation",
    surface: "bg-category-cosmetic-light",
    accent: "before:bg-category-cosmetic",
    iconBg: "bg-category-cosmetic/15",
    iconText: "text-category-cosmetic",
    labelText: "text-category-cosmetic",
    Icon: Lightbulb,
  },
  info: {
    label: "Insight",
    surface: "bg-muted/60",
    accent: "before:bg-muted-foreground/40",
    iconBg: "bg-muted",
    iconText: "text-muted-foreground",
    labelText: "text-muted-foreground",
    Icon: Info,
  },
};

const formatCategory = (c: string) =>
  c ? c.charAt(0).toUpperCase() + c.slice(1).toLowerCase() : c;

const SkeletonCard = ({ dense }: { dense: boolean }) => (
  <div
    className={cn(
      "rounded-2xl bg-muted/40",
      dense ? "p-2.5" : "p-4",
    )}
  >
    <div className="flex items-start gap-3">
      <div
        className={cn(
          "rounded-xl bg-muted animate-pulse shrink-0",
          dense ? "w-6 h-6" : "w-8 h-8",
        )}
      />
      <div className="flex-1 space-y-2">
        <div className="h-2 w-20 bg-muted rounded animate-pulse" />
        <div className="h-3 w-3/4 bg-muted rounded animate-pulse" />
        <div className="h-2 w-full bg-muted/70 rounded animate-pulse" />
      </div>
    </div>
  </div>
);

export const QuietInsightsList = ({
  insights,
  isLoading = false,
  isGenerating = false,
  onRegenerate,
  onGenerate,
  source,
  maxVisible = 3,
  dense = false,
}: QuietInsightsListProps) => {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  const sorted = useMemo(() => {
    const order: Record<InsightType, number> = {
      warning: 0,
      connection: 1,
      recommendation: 2,
      info: 3,
    };
    return [...insights].sort((a, b) => {
      const ao = order[a.type] ?? 9;
      const bo = order[b.type] ?? 9;
      if (ao !== bo) return ao - bo;
      return (b.relatedCategories?.length || 0) - (a.relatedCategories?.length || 0);
    });
  }, [insights]);

  const visible = expanded ? sorted : sorted.slice(0, maxVisible);
  const hiddenCount = Math.max(0, sorted.length - maxVisible);

  return (
    <div className={cn(dense ? "p-3" : "p-5")}>
      {/* Header — quiet, no chrome */}
      <div className={cn("flex items-center justify-between", dense ? "mb-3" : "mb-4")}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={cn(
              "rounded-xl bg-scoring-excellent/10 text-scoring-excellent flex items-center justify-center shrink-0",
              dense ? "w-7 h-7" : "w-9 h-9",
            )}
          >
            <Sparkles className={cn(dense ? "w-3.5 h-3.5" : "w-4 h-4")} />
          </div>
          <div className="min-w-0">
            <h3
              className={cn(
                "font-semibold text-foreground leading-tight truncate",
                dense ? "text-sm" : "text-base",
              )}
            >
              AI Health Insights
            </h3>
            <p className={cn("text-muted-foreground mt-0.5 truncate", dense ? "text-[10px]" : "text-xs")}>
              {isLoading
                ? "Analyzing your data…"
                : sorted.length > 0
                ? `${sorted.length} personalized ${sorted.length === 1 ? "finding" : "findings"}`
                : "Personalized recommendations"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {source === "ai" && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full bg-foreground text-background font-medium",
                dense ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]",
              )}
            >
              <Zap className={cn(dense ? "w-2 h-2" : "w-2.5 h-2.5")} />
              AI
            </span>
          )}
          {onRegenerate && (
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "p-0 text-muted-foreground hover:text-foreground hover:bg-transparent",
                dense ? "h-6 w-6" : "h-7 w-7",
              )}
              onClick={onRegenerate}
              disabled={isGenerating}
              aria-label="Refresh insights"
            >
              <RefreshCw
                className={cn(
                  dense ? "h-3 w-3" : "h-3.5 w-3.5",
                  isGenerating && "animate-spin",
                )}
              />
            </Button>
          )}
        </div>
      </div>

      {/* Body */}
      {isLoading ? (
        <div className={cn(dense ? "space-y-2" : "space-y-2.5")}>
          <SkeletonCard dense={dense} />
          <SkeletonCard dense={dense} />
        </div>
      ) : sorted.length === 0 ? (
        <div className={cn("text-center", dense ? "py-6" : "py-10")}>
          <div
            className={cn(
              "rounded-2xl bg-scoring-excellent/10 text-scoring-excellent flex items-center justify-center mx-auto mb-3",
              dense ? "w-10 h-10" : "w-12 h-12",
            )}
          >
            <Sparkles className={cn(dense ? "w-4 h-4" : "w-5 h-5")} />
          </div>
          <p
            className={cn(
              "font-semibold text-foreground mb-1",
              dense ? "text-xs" : "text-sm",
            )}
          >
            No insights yet
          </p>
          <p className="text-[11px] text-muted-foreground mb-3 max-w-xs mx-auto leading-relaxed">
            Add a scan or generate sample analyses to unlock personalized recommendations.
          </p>
          {onGenerate && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full text-xs h-8"
              onClick={onGenerate}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-3 h-3 mr-1.5 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3 mr-1.5" />
                  Generate insights
                </>
              )}
            </Button>
          )}
        </div>
      ) : (
        <motion.div
          className={cn(dense ? "space-y-2" : "space-y-2.5")}
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
          }}
        >
          {visible.map((insight, i) => {
            const meta = typeMeta[insight.type] ?? typeMeta.info;
            const Icon = meta.Icon;
            const cats = (insight.relatedCategories || []).map(formatCategory);
            const confidencePct =
              typeof insight.confidence === "number"
                ? Math.round(insight.confidence * 100)
                : null;

            return (
              <motion.div
                key={`${insight.title}-${i}`}
                variants={{
                  hidden: { opacity: 0, y: 6 },
                  visible: { opacity: 1, y: 0 },
                }}
                whileHover={{ y: -1 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
                className={cn(
                  // Quiet Card — borderless, soft tinted surface, left accent stripe
                  "group relative overflow-hidden rounded-2xl",
                  "before:absolute before:left-0 before:top-3 before:bottom-3 before:w-1 before:rounded-full",
                  meta.surface,
                  meta.accent,
                  dense ? "p-2.5 pl-3.5" : "p-3.5 pl-4",
                )}
              >
                <div className={cn("flex items-start", dense ? "gap-2.5" : "gap-3")}>
                  <div
                    className={cn(
                      "rounded-xl flex items-center justify-center shrink-0",
                      meta.iconBg,
                      meta.iconText,
                      dense ? "w-7 h-7" : "w-8 h-8",
                    )}
                  >
                    <Icon className={cn(dense ? "w-3 h-3" : "w-3.5 h-3.5")} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div
                      className={cn(
                        "flex items-center gap-2 flex-wrap",
                        dense ? "mb-0.5" : "mb-1",
                      )}
                    >
                      <span
                        className={cn(
                          "uppercase tracking-widest font-semibold",
                          dense ? "text-[9px]" : "text-[10px]",
                          meta.labelText,
                        )}
                      >
                        {meta.label}
                      </span>
                      {cats.length > 0 && (
                        <span
                          className={cn(
                            "text-muted-foreground/80",
                            dense ? "text-[9px]" : "text-[10px]",
                          )}
                        >
                          · {cats.join(" · ")}
                        </span>
                      )}
                      {!dense && confidencePct !== null && (
                        <span className="ml-auto text-[10px] text-muted-foreground/70 tabular-nums">
                          {confidencePct}%
                        </span>
                      )}
                    </div>
                    <div
                      className={cn(
                        "font-semibold text-foreground leading-snug",
                        dense ? "text-xs mb-0.5" : "text-sm mb-1",
                      )}
                    >
                      {insight.title}
                    </div>
                    <p
                      className={cn(
                        "text-muted-foreground leading-relaxed",
                        dense ? "text-[11px] line-clamp-2" : "text-xs",
                      )}
                    >
                      {insight.description}
                    </p>
                  </div>
                </div>
              </motion.div>
            );
          })}

          {hiddenCount > 0 && !expanded && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className={cn(
                "w-full rounded-xl bg-muted/40 hover:bg-muted/70 text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 font-medium",
                dense ? "py-1.5 text-[10px] mt-0.5" : "py-2.5 text-xs mt-1",
              )}
            >
              Show {hiddenCount} more
              <ChevronDown className="w-3 h-3" />
            </button>
          )}

          {sorted.length > 0 && (
            <button
              type="button"
              onClick={() => navigate("/reports")}
              className={cn(
                "w-full text-muted-foreground hover:text-foreground transition-colors inline-flex items-center justify-center gap-1.5 font-medium",
                dense ? "py-1 text-[10px]" : "py-2 text-xs mt-1",
              )}
            >
              View all reports
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </motion.div>
      )}
    </div>
  );
};

export default QuietInsightsList;
