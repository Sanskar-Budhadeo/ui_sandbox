import { useFamily } from '@/consumer/context/FamilyContext';
import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from "recharts";
import { Scale, Droplets, Target, Plus, Trash2, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConsumerSheet } from "@/consumer/components/ConsumerSheet";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { LifestyleConnections } from "@/consumer/components/lifestyle/LifestyleConnections";
import { DailyHabits } from "@/consumer/components/lifestyle/DailyHabits";
import { LifestyleHistory } from "@/consumer/components/lifestyle/LifestyleHistory";
import { lsKey } from "@/consumer/components/lifestyle/lsKeys";
import { WearableSync } from "@/consumer/components/lifestyle/WearableSync";
import { VitalsCard } from "@/consumer/components/lifestyle/VitalsCard";

const db = supabase as any;

type WeightLog = { id: string; weight_kg: number; waist_cm: number | null; note: string | null; logged_at: string; clinic?: boolean };
type Goals = { target_weight_kg: number | null; height_cm: number | null; water_goal_ml: number; steps_goal?: number | null };

const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };

const bmiBand = (bmi: number) =>
  bmi < 18.5 ? { label: "Underweight", cls: "text-scoring-average" }
  : bmi < 23 ? { label: "Healthy", cls: "text-scoring-excellent" }
  : bmi < 25 ? { label: "Overweight", cls: "text-scoring-average" }
  : { label: "Obese", cls: "text-scoring-poor" };

