/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import { BentoTile } from "./BentoTile";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Crown, Zap, Infinity as InfinityIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePlanCode, type PlanCode } from "@/hooks/usePlanCode";
import { useNavigate } from "react-router-dom";

const PLAN_META: Record<PlanCode, { label: string; Icon: any; className: string }> = {
  free:      { label: "Free",      Icon: Sparkles,     className: "bg-white/15 text-white border-white/25" },
  basic:     { label: "Basic",     Icon: Zap,          className: "bg-category-cosmetic/90 text-white border-white/20" },
  pro:       { label: "Pro",       Icon: Crown,        className: "bg-amber-400 text-amber-950 border-amber-300" },
  unlimited: { label: "Unlimited", Icon: InfinityIcon, className: "bg-gradient-to-r from-fuchsia-500 to-violet-600 text-white border-white/20" },
};

const PlanBadge = () => {
  const { planCode } = usePlanCode();
  const navigate = useNavigate();
  const meta = PLAN_META[planCode];
  const Icon = meta.Icon;
  return (
    <button
      onClick={() => navigate("/subscription")}
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide shadow-sm hover:scale-105 active:scale-95 transition-transform",
        meta.className,
      )}
      aria-label={`Current plan: ${meta.label}. Tap to manage.`}
    >
      <Icon className="w-3 h-3" />
      {meta.label}
    </button>
  );
};


interface HeroWellnessTileProps {
  greeting: string;
  name: string;
  overallScore: number;
  trendText?: string;
  subScores?: { label: string; score: number }[];
  onPrimary: () => void;
  onSecondary?: () => void;
  dense?: boolean;
}

export const HeroWellnessTile = ({
  greeting,
  name,
  overallScore,
  trendText,
  subScores,
  onPrimary,
  onSecondary,
  dense = false,
}: HeroWellnessTileProps) => {
  if (dense) {
    return (
      <BentoTile tone="hero" className="flex flex-col justify-between p-4 min-h-[140px]">
        <div className="pointer-events-none absolute -top-16 -right-10 w-48 h-48 rounded-full bg-white/10 blur-3xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-emerald-100/90 text-xs font-medium">
              <Sparkles className="w-3 h-3" />
              {greeting}
            </div>
            <div className="flex items-center gap-2 mt-0.5 min-w-0">
              <h1 className="text-white text-xl font-bold tracking-tight truncate">
                {name}
              </h1>
              <PlanBadge />
            </div>

            <div className="flex items-baseline gap-1.5 mt-2">
              <span className="text-white text-4xl font-bold leading-none tracking-tight">
                {overallScore > 0 ? Math.round(overallScore) : "—"}
              </span>
              <span className="text-emerald-200 text-xs font-semibold">/100 wellness</span>
            </div>
            {trendText && (
              <p className="text-emerald-100/70 text-[11px] mt-1 truncate">{trendText}</p>
            )}
          </div>

          <div className="flex flex-col gap-1.5 shrink-0">
            <Button
              onClick={onPrimary}
              size="sm"
              className="bg-white text-neutral-900 hover:bg-white/90 rounded-lg px-3 h-8 text-xs font-semibold group"
            >
              + New scan
              <ArrowRight className="ml-1 w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
            </Button>
            {onSecondary && (
              <Button
                onClick={onSecondary}
                size="sm"
                variant="outline"
                className="bg-white/15 backdrop-blur text-white border-white/20 hover:bg-white/25 hover:text-white rounded-lg px-3 h-8 text-xs font-semibold"
              >
                Reports
              </Button>
            )}
          </div>
        </div>
      </BentoTile>
    );
  }

  return (
    <BentoTile tone="hero" className="min-h-[340px] flex flex-col justify-between p-8">
      {/* Decorative orbs */}
      <div className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-white/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-20 left-24 w-64 h-64 rounded-full bg-category-hair/30 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 right-1/4 w-40 h-40 rounded-full bg-white/10 blur-2xl" />

      <div className="relative">
        <div className="flex items-center gap-2 text-emerald-100/90 text-sm font-medium mb-2">
          <Sparkles className="w-4 h-4" />
          {greeting}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-white text-4xl font-bold tracking-tight">Hi {name}</h1>
          <PlanBadge />
        </div>
        {trendText && (
          <p className="text-emerald-100/80 mt-2 max-w-md">{trendText}</p>
        )}
      </div>

      <div className="relative flex items-end justify-between gap-6 flex-wrap">
        <div>
          <div className="text-emerald-100/70 text-xs uppercase tracking-widest mb-1">
            Overall wellness
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-white text-7xl font-bold leading-none tracking-tight">
              {overallScore > 0 ? Math.round(overallScore) : "—"}
            </span>
            <span className="text-emerald-200 text-2xl font-semibold">%</span>
          </div>
          {subScores && subScores.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {subScores.map((s) => (
                <span
                  key={s.label}
                  className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur text-white text-xs font-medium border border-white/10"
                >
                  {s.label} {Math.round(s.score) || "—"}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            onClick={onPrimary}
            size="lg"
            className={cn(
              "bg-white text-neutral-900 hover:bg-white/90 rounded-2xl px-5 font-semibold group",
            )}
          >
            New scan
            <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Button>
          {onSecondary && (
            <Button
              onClick={onSecondary}
              size="lg"
              variant="outline"
              className="bg-white/10 backdrop-blur text-white border-white/20 hover:bg-white/20 hover:text-white rounded-2xl px-5 font-semibold"
            >
              View reports
            </Button>
          )}
        </div>
      </div>
    </BentoTile>
  );
};
