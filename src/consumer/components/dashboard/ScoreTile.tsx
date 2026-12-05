import { BentoTile } from "./BentoTile";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

type Tone = "skin" | "hair" | "medicine" | "cosmetic" | "diet";

const iconBgByTone: Record<Tone, string> = {
  skin: "bg-category-skin/15 text-category-skin",
  hair: "bg-category-hair/15 text-category-hair",
  medicine: "bg-category-medicine/15 text-category-medicine",
  cosmetic: "bg-category-cosmetic/15 text-category-cosmetic",
  diet: "bg-scoring-excellent/15 text-scoring-excellent",
};

interface ScoreTileProps {
  tone: Tone;
  label: string;
  icon: LucideIcon;
  score: number | null | undefined;
  trend?: { direction: "up" | "down" | "flat"; text: string } | null;
  sparkline?: number[];
  onClick?: () => void;
  variant?: "default" | "compact";
}

const borderByTone: Record<Tone, string> = {
  skin: "border-l-category-skin",
  hair: "border-l-category-hair",
  medicine: "border-l-category-medicine",
  cosmetic: "border-l-category-cosmetic",
  diet: "border-l-scoring-excellent",
};

const textByTone: Record<Tone, string> = {
  skin: "text-category-skin",
  hair: "text-category-hair",
  medicine: "text-category-medicine",
  cosmetic: "text-category-cosmetic",
  diet: "text-scoring-excellent",
};

export const ScoreTile = ({
  tone,
  label,
  icon: Icon,
  score,
  trend,
  sparkline,
  onClick,
  variant = "default",
}: ScoreTileProps) => {
  const hasScore = typeof score === "number" && score > 0;

  if (variant === "compact") {
    return (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "w-full flex items-center justify-between px-3 py-2 rounded-xl bg-card border border-border border-l-4 hover:bg-muted/40 transition-colors text-left",
          borderByTone[tone],
        )}
      >
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
        <span className={cn("text-lg font-bold tabular-nums", textByTone[tone])}>
          {hasScore ? Math.round(score!) : "—"}
        </span>
      </button>
    );
  }

  const TrendIcon =
    trend?.direction === "up" ? TrendingUp : trend?.direction === "down" ? TrendingDown : Minus;
  const trendColor =
    trend?.direction === "up"
      ? "text-scoring-excellent"
      : trend?.direction === "down"
      ? "text-scoring-poor"
      : "text-muted-foreground";

  // BentoTile doesn't know about the "diet" tone — fall back to "white" for it.
  const bentoTone = tone === "diet" ? "white" : tone;

  return (
    <BentoTile tone={bentoTone} interactive={!!onClick} onClick={onClick} className="flex flex-col justify-between min-h-[160px]">
      <div className="flex items-start justify-between">
        <div className={cn("w-10 h-10 rounded-2xl flex items-center justify-center", iconBgByTone[tone])}>
          <Icon className="w-5 h-5" strokeWidth={2.2} />
        </div>
        {trend && (
          <div className={cn("flex items-center gap-1 text-xs font-medium", trendColor)}>
            <TrendIcon className="w-3 h-3" />
            {trend.text}
          </div>
        )}
      </div>
      <div className="mt-4">
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
          {label}
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-4xl font-bold tracking-tight text-foreground">
            {hasScore ? Math.round(score!) : "—"}
          </span>
          {hasScore && <span className="text-sm text-muted-foreground">/100</span>}
        </div>
      </div>
      {sparkline && sparkline.length > 1 && (
        <Sparkline data={sparkline} tone={tone} />
      )}
    </BentoTile>
  );
};

const strokeByTone: Record<Tone, string> = {
  skin: "hsl(var(--category-skin))",
  hair: "hsl(var(--category-hair))",
  medicine: "hsl(var(--category-medicine))",
  cosmetic: "hsl(var(--category-cosmetic))",
  diet: "hsl(var(--scoring-excellent))",
};

const Sparkline = ({ data, tone }: { data: number[]; tone: Tone }) => {
  const w = 100;
  const h = 24;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / range) * h;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="absolute bottom-3 right-3 w-20 h-6 opacity-80" preserveAspectRatio="none">
      <polyline points={points} fill="none" stroke={strokeByTone[tone]} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
