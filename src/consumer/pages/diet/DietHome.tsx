import { useNavigate } from "react-router-dom";
import { Camera, ScanLine, FlaskConical, Users, Sparkles, Plus, Heart, Trash2, Wand2 } from "lucide-react";
import { useDietProfile } from "@/consumer/hooks/useDietProfile";
import { useDietToday, useDietTrend } from "@/consumer/hooks/useDietToday";
import { MacroRing } from "@/consumer/components/diet/MacroRing";
import { MacroBar } from "@/consumer/components/diet/MacroBar";
import { DietTabBar } from "@/consumer/components/diet/DietTabBar";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from "recharts";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileDietHomeRedesign } from "@/consumer/components/diet/MobileDietHomeRedesign";

// WHO-aligned defaults until per-user goals exist for these
const FIBER_GOAL_G = 25;
const SUGAR_LIMIT_G = 25;
const SODIUM_LIMIT_MG = 2300;

const DietHome = () => {
  const navigate = useNavigate();
  const { profile } = useDietProfile();
  const { data, isLoading } = useDietToday();
  const { data: trend } = useDietTrend(7);
  const qc = useQueryClient();
  const { toast } = useToast();
  const { isMobile } = useMobileDetection();

  const totals = data?.totals || { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 };
  const meals = data?.meals || [];

  const removeMeal = async (id: string) => {
    await supabase.from("diet_meals").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["diet-today"] });
    qc.invalidateQueries({ queryKey: ["diet-trend"] });
    toast({ title: "Removed" });
  };

  if (isMobile) {
    return (
      <MobileDietHomeRedesign
        profile={profile}
        totals={
          data?.totals ?? {
            kcal: 0,
            protein: 0,
            carbs: 0,
            fat: 0,
            fiber: 0,
            sugar: 0,
            sodium: 0,
          }
        }
        meals={data?.meals ?? []}
        trend={trend ?? []}
        isLoading={isLoading}
        onRemoveMeal={removeMeal}
      />
    );
  }

  return (
    <div className="w-full bg-background pb-24">
      <div className="px-5 pt-3">
        <p className="text-xs text-muted-foreground">Indian portions • {format(new Date(), "EEE, d MMM")}</p>
      </div>

      {/* Calories card */}
      <div className="mx-5 mt-5 rounded-3xl bg-gradient-to-br from-scoring-excellent/15 to-scoring-good/5 border border-scoring-excellent/20 p-5 flex items-center justify-between">
        <div>
          <div className="text-xs uppercase tracking-wider text-muted-foreground">Today's Calories</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-5xl font-bold text-foreground">{Math.round(totals.kcal)}</span>
            <span className="text-sm text-muted-foreground">kcal</span>
          </div>
          <div className="text-sm text-muted-foreground mt-1">of {profile.daily_kcal_goal} goal</div>
        </div>
        <MacroRing value={totals.kcal} goal={profile.daily_kcal_goal} />
      </div>

      {/* Macro cards */}
      <div className="mx-5 mt-3 grid grid-cols-3 gap-2">
        <MacroBar label="Protein" value={totals.protein} goal={profile.protein_goal_g} color="good" />
        <MacroBar label="Carbs" value={totals.carbs} goal={profile.carbs_goal_g} color="average" />
        <MacroBar label="Fat" value={totals.fat} goal={profile.fat_goal_g} color="poor" />
      </div>

      {/* Fiber / Sugar / Sodium */}
      <div className="mx-5 mt-2 grid grid-cols-3 gap-2">
        <MacroBar label="Fiber" value={totals.fiber} goal={FIBER_GOAL_G} color="good" />
        <MacroBar label="Sugar" value={totals.sugar} goal={SUGAR_LIMIT_G} color="average" />
        <MacroBar label="Sodium" value={Math.round(totals.sodium)} goal={SODIUM_LIMIT_MG} unit="mg" color="poor" />
      </div>

      {/* Day-wise calorie chart */}
      <div className="mx-5 mt-5 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between mb-2">
          <div>
            <div className="text-sm font-semibold text-foreground">Calorie tracker</div>
            <div className="text-[11px] text-muted-foreground">Last 7 days · goal {profile.daily_kcal_goal} kcal</div>
          </div>
        </div>
        <div className="h-36">
          {trend && trend.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 8, right: 0, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={10} />
                <YAxis tickLine={false} axisLine={false} fontSize={10} width={32} />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted))" }}
                  contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))", fontSize: 12 }}
                  formatter={(v: any) => [`${v} kcal`, "Intake"]}
                />
                <ReferenceLine y={profile.daily_kcal_goal} stroke="hsl(var(--scoring-excellent))" strokeDasharray="4 4" />
                <Bar dataKey="kcal" fill="hsl(var(--scoring-good))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-muted-foreground">Log meals to see your trend</div>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div className="mx-5 mt-5 grid grid-cols-2 gap-3">
        <ActionCard icon={Camera} label="Scan Meal" sublabel="Photo of your plate" onClick={() => navigate("/diet/scan?mode=meal")} />
        <ActionCard icon={ScanLine} label="Scan Label" sublabel="Packet nutrition" onClick={() => navigate("/diet/scan?mode=label")} />
        <ActionCard icon={FlaskConical} label="Blood Test" sublabel="Get food swaps" onClick={() => navigate("/diet/blood-test")} />
        <ActionCard icon={Users} label="Family Meal" sublabel="Tonight's plan" onClick={() => navigate("/diet/family-meal")} />
      </div>

      {/* Optimise with AI */}
      <button
        onClick={() => navigate("/diet/optimize")}
        className="mx-5 mt-3 w-[calc(100%-2.5rem)] rounded-2xl border border-category-medicine/30 bg-gradient-to-br from-category-medicine-light/40 to-category-cosmetic-light/30 p-4 flex items-center gap-3 text-left"
      >
        <div className="h-10 w-10 rounded-xl bg-category-medicine/15 flex items-center justify-center shrink-0">
          <Wand2 className="h-5 w-5 text-category-medicine" />
        </div>
        <div className="flex-1">
          <div className="text-sm font-semibold text-foreground">Optimise with AI</div>
          <div className="text-xs text-muted-foreground">Weight-loss forecast · what to minimise · skin × diet link</div>
        </div>
        <span className="text-xs text-category-medicine font-medium">Run →</span>
      </button>

      {/* Insights */}
      <button
        onClick={() => navigate("/diet/insights")}
        className="mx-5 mt-3 w-[calc(100%-2.5rem)] rounded-2xl border border-category-skin/30 bg-category-skin-light/40 p-3 flex items-center gap-3 text-left"
      >
        <Sparkles className="h-5 w-5 text-category-skin shrink-0" />
        <div className="flex-1">
          <div className="text-sm font-medium text-foreground">Skin × Diet insights</div>
          <div className="text-xs text-muted-foreground">See how your food affects your scans</div>
        </div>
      </button>

      {/* Today's meals */}
      <div className="mx-5 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-bold text-foreground">Today's Intake</h2>
          <Button variant="ghost" size="sm" onClick={() => navigate("/diet/scan?mode=meal")}>
            <Plus className="h-4 w-4 mr-1" /> Add
          </Button>
        </div>
        {isLoading && <div className="text-sm text-muted-foreground">Loading…</div>}
        {!isLoading && meals.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No meals logged today. Snap a photo of your thali to start.
          </div>
        )}
        <div className="space-y-3">
          {meals.map((m) => (
            <div key={m.id} className="rounded-2xl overflow-hidden border border-border bg-card">
              <button onClick={() => navigate(`/diet/meal/${m.id}`)} className="block w-full text-left">
                {m.photo_url && (
                  <div className="relative h-32 bg-muted">
                    <img src={m.photo_url} alt={m.name || ""} className="w-full h-full object-cover" />
                    <div className="absolute top-2 left-2 rounded-full bg-background/80 backdrop-blur px-2 py-0.5 text-xs">
                      {format(new Date(m.consumed_at), "h:mm a")}
                    </div>
                  </div>
                )}
                <div className="p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold text-foreground truncate">{m.name || "Meal"}</div>
                    <div className="text-xs text-muted-foreground">
                      {!m.photo_url && format(new Date(m.consumed_at), "h:mm a")}
                      {m.cuisine && ` • ${m.cuisine}`}
                    </div>
                    <div className="mt-1 flex gap-1.5 text-[10px] text-muted-foreground">
                      <span>F {Math.round(m.total_fiber_g || 0)}g</span>
                      <span>·</span>
                      <span>S {Math.round(m.total_sugar_g || 0)}g</span>
                      <span>·</span>
                      <span>Na {Math.round(m.total_sodium_mg || 0)}mg</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-foreground">{Math.round(m.total_kcal)} kcal</span>
                    {m.is_favorite && <Heart className="h-4 w-4 text-scoring-poor fill-scoring-poor" />}
                  </div>
                </div>
              </button>
              <div className="px-3 pb-2 flex justify-end">
                <button onClick={() => removeMeal(m.id)} className="p-1 text-muted-foreground hover:text-scoring-poor" aria-label="Remove">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* History links */}
      <div className="mx-5 mt-5 space-y-2">
        <button
          onClick={() => navigate("/diet/history")}
          className="w-full rounded-2xl border border-border bg-card p-3 flex items-center gap-3 text-left hover:border-foreground/20"
        >
          <Camera className="h-5 w-5 text-category-skin shrink-0" />
          <div className="flex-1">
            <div className="text-sm font-semibold text-foreground">Diet history</div>
            <div className="text-xs text-muted-foreground">Day-wise meals you've logged</div>
          </div>
          <span className="text-xs text-muted-foreground">View →</span>
        </button>
        <button
          onClick={() => navigate("/diet/labels")}
          className="w-full rounded-2xl border border-border bg-card p-3 flex items-center gap-3 text-left hover:border-foreground/20"
        >
          <ScanLine className="h-5 w-5 text-category-cosmetic shrink-0" />
          <div className="flex-1">
            <div className="text-sm font-semibold text-foreground">Label scan history</div>
            <div className="text-xs text-muted-foreground">Review all decoded nutrition labels</div>
          </div>
          <span className="text-xs text-muted-foreground">View →</span>
        </button>
      </div>

      <DietTabBar />
    </div>
  );
};

const ActionCard = ({ icon: Icon, label, sublabel, onClick }: { icon: any; label: string; sublabel: string; onClick: () => void }) => (
  <button
    onClick={onClick}
    className="rounded-2xl border border-border bg-card p-4 text-left hover:border-category-hair/50 transition-colors"
  >
    <Icon className="h-5 w-5 text-category-hair mb-2" />
    <div className="text-sm font-semibold text-foreground">{label}</div>
    <div className="text-xs text-muted-foreground mt-0.5">{sublabel}</div>
  </button>
);

export default DietHome;