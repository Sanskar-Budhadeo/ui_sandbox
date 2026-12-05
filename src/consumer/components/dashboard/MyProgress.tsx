import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { TrendingUp, TrendingDown, Minus, ImageOff, Camera, Sparkles } from "lucide-react";
import { format } from "date-fns";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/consumer/hooks/useAuth";
import {
  useProgressData,
  PROGRESS_METRICS,
  type ProgressType,
  type ProgressPoint,
} from "@/consumer/hooks/useProgressData";
import { getScoringTextColor } from "@/components/ui/scoring-colors";

const TYPE_LABELS: Record<ProgressType, string> = {
  skin: "Skin",
  hair: "Hair",
};

function DeltaChip({ delta }: { delta: number | null }) {
  if (delta === null || Number.isNaN(delta)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        <Minus className="h-3 w-3" /> No change data
      </span>
    );
  }
  const rounded = Math.round(delta * 10) / 10;
  if (rounded === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
        <Minus className="h-3 w-3" /> No change
      </span>
    );
  }
  const improved = rounded > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        improved
          ? "bg-scoring-excellent/10 text-scoring-excellent"
          : "bg-scoring-poor/10 text-scoring-poor"
      )}
    >
      {improved ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {improved ? "+" : ""}
      {rounded}
    </span>
  );
}

function MetricTrendCard({
  label,
  points,
  dataKey,
}: {
  label: string;
  points: ProgressPoint[];
  dataKey: string;
}) {
  const chartData = points
    .filter((p) => p.metrics[dataKey] !== null && p.metrics[dataKey] !== undefined)
    .map((p) => ({
      date: format(new Date(p.createdAt), "MMM d"),
      value: p.metrics[dataKey] as number,
    }));

  const first = chartData[0]?.value ?? null;
  const latest = chartData[chartData.length - 1]?.value ?? null;
  const delta = first !== null && latest !== null ? latest - first : null;

  if (chartData.length === 0) return null;

  return (
    <Card className="p-3 border-border/60 bg-card">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-semibold text-foreground">{label}</span>
        <DeltaChip delta={delta} />
      </div>
      {chartData.length > 1 ? (
        <div className="h-20 -ml-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" axisLine={false} tickLine={false} />
              <YAxis hide domain={["dataMin - 5", "dataMax + 5"]} />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="text-[11px] text-muted-foreground py-4 text-center">
          Take another scan to see this trend
        </p>
      )}
    </Card>
  );
}

function BeforeAfterComparison({ points }: { points: ProgressPoint[] }) {
  const [compareMode, setCompareMode] = useState<"first-latest" | "prev-latest">("first-latest");

  if (points.length < 2) return null;

  const latest = points[points.length - 1];
  const earlier = compareMode === "first-latest" ? points[0] : points[points.length - 2];

  const Frame = ({ point, tag }: { point: ProgressPoint; tag: string }) => (
    <div className="flex-1 min-w-0">
      <div className="aspect-square w-full rounded-xl overflow-hidden bg-muted border border-border/60 flex items-center justify-center">
        {point.imageUrl ? (
          <img src={point.imageUrl} alt={`${tag} scan`} className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-1 text-muted-foreground">
            <ImageOff className="h-6 w-6" />
            <span className="text-[10px]">No image</span>
          </div>
        )}
      </div>
      <div className="mt-1.5 text-center">
        <p className="text-[11px] font-semibold text-foreground">{tag}</p>
        <p className="text-[10px] text-muted-foreground">
          {format(new Date(point.createdAt), "MMM d, yyyy")}
        </p>
        {point.overallScore !== null && (
          <p className={cn("text-[11px] font-bold", getScoringTextColor(point.overallScore))}>
            Score {point.overallScore}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <Card className="p-3 border-border/60 bg-card">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-foreground">Before &amp; After</span>
        <div className="flex items-center gap-1 p-0.5 rounded-full bg-muted/70 border border-border/50">
          <button
            onClick={() => setCompareMode("first-latest")}
            aria-pressed={compareMode === "first-latest"}
            className={cn(
              "h-6 px-2.5 rounded-full text-[10.5px] font-medium transition-colors",
              compareMode === "first-latest" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            )}
          >
            First vs Latest
          </button>
          <button
            onClick={() => setCompareMode("prev-latest")}
            aria-pressed={compareMode === "prev-latest"}
            disabled={points.length < 3}
            className={cn(
              "h-6 px-2.5 rounded-full text-[10.5px] font-medium transition-colors disabled:opacity-40",
              compareMode === "prev-latest" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
            )}
          >
            Previous vs Latest
          </button>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Frame point={earlier} tag={compareMode === "first-latest" ? "First" : "Previous"} />
        <div className="text-muted-foreground text-xs shrink-0">→</div>
        <Frame point={latest} tag="Latest" />
      </div>
    </Card>
  );
}

function ProgressSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-28 rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-56 rounded-xl bg-muted" />
    </div>
  );
}

