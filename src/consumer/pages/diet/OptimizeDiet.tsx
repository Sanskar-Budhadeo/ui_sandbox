import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Wand2, Loader2, TrendingDown, TrendingUp, Minus, Sparkles, AlertTriangle, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { DietTabBar } from "@/consumer/components/diet/DietTabBar";
import { cn } from "@/lib/utils";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileOptimizeDietRedesign } from "@/consumer/components/diet/MobileOptimizeDietRedesign";

interface OptimizeResult {
  weight_loss: {
    current_pattern: string;
    projection_kg_per_month: number;
    verdict: "on_track" | "slow_progress" | "stalled" | "gaining";
    deficit_needed_kcal: number;
    actions: string[];
  };
  minimise: { item: string; why: string; swap: string }[];
  skin_diet_correlation: {
    summary: string;
    drivers: { nutrient: string; impact: string; evidence: string }[];
    boosters: string[];
  };
}

const VERDICT_META: Record<string, { label: string; tone: string; icon: any }> = {
  on_track: { label: "On track", tone: "text-scoring-excellent bg-scoring-excellent/10", icon: TrendingDown },
  slow_progress: { label: "Slow progress", tone: "text-scoring-good bg-scoring-good/10", icon: TrendingDown },
  stalled: { label: "Stalled", tone: "text-scoring-average bg-scoring-average/10", icon: Minus },
  gaining: { label: "Gaining", tone: "text-scoring-poor bg-scoring-poor/10", icon: TrendingUp },
};

