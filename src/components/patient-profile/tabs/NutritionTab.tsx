import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Wand2, Apple, TrendingDown, TrendingUp, Minus, AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from "recharts";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Props { patientId: string }

const FIBER_GOAL_G = 25;
const SUGAR_LIMIT_G = 25;
const SODIUM_LIMIT_MG = 2300;

const VERDICT_META: Record<string, { label: string; tone: string; icon: any }> = {
  on_track: { label: "On track", tone: "text-emerald-700 bg-emerald-50", icon: TrendingDown },
  slow_progress: { label: "Slow progress", tone: "text-lime-700 bg-lime-50", icon: TrendingDown },
  stalled: { label: "Stalled", tone: "text-amber-700 bg-amber-50", icon: Minus },
  gaining: { label: "Gaining", tone: "text-red-700 bg-red-50", icon: TrendingUp },
};

const NutritionTab: React.FC<Props> = ({ patientId }) => {
  const [running, setRunning] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);

  // Stable 30-day cutoff date (midnight) to keep queryKey stable across renders
  const since30 = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, []);

  const { data: meals, isLoading } = useQuery({
    queryKey: ["patient-diet-meals", patientId, since30],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("diet_meals")
        .select("id,consumed_at,name,cuisine,total_kcal,total_protein_g,total_carbs_g,total_fat_g,total_fiber_g,total_sugar_g,total_sodium_mg")
        .eq("user_id", patientId)
        .gte("consumed_at", since30)
        .order("consumed_at", { ascending: false });
      if (error) {
        console.error("Error loading patient diet meals:", error);
        return [];
      }
      return data || [];
    },
  });

  const { data: insights } = useQuery({
    queryKey: ["patient-diet-correlations", patientId],
    enabled: !!patientId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("diet_skin_correlations")
        .select("*")
        .eq("user_id", patientId)
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) {
        console.error("Error loading diet skin correlations:", error);
        return [];
      }
      return data || [];
    },
  });

  const { trend, avg } = useMemo(() => {
    const dayMap: Record<string, any> = {};
    for (let i = 0; i < 14; i++) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (13 - i));
      const k = d.toISOString().slice(0, 10);
      dayMap[k] = { date: k, label: d.toLocaleDateString("en-IN", { weekday: "short" }), kcal: 0, fiber: 0, sugar: 0, sodium: 0 };
    }
    let totals = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 };
    for (const m of meals || []) {
      const k = (m as any).consumed_at?.slice(0, 10);
      if (k && dayMap[k]) {
        dayMap[k].kcal += Number(m.total_kcal || 0);
        dayMap[k].fiber += Number(m.total_fiber_g || 0);
        dayMap[k].sugar += Number(m.total_sugar_g || 0);
        dayMap[k].sodium += Number(m.total_sodium_mg || 0);
      }
      totals.kcal += Number(m.total_kcal || 0);
      totals.protein += Number(m.total_protein_g || 0);
      totals.carbs += Number(m.total_carbs_g || 0);
      totals.fat += Number(m.total_fat_g || 0);
      totals.fiber += Number(m.total_fiber_g || 0);
      totals.sugar += Number(m.total_sugar_g || 0);
      totals.sodium += Number(m.total_sodium_mg || 0);
    }
    const days = Math.max(1, new Set((meals || []).map((m: any) => m.consumed_at?.slice(0, 10)).filter(Boolean)).size);
    const avg = {
      kcal: Math.round(totals.kcal / days),
      protein: Math.round(totals.protein / days),
      carbs: Math.round(totals.carbs / days),
      fat: Math.round(totals.fat / days),
      fiber: Math.round(totals.fiber / days),
      sugar: Math.round(totals.sugar / days),
      sodium: Math.round(totals.sodium / days),
    };
    return { trend: Object.values(dayMap), avg };
  }, [meals]);

  const runAi = async () => {
    setRunning(true);
    try {
      const { data, error } = await supabase.functions.invoke("diet-ai-optimize", { body: { patient_id: patientId } });
      if (error) throw error;
      if (data?.error === "no_data") { toast.warning(data.message); return; }
      if (data?.error) throw new Error(typeof data.error === "string" ? data.error : "AI failed");
      setAiResult(data.result);
      toast.success("AI analysis complete");
    } catch (e: any) {
      toast.error(e.message || "AI failed");
    } finally {
      setRunning(false);
    }
  };

  if (isLoading) {
    return <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  if (!meals || meals.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          <Apple className="h-10 w-10 mx-auto mb-3 opacity-50" />
          <p className="text-sm">No diet logs from this patient yet.</p>
        </CardContent>
      </Card>
    );
  }

  const verdict = aiResult ? VERDICT_META[aiResult.weight_loss?.verdict] || VERDICT_META.stalled : null;
  const VIcon = verdict?.icon;

  return (
    <div className="space-y-4">
      {/* Macro cards */}
      {(() => {
        const pK = avg.protein * 4, cK = avg.carbs * 4, fK = avg.fat * 9;
        const tot = Math.max(1, pK + cK + fK);
        const macros = [
          { k: 'Protein', g: avg.protein, pct: Math.round((pK / tot) * 100), bar: 'bg-primary' },
          { k: 'Carbs', g: avg.carbs, pct: Math.round((cK / tot) * 100), bar: 'bg-scoring-good' },
          { k: 'Fat', g: avg.fat, pct: Math.round((fK / tot) * 100), bar: 'bg-scoring-average' },
        ];
        const limits = [
          { k: 'Fiber', v: avg.fiber, max: FIBER_GOAL_G, unit: 'g', goal: true },
          { k: 'Sugar', v: avg.sugar, max: SUGAR_LIMIT_G, unit: 'g', goal: false },
          { k: 'Sodium', v: avg.sodium, max: SODIUM_LIMIT_MG, unit: 'mg', goal: false },
        ];
        return (
          <div className="grid gap-3 lg:grid-cols-2">
            <div className="relative overflow-hidden rounded-2xl bg-[#0a0a0a] p-5 shadow-xl">
              <div className="absolute -top-10 -right-10 h-36 w-36 rounded-full bg-emerald-500/25 blur-3xl animate-pulse" />
              <div className="relative">
                <p className="text-xs uppercase tracking-[0.3em] text-emerald-400">Daily average</p>
                <p className="mt-2 text-4xl font-bold text-primary-foreground">{avg.kcal}<span className="text-base font-normal text-primary-foreground/60"> kcal</span></p>
                <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-primary-foreground/10">
                  {macros.map((m) => <div key={m.k} className={m.bar} style={{ width: `${m.pct}%` }} />)}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {macros.map((m) => (
                    <div key={m.k} className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2">
                      <div className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${m.bar}`} /><p className="text-xs text-primary-foreground/60">{m.k}</p></div>
                      <p className="font-semibold text-emerald-400">{m.g}g <span className="text-xs text-primary-foreground/60">· {m.pct}%</span></p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {limits.map((l) => {
                const pct = Math.min(100, Math.round((l.v / l.max) * 100));
                const bad = l.goal ? l.v < l.max : l.v > l.max;
                return (
                  <Card key={l.k} className="rounded-2xl"><CardContent className="p-4 flex flex-col h-full">
                    <p className="text-xs text-muted-foreground">{l.k}</p>
                    <p className={cn("text-xl font-bold", bad && !l.goal ? "text-destructive" : "text-foreground")}>{l.v}{l.unit}</p>
                    <p className="text-[11px] text-muted-foreground">{l.goal ? 'goal' : 'limit'} {l.max}{l.unit}</p>
                    <div className="mt-auto pt-3 h-1.5"><div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className={cn("h-full rounded-full", bad ? (l.goal ? "bg-scoring-average" : "bg-destructive") : "bg-primary")} style={{ width: `${pct}%` }} />
                    </div></div>
                  </CardContent></Card>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Day-wise calorie chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Calorie tracker · last 14 days</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="label" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis fontSize={11} tickLine={false} axisLine={false} width={32} />
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))", fontSize: 12 }} formatter={(v: any) => [`${v} kcal`, "Intake"]} />
                <ReferenceLine y={2000} stroke="hsl(var(--scoring-excellent))" strokeDasharray="4 4" />
                <Bar dataKey="kcal" fill="hsl(var(--scoring-good))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* AI optimise */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-sm flex items-center gap-2"><Wand2 className="h-4 w-4 text-primary" /> AI optimisation</CardTitle>
          <Button size="sm" onClick={runAi} disabled={running}>
            {running ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1.5" />}
            {aiResult ? "Re-run" : "Run AI"}
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {!aiResult && (
            <p className="text-sm text-muted-foreground">
              Generate weight-loss projection, foods to minimise and a skin × diet correlation from the last 30 days.
            </p>
          )}
          {aiResult && (
            <>
              <div className="flex items-center gap-2">
                <Badge className={cn("gap-1", verdict?.tone)}>
                  {VIcon && <VIcon className="h-3 w-3" />} {verdict?.label}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  Projection: {aiResult.weight_loss.projection_kg_per_month > 0 ? "+" : ""}{aiResult.weight_loss.projection_kg_per_month?.toFixed(1)} kg/month
                  · Extra deficit needed: {aiResult.weight_loss.deficit_needed_kcal} kcal/day
                </span>
              </div>
              <p className="text-sm">{aiResult.weight_loss.current_pattern}</p>
              {aiResult.weight_loss.actions?.length > 0 && (
                <ul className="space-y-1.5">
                  {aiResult.weight_loss.actions.map((a: string, i: number) => (
                    <li key={i} className="flex gap-2 text-sm"><CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" /><span>{a}</span></li>
                  ))}
                </ul>
              )}

              {aiResult.minimise?.length > 0 && (
                <div>
                  <div className="text-xs font-bold text-red-700 mb-2 flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" /> MINIMISE</div>
                  <div className="grid md:grid-cols-2 gap-2">
                    {aiResult.minimise.map((m: any, i: number) => (
                      <div key={i} className="rounded-xl border border-border p-3">
                        <div className="text-sm font-semibold">{m.item}</div>
                        <div className="text-xs text-muted-foreground mt-1">{m.why}</div>
                        <div className="mt-2 text-xs rounded-md bg-emerald-50 text-emerald-700 px-2 py-1">Swap → {m.swap}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {aiResult.skin_diet_correlation && (
                <div className="rounded-xl border border-border bg-muted/30 p-3">
                  <div className="text-xs font-bold text-primary mb-2 flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" /> SKIN × DIET</div>
                  <p className="text-sm">{aiResult.skin_diet_correlation.summary}</p>
                  {aiResult.skin_diet_correlation.drivers?.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {aiResult.skin_diet_correlation.drivers.map((d: any, i: number) => (
                        <div key={i} className="text-xs"><b>{d.nutrient}</b> — {d.impact} <span className="text-muted-foreground italic">({d.evidence})</span></div>
                      ))}
                    </div>
                  )}
                  {aiResult.skin_diet_correlation.boosters?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {aiResult.skin_diet_correlation.boosters.map((b: string, i: number) => (
                        <Badge key={i} variant="secondary" className="text-[11px]">{b}</Badge>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Historic correlations */}
      {insights && insights.length > 0 && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Historic skin × diet insights</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {insights.map((c: any) => (
              <div key={c.id} className="rounded-lg border border-border p-3">
                <div className="text-sm font-semibold">{c.insight_title}</div>
                <div className="text-xs text-muted-foreground mt-1">{c.insight_body}</div>
                <div className="text-[10px] text-muted-foreground mt-1">{new Date(c.created_at).toLocaleString()}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recent meals table */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Recent meals · {meals.length} logged · last 30 days</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="text-left p-2">When</th>
                  <th className="text-left p-2">Meal</th>
                  <th className="text-right p-2">kcal</th>
                  <th className="text-right p-2">P</th>
                  <th className="text-right p-2">Fib</th>
                  <th className="text-right p-2">Sug</th>
                  <th className="text-right p-2">Na</th>
                </tr>
              </thead>
              <tbody>
                {meals.slice(0, 30).map((m: any) => (
                  <tr key={m.id} className="border-t border-border">
                    <td className="p-2 text-muted-foreground">{new Date(m.consumed_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                    <td className="p-2 font-medium">{m.name || "Meal"}</td>
                    <td className="p-2 text-right">{Math.round(m.total_kcal || 0)}</td>
                    <td className="p-2 text-right">{Math.round(m.total_protein_g || 0)}g</td>
                    <td className="p-2 text-right">{Math.round(m.total_fiber_g || 0)}g</td>
                    <td className="p-2 text-right">{Math.round(m.total_sugar_g || 0)}g</td>
                    <td className="p-2 text-right">{Math.round(m.total_sodium_mg || 0)}mg</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

const KPI = ({ label, value, hint, warn }: { label: string; value: any; hint?: string; warn?: boolean }) => (
  <div className={cn("rounded-xl border bg-card p-3", warn ? "border-amber-300" : "border-border")}>
    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
    <div className={cn("text-lg font-bold mt-0.5", warn ? "text-amber-700" : "text-foreground")}>{value}</div>
    {hint && <div className="text-[10px] text-muted-foreground">{hint}</div>}
  </div>
);

export default NutritionTab;