interface MyProgressProps {
  className?: string;
}

export const MyProgress = ({ className }: MyProgressProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data, isLoading } = useProgressData(user?.id);
  const [activeType, setActiveType] = useState<ProgressType>("skin");

  const availableTypes = useMemo(() => {
    if (!data) return [] as ProgressType[];
    return (["skin", "hair"] as ProgressType[]).filter((t) => data[t].points.length > 0);
  }, [data]);

  const effectiveType = availableTypes.includes(activeType) ? activeType : availableTypes[0];

  if (isLoading) {
    return (
      <section className={cn("space-y-3", className)}>
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-primary" /> My Progress
        </h2>
        <ProgressSkeleton />
      </section>
    );
  }

  if (!data || availableTypes.length === 0) {
    return (
      <section className={cn("space-y-3", className)}>
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-primary" /> My Progress
        </h2>
        <Card className="p-6 text-center border-dashed border-border/60 bg-card">
          <Camera className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm font-medium text-foreground">Take your first scan</p>
          <p className="text-xs text-muted-foreground mt-1 mb-4">
            Track how your skin and hair change over time with trend charts and before/after photos.
          </p>
          <Button onClick={() => navigate("/scan")} className="rounded-full">
            Start a scan
          </Button>
        </Card>
      </section>
    );
  }

  const series = data[effectiveType];
  const points = series.points;
  const metrics = PROGRESS_METRICS[effectiveType];

  const first = points[0];
  const latest = points[points.length - 1];
  const overallDelta =
    points.length > 1 && first.overallScore !== null && latest.overallScore !== null
      ? latest.overallScore - first.overallScore
      : null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn("space-y-3", className)}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-primary" /> My Progress
        </h2>
        {availableTypes.length > 1 && (
          <div className="flex items-center gap-1 p-0.5 rounded-full bg-muted/70 border border-border/50">
            {availableTypes.map((t) => (
              <button
                key={t}
                onClick={() => setActiveType(t)}
                aria-pressed={effectiveType === t}
                className={cn(
                  "h-7 px-3 rounded-full text-[11.5px] font-medium transition-colors",
                  effectiveType === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                )}
              >
                {TYPE_LABELS[t]}
              </button>
            ))}
          </div>
        )}
      </div>

      {points.length < 2 ? (
        <Card className="p-5 text-center border-dashed border-border/60 bg-card">
          <p className="text-sm font-medium text-foreground">One scan so far</p>
          <p className="text-xs text-muted-foreground mt-1 mb-3">
            Take another {TYPE_LABELS[effectiveType].toLowerCase()} scan to unlock trends and before/after comparisons.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            onClick={() => navigate(`/scan?mode=${effectiveType}`)}
          >
            Scan again
          </Button>
        </Card>
      ) : (
        <>
          <Card className="p-3 border-border/60 bg-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-muted-foreground">Overall {TYPE_LABELS[effectiveType]} Score</p>
                <p className={cn("text-lg font-bold", latest.overallScore !== null ? getScoringTextColor(latest.overallScore) : "text-foreground")}>
                  {latest.overallScore ?? "—"}
                </p>
              </div>
              <DeltaChip delta={overallDelta} />
            </div>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {metrics.map((m) => (
              <MetricTrendCard key={m.key} label={m.label} points={points} dataKey={m.key} />
            ))}
          </div>

          <BeforeAfterComparison points={points} />
        </>
      )}
    </motion.section>
  );
};

export default MyProgress;