const OptimizeDiet = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const { isMobile } = useMobileDetection();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [emptyMsg, setEmptyMsg] = useState<string | null>(null);

  const run = async () => {
    if (!user?.id) return;
    setLoading(true);
    setEmptyMsg(null);
    try {
      const { data, error } = await supabase.functions.invoke("diet-ai-optimize", { body: { user_id: user.id } });
      if (error) throw error;
      if (data?.error === "no_data") {
        setEmptyMsg(data.message);
        return;
      }
      if (data?.error) throw new Error(typeof data.error === "string" ? data.error : "AI failed");
      setResult(data.result);
      setStats(data.stats);
    } catch (e: any) {
      toast({ title: "AI failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (isMobile) {
    return (
      <MobileOptimizeDietRedesign
        loading={loading}
        result={result}
        stats={stats}
        emptyMsg={emptyMsg}
        onRun={run}
      />
    );
  }

  const verdict = result ? VERDICT_META[result.weight_loss.verdict] || VERDICT_META.stalled : null;
  const VIcon = verdict?.icon;

  return (
    <div className="w-full bg-background pb-28">
      <div className="px-4 pt-3 flex items-center gap-2">
        <button onClick={() => navigate(-1)} className="h-9 w-9 rounded-full bg-muted flex items-center justify-center" aria-label="Back">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="sr-only">Optimise with AI</h1>
          <p className="text-xs text-muted-foreground">Weight-loss forecast · what to minimise · skin link</p>
        </div>
      </div>

      {!result && !emptyMsg && (
        <div className="mx-4 mt-6 rounded-3xl border border-border bg-gradient-to-br from-category-medicine-light/40 via-card to-category-cosmetic-light/30 p-6 text-center">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-category-medicine/15 flex items-center justify-center mb-4">
            <Wand2 className="h-7 w-7 text-category-medicine" />
          </div>
          <h2 className="text-base font-semibold text-foreground">Analyse my last 30 days</h2>
          <p className="text-sm text-muted-foreground mt-1">
            AI will project your weight trajectory, suggest what to cut, and link it to your recent skin & hair scans.
          </p>
          <Button onClick={run} disabled={loading} className="mt-5 h-12 px-6">
            {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Analysing…</> : <><Sparkles className="h-4 w-4 mr-2" /> Run AI analysis</>}
          </Button>
        </div>
      )}

      {emptyMsg && (
        <div className="mx-4 mt-6 rounded-2xl border border-dashed border-border p-8 text-center">
          <p className="text-sm text-muted-foreground">{emptyMsg}</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate("/diet/scan?mode=meal")}>Scan a meal</Button>
        </div>
      )}

      {result && (
        <div className="mx-4 mt-5 space-y-5">
          {/* Weight-loss verdict */}
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", verdict?.tone)}>
                {VIcon && <VIcon className="h-3.5 w-3.5" />} {verdict?.label}
              </span>
              <span className="text-xs text-muted-foreground">last {stats?.days || 30} days</span>
            </div>
            <p className="text-sm text-foreground">{result.weight_loss.current_pattern}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Tile label="Projection" value={`${result.weight_loss.projection_kg_per_month > 0 ? "+" : ""}${result.weight_loss.projection_kg_per_month.toFixed(1)} kg/mo`} />
              <Tile label="Extra deficit needed" value={`${result.weight_loss.deficit_needed_kcal} kcal/day`} />
            </div>
            {stats?.avg_per_day && (
              <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                <Pill>~{stats.avg_per_day.kcal} kcal/day</Pill>
                <Pill>P {stats.avg_per_day.protein_g}g</Pill>
                <Pill>Fib {stats.avg_per_day.fiber_g}g</Pill>
                <Pill>Sug {stats.avg_per_day.sugar_g}g</Pill>
                <Pill>Na {stats.avg_per_day.sodium_mg}mg</Pill>
              </div>
            )}
            {result.weight_loss.actions?.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {result.weight_loss.actions.map((a, i) => (
                  <li key={i} className="flex gap-2 text-sm text-foreground">
                    <CheckCircle2 className="h-4 w-4 text-scoring-good shrink-0 mt-0.5" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Minimise */}
          {result.minimise?.length > 0 && (
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-scoring-poor/10 text-scoring-poor text-xs font-bold px-2.5 py-1 mb-2">
                <AlertTriangle className="h-3.5 w-3.5" /> MINIMISE
              </div>
              <div className="space-y-2">
                {result.minimise.map((m, i) => (
                  <div key={i} className="rounded-2xl border border-border bg-card p-3">
                    <div className="font-semibold text-foreground">{m.item}</div>
                    <div className="text-xs text-muted-foreground mt-1">{m.why}</div>
                    <div className="mt-2 rounded-lg bg-scoring-good/10 px-3 py-2 text-xs text-scoring-good">
                      Swap → {m.swap}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Skin × Diet correlation */}
          {result.skin_diet_correlation && (
            <div className="rounded-2xl border border-category-skin/30 bg-category-skin-light/30 p-4">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-category-skin/15 text-category-skin text-xs font-bold px-2.5 py-1 mb-2">
                <Sparkles className="h-3.5 w-3.5" /> SKIN × DIET
              </div>
              <p className="text-sm text-foreground">{result.skin_diet_correlation.summary}</p>
              {result.skin_diet_correlation.drivers?.length > 0 && (
                <div className="mt-3 space-y-2">
                  {result.skin_diet_correlation.drivers.map((d, i) => (
                    <div key={i} className="rounded-xl bg-background/80 p-3">
                      <div className="text-sm font-semibold text-foreground">{d.nutrient}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{d.impact}</div>
                      <div className="text-[11px] text-muted-foreground mt-1 italic">{d.evidence}</div>
                    </div>
                  ))}
                </div>
              )}
              {result.skin_diet_correlation.boosters?.length > 0 && (
                <div className="mt-3">
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">Add for skin</div>
                  <div className="flex flex-wrap gap-1.5">
                    {result.skin_diet_correlation.boosters.map((b, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-full bg-scoring-good/10 text-scoring-good text-xs font-medium">{b}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <Button variant="outline" className="w-full" onClick={run} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
            Re-run analysis
          </Button>
        </div>
      )}

      <DietTabBar />
    </div>
  );
};

const Tile = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-xl bg-muted/50 p-3">
    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className="text-base font-bold text-foreground mt-0.5">{value}</div>
  </div>
);
const Pill = ({ children }: { children: any }) => (
  <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{children}</span>
);

export default OptimizeDiet;