export default function LifestyleTracker() {
  const { user } = useAuth();
  const { activePatientId } = useFamily();
  const uid = activePatientId || user?.id;
  const qc = useQueryClient();
  const { toast } = useToast();
  const [weightOpen, setWeightOpen] = useState(false);
  const [goalOpen, setGoalOpen] = useState(false);
  const [form, setForm] = useState({ weight: "", waist: "", note: "" });
  const [goalForm, setGoalForm] = useState({ target: "", height: "", water: "", steps: "" });

  const weights = useQuery({
    queryKey: ["ls-weights", uid], enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await db.from("lifestyle_weight_logs").select("*").eq("user_id", uid).order("logged_at", { ascending: false }).limit(120);
      if (error) throw error;
      const own = (data || []) as WeightLog[];
      // Clinic weigh-ins recorded by staff/doctors (read-only, "verified")
      const { data: vit } = await db.from("patient_vitals").select("id,weight,weight_unit,created_at").eq("patient_id", uid).not("weight", "is", null).order("created_at", { ascending: false }).limit(60);
      const clinic: WeightLog[] = (vit || []).map((v: any) => ({
        id: `clinic-${v.id}`, clinic: true, waist_cm: null, note: "Clinic weigh-in",
        weight_kg: Math.round((String(v.weight_unit || "kg").toLowerCase().startsWith("lb") ? Number(v.weight) * 0.4536 : Number(v.weight)) * 10) / 10,
        logged_at: v.created_at,
      })).filter((v) => v.weight_kg >= 10 && v.weight_kg <= 400);
      return [...own, ...clinic].sort((a, b) => +new Date(b.logged_at) - +new Date(a.logged_at));
    },
  });
  const goals = useQuery({
    queryKey: ["ls-goals", uid], enabled: !!uid,
    queryFn: async () => {
      const { data } = await db.from("lifestyle_goals").select("*").eq("user_id", uid).maybeSingle();
      return (data || { target_weight_kg: null, height_cm: null, water_goal_ml: 2500 }) as Goals;
    },
  });
  const water = useQuery({
    queryKey: ["ls-water", uid], enabled: !!uid,
    queryFn: async () => {
      const { data } = await db.from("lifestyle_water_logs").select("id,amount_ml,logged_at").eq("user_id", uid).gte("logged_at", startOfToday()).order("logged_at", { ascending: false });
      return (data || []) as { id: string; amount_ml: number }[];
    },
  });

  const onErr = (e: any) => toast({ title: "Couldn't save", description: e?.message ?? "Please try again", variant: "destructive" });

  const addWeight = useMutation({
    mutationFn: async () => {
      const w = parseFloat(form.weight);
      if (!w || w < 20 || w > 350) throw new Error("Enter a weight between 20 and 350 kg");
      const { error } = await db.from("lifestyle_weight_logs").insert({
        user_id: uid, weight_kg: w, waist_cm: form.waist ? parseFloat(form.waist) : null, note: form.note.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ predicate: lsKey }); setWeightOpen(false); setForm({ weight: "", waist: "", note: "" }); toast({ title: "Weight logged" }); },
    onError: onErr,
  });
  const delWeight = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("lifestyle_weight_logs").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ predicate: lsKey }),
    onError: onErr,
  });
  const saveGoals = useMutation({
    mutationFn: async () => {
      const g = goals.data!;
      const { error } = await db.from("lifestyle_goals").upsert({
        user_id: uid,
        target_weight_kg: goalForm.target ? parseFloat(goalForm.target) : g.target_weight_kg,
        height_cm: goalForm.height ? parseFloat(goalForm.height) : g.height_cm,
        water_goal_ml: goalForm.water ? parseInt(goalForm.water) : g.water_goal_ml,
        steps_goal: goalForm.steps ? parseInt(goalForm.steps) : (g.steps_goal ?? 8000),
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ predicate: lsKey }); setGoalOpen(false); toast({ title: "Goals saved" }); },
    onError: onErr,
  });
  const addWater = useMutation({
    mutationFn: async (ml: number) => { const { error } = await db.from("lifestyle_water_logs").insert({ user_id: uid, amount_ml: ml }); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ predicate: lsKey }),
    onError: onErr,
  });
  const undoWater = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("lifestyle_water_logs").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ predicate: lsKey }),
  });

  const list = weights.data || [];
  const latest = list[0];
  const first = list[list.length - 1];
  const g = goals.data;
  const change = latest && first && list.length > 1 ? +(latest.weight_kg - first.weight_kg).toFixed(1) : 0;
  const bmi = latest && g?.height_cm ? latest.weight_kg / Math.pow(g.height_cm / 100, 2) : null;
  const toGoal = latest && g?.target_weight_kg ? +(latest.weight_kg - g.target_weight_kg).toFixed(1) : null;
  const goalPct = latest && first && g?.target_weight_kg && first.weight_kg !== g.target_weight_kg
    ? Math.max(0, Math.min(100, ((first.weight_kg - latest.weight_kg) / (first.weight_kg - g.target_weight_kg)) * 100)) : 0;

  const chart = useMemo(() => [...list].reverse().slice(-30).map((l) => ({
    d: new Date(l.logged_at).toLocaleDateString(undefined, { day: "numeric", month: "short" }), w: Number(l.weight_kg),
    bmi: g?.height_cm ? Number((Number(l.weight_kg) / Math.pow(Number(g.height_cm) / 100, 2)).toFixed(1)) : undefined,
  })), [list, g?.height_cm]);

  const waterTotal = (water.data || []).reduce((s, w) => s + w.amount_ml, 0);
  const waterGoal = g?.water_goal_ml || 2500;
  const waterPct = Math.min(100, (waterTotal / waterGoal) * 100);

  const TrendIcon = change < 0 ? TrendingDown : change > 0 ? TrendingUp : Minus;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-28 md:pb-10 space-y-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Lifestyle</p>
          <h1 className="text-2xl font-bold text-foreground">Weight & <span className="text-primary">daily habits</span></h1>
        </div>
        <Button variant="outline" size="sm" className="shrink-0 h-10" onClick={() => {
          setGoalForm({ target: g?.target_weight_kg?.toString() ?? "", height: g?.height_cm?.toString() ?? "", water: waterGoal.toString(), steps: String(g?.steps_goal || 8000) });
          setGoalOpen(true);
        }}>
          <Target className="h-4 w-4 mr-1.5" /> Goals
        </Button>
      </header>

      <WearableSync uid={uid} />

      <div className="grid gap-4">
        {/* Weight summary */}
        <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="w-9 h-9 rounded-xl bg-accent text-accent-foreground flex items-center justify-center"><Scale className="h-5 w-5" /></span>
              <h2 className="font-semibold text-foreground">Weight</h2>
            </div>
            <Button size="sm" className="h-10" onClick={() => setWeightOpen(true)}><Plus className="h-4 w-4 mr-1" /> Log weight</Button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Current" value={latest ? `${latest.weight_kg}` : "—"} unit="kg" />
            <Stat label="Change" value={list.length > 1 ? `${change > 0 ? "+" : ""}${change}` : "—"} unit="kg"
              icon={<TrendIcon className={cn("h-3.5 w-3.5", change < 0 ? "text-scoring-excellent" : change > 0 ? "text-scoring-average" : "text-muted-foreground")} />} />
            {g?.height_cm ? (
              <Stat label="BMI" value={bmi ? bmi.toFixed(1) : "—"} sub={bmi ? bmiBand(bmi) : undefined} />
            ) : (
              <button type="button" onClick={() => { setGoalForm({ target: g?.target_weight_kg?.toString() ?? "", height: "", water: waterGoal.toString(), steps: String(g?.steps_goal || 8000) }); setGoalOpen(true); }}
                className="rounded-xl border border-dashed border-primary/40 bg-accent/40 p-2 text-left">
                <p className="text-[11px] text-muted-foreground">BMI</p>
                <p className="text-sm font-semibold text-primary">Add height</p>
              </button>
            )}
          </div>

          {g?.target_weight_kg && latest && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Goal {g.target_weight_kg} kg</span>
                <span>{toGoal !== null && Math.abs(toGoal) < 0.1 ? "Goal reached 🎉" : `${Math.abs(toGoal ?? 0)} kg to go`}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${goalPct}%` }} />
              </div>
            </div>
          )}

          <div className="mt-4 h-48 md:h-60 -mx-2">
            {chart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="d" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} minTickGap={16} />
                  <YAxis yAxisId="w" domain={["dataMin - 2", "dataMax + 2"]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={40} />
                  {g?.height_cm && <YAxis yAxisId="b" orientation="right" domain={["dataMin - 1", "dataMax + 1"]} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} tickLine={false} axisLine={false} width={32} />}
                  <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 12, fontSize: 12 }} formatter={(v: any, name: any) => name === "bmi" ? [Number(v).toFixed(1), "BMI"] : [`${v} kg`, "Weight"]} />
                  {g?.target_weight_kg && <ReferenceLine yAxisId="w" y={Number(g.target_weight_kg)} stroke="hsl(var(--primary))" strokeDasharray="4 4" />}
                  <Line yAxisId="w" name="w" type="monotone" dataKey="w" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3, fill: "hsl(var(--primary))" }} />
                  {g?.height_cm && <Line yAxisId="b" name="bmi" type="monotone" dataKey="bmi" stroke="hsl(var(--scoring-average))" strokeWidth={2} strokeDasharray="5 3" dot={false} />}
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-muted-foreground text-center px-6">
                {weights.isLoading ? "Loading…" : "Log your weight to start your weight & BMI chart."}
              </div>
            )}
          </div>
        </section>

      </div>

      {uid && <LifestyleConnections uid={uid} />}

      {uid && <DailyHabits uid={uid} stepsGoal={g?.steps_goal || 8000} />}

      {uid && <LifestyleHistory uid={uid} stepsGoal={g?.steps_goal || 8000} waterGoal={waterGoal} />}

      {/* History */}
      <section className="rounded-2xl border border-border bg-card shadow-sm">
        <h2 className="px-4 pt-4 pb-2 font-semibold text-foreground">History</h2>
        {list.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-muted-foreground">No entries yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {list.slice(0, 20).map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-foreground">{l.weight_kg} kg{l.clinic ? <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-accent-foreground">Verified at clinic</span> : null}{l.waist_cm ? <span className="ml-2 text-xs font-normal text-muted-foreground">Waist {l.waist_cm} cm</span> : null}</p>
                  <p className="text-xs text-muted-foreground truncate">{new Date(l.logged_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}{l.note ? ` · ${l.note}` : ""}</p>
                </div>
                {!l.clinic && (
                <button aria-label="Delete entry" className="w-10 h-10 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted" onClick={() => delWeight.mutate(l.id)}>
                  <Trash2 className="h-4 w-4" />
                </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConsumerSheet open={weightOpen} onOpenChange={setWeightOpen} title="Log weight" icon={<Scale className="h-5 w-5 text-primary" />}
        footer={<>
          <Button variant="outline" onClick={() => setWeightOpen(false)}>Cancel</Button>
          <Button onClick={() => addWeight.mutate()} disabled={addWeight.isPending || !form.weight}>Save</Button>
        </>}>
        <div className="space-y-1.5"><Label htmlFor="w">Weight (kg)</Label>
          <Input id="w" type="number" inputMode="decimal" step="0.1" placeholder={latest ? String(latest.weight_kg) : "70"} value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} className="h-11 text-lg" autoFocus /></div>
        <div className="space-y-1.5"><Label htmlFor="waist">Waist (cm, optional)</Label>
          <Input id="waist" type="number" inputMode="decimal" value={form.waist} onChange={(e) => setForm({ ...form, waist: e.target.value })} className="h-11" /></div>
        <div className="space-y-1.5"><Label htmlFor="note">Note (optional)</Label>
          <Input id="note" maxLength={120} placeholder="e.g. after morning walk" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="h-11" /></div>
      </ConsumerSheet>

      <ConsumerSheet open={goalOpen} onOpenChange={setGoalOpen} title="Your goals" icon={<Target className="h-5 w-5 text-primary" />}
        footer={<>
          <Button variant="outline" onClick={() => setGoalOpen(false)}>Cancel</Button>
          <Button onClick={() => saveGoals.mutate()} disabled={saveGoals.isPending}>Save goals</Button>
        </>}>
        <div className="space-y-1.5"><Label>Target weight (kg)</Label>
          <Input type="number" inputMode="decimal" value={goalForm.target} onChange={(e) => setGoalForm({ ...goalForm, target: e.target.value })} className="h-11" /></div>
        <div className="space-y-1.5"><Label>Height (cm) — used for BMI</Label>
          <Input type="number" inputMode="decimal" value={goalForm.height} onChange={(e) => setGoalForm({ ...goalForm, height: e.target.value })} className="h-11" /></div>
        <div className="space-y-1.5"><Label>Daily water goal (ml)</Label>
          <Input type="number" inputMode="numeric" value={goalForm.water} onChange={(e) => setGoalForm({ ...goalForm, water: e.target.value })} className="h-11" /></div>
        <div className="space-y-1.5"><Label>Daily step goal</Label>
          <Input type="number" inputMode="numeric" value={goalForm.steps} onChange={(e) => setGoalForm({ ...goalForm, steps: e.target.value })} className="h-11" /></div>
      </ConsumerSheet>
    </div>
  );
}

function Stat({ label, value, unit, icon, sub }: { label: string; value: string; unit?: string; icon?: React.ReactNode; sub?: { label: string; cls: string } }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3 min-w-0">
      <p className="text-[11px] text-muted-foreground flex items-center gap-1">{label}{icon}</p>
      <p className="mt-0.5 text-lg font-bold text-foreground truncate">{value}{unit && value !== "—" && <span className="ml-0.5 text-xs font-normal text-muted-foreground">{unit}</span>}</p>
      {sub && <p className={cn("text-[11px] font-medium", sub.cls)}>{sub.label}</p>}
    </div>
  );
}

function WaterRing({ pct }: { pct: number }) {
  const size = 120, stroke = 10, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="hsl(var(--muted))" strokeWidth={stroke} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke="hsl(var(--primary))" strokeWidth={stroke} strokeLinecap="round" fill="none"
        strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c} className="transition-all duration-700" />
    </svg>
  );
}
