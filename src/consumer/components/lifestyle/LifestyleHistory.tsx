import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from "recharts";
import { CalendarDays, Footprints, Moon, Smile, Droplets, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ToastAction } from "@/components/ui/toast";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { lsKey, dayStr } from "./lsKeys";
import { WaterGlass } from "./log/WaterGlass";
import { StepsRing } from "./log/StepsRing";
import { SleepWindow } from "./log/SleepWindow";
import { MoodPicker, MOODS } from "./log/MoodPicker";
import { DayStrip } from "./log/DayStrip";
import { VitalsCard } from "./VitalsCard";

const db = supabase as any;
type Daily = { day: string; steps: number | null; sleep_hours: number | null; sleep_quality: number | null; mood: number | null };
type Water = { id: string; amount_ml: number; logged_at: string };
const RANGES = [7, 14, 30] as const;

const short = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/** Date-wise log + charts for steps, sleep, mood and water. */
export function LifestyleHistory({ uid, stepsGoal, waterGoal }: { uid: string; stepsGoal: number; waterGoal: number }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const today = dayStr(new Date());
  const [range, setRange] = useState<(typeof RANGES)[number]>(14);
  const [day, setDay] = useState(today);
  const [f, setF] = useState({ steps: 0, sleep: 0, quality: 0, mood: 0 });
  const [saved, setSaved] = useState(false);

  const since = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 29); d.setHours(0, 0, 0, 0); return d; }, []);

  const hist = useQuery({
    queryKey: ["ls-history", uid],
    queryFn: async () => {
      const [daily, water] = await Promise.all([
        db.from("lifestyle_daily").select("day,steps,sleep_hours,sleep_quality,mood").eq("user_id", uid).gte("day", dayStr(since)).order("day"),
        db.from("lifestyle_water_logs").select("id,amount_ml,logged_at").eq("user_id", uid).gte("logged_at", since.toISOString()).order("logged_at", { ascending: false }),
      ]);
      return { daily: (daily.data || []) as Daily[], water: (water.data || []) as Water[] };
    },
  });

  const byDay = useMemo(() => new Map((hist.data?.daily || []).map((d) => [d.day, d])), [hist.data]);
  const waterByDay = useMemo(() => {
    const m = new Map<string, Water[]>();
    (hist.data?.water || []).forEach((w) => { const k = dayStr(new Date(w.logged_at)); m.set(k, [...(m.get(k) || []), w]); });
    return m;
  }, [hist.data]);

  // Load the chosen day's values into the form
  useEffect(() => {
    const d = byDay.get(day);
    setF({ steps: d?.steps ?? 0, sleep: d?.sleep_hours != null ? Number(d.sleep_hours) : 0, quality: d?.sleep_quality || 0, mood: d?.mood || 0 });
    setSaved(false);
  }, [day, byDay]);

  const refresh = () => qc.invalidateQueries({ predicate: lsKey });
  const onErr = (e: any) => toast({ title: "Couldn't save", description: e?.message ?? "Please try again", variant: "destructive" });

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("lifestyle_daily").upsert({
        user_id: uid, day, steps: f.steps || null, sleep_hours: f.sleep || null, sleep_quality: f.quality || null, mood: f.mood || null, updated_at: new Date().toISOString(),
      }, { onConflict: "user_id,day" });
      if (error) throw error;
    },
    onSuccess: () => { refresh(); setSaved(true); toast({ title: `Saved for ${day === today ? "today" : short(day)}` }); },
    onError: onErr,
  });
  const delWater = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("lifestyle_water_logs").delete().eq("id", id); if (error) throw error; },
    onSuccess: refresh, onError: onErr,
  });
  const addWater = useMutation({
    mutationFn: async (ml: number) => {
      const at = day === today ? new Date() : new Date(`${day}T12:00:00`);
      const { data, error } = await db.from("lifestyle_water_logs").insert({ user_id: uid, amount_ml: ml, logged_at: at.toISOString() }).select("id").single();
      if (error) throw error;
      return { id: data.id as string, ml };
    },
    onSuccess: ({ id, ml }) => {
      refresh();
      toast({ title: `+${ml} ml water added`, duration: 5000, action: <ToastAction altText="Undo" onClick={() => delWater.mutate(id)}>Undo</ToastAction> });
    },
    onError: onErr,
  });

  const chart = useMemo(() => {
    const out: any[] = [];
    for (let i = range - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); const k = dayStr(d); const r = byDay.get(k);
      out.push({ k, d: short(k), steps: r?.steps ?? null, sleep: r?.sleep_hours != null ? Number(r.sleep_hours) : null, mood: r?.mood ?? null,
        water: +(((waterByDay.get(k) || []).reduce((a, w) => a + w.amount_ml, 0)) / 1000).toFixed(2) || null });
    }
    return out;
  }, [range, byDay, waterByDay]);

  const avg = (key: string) => { const v = chart.map((c) => c[key]).filter((x) => x != null && x !== 0); return v.length ? v.reduce((a: number, b: number) => a + b, 0) / v.length : null; };
  const dayOptions = Array.from({ length: 30 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - i); return dayStr(d); });
  const dayWater = waterByDay.get(day) || [];
  const logged = [...byDay.values()].filter((d) => d.steps || d.sleep_hours || d.mood).reverse();
  const progress = (k: string) => {
    const s = Math.min(1, (byDay.get(k)?.steps || 0) / stepsGoal);
    const w = Math.min(1, (waterByDay.get(k) || []).reduce((a, x) => a + x.amount_ml, 0) / waterGoal);
    return (s + w) / 2;
  };
  const summary = [f.steps ? `${f.steps.toLocaleString()} steps` : "", f.sleep ? `${f.sleep} h sleep` : "", f.mood ? `${MOODS[f.mood - 1].l} mood` : ""].filter(Boolean).join(" · ");
  const upd = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setSaved(false); };

  return (
    <div className="space-y-4">
      {/* Log any day */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-9 h-9 rounded-xl bg-accent text-accent-foreground flex items-center justify-center"><CalendarDays className="h-5 w-5" /></span>
          <h2 className="font-semibold text-foreground">Log or edit a day</h2>
        </div>
        <DayStrip days={dayOptions} today={today} selected={day} onSelect={setDay} progress={progress} />
        <div className="mt-2 grid gap-3 md:grid-cols-2">
          <WaterGlass entries={dayWater} goal={waterGoal} busy={addWater.isPending} onAdd={(ml) => addWater.mutate(ml)} onRemove={(id) => delWater.mutate(id)} />
          <StepsRing value={f.steps} goal={stepsGoal} onChange={(v) => upd({ steps: v })} />
          <SleepWindow hours={f.sleep} quality={f.quality} onHours={(v) => upd({ sleep: v })} onQuality={(q) => upd({ quality: q })} />
          <MoodPicker value={f.mood} onChange={(v) => upd({ mood: v })} />
        </div>
        <Button className="mt-4 w-full h-11" onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? "Saving…" : saved ? <><Check className="mr-1 h-4 w-4" />Saved</> : `Save ${day === today ? "today" : short(day)}${summary ? ` · ${summary}` : ""}`}
        </Button>
        <p className="mt-1.5 text-center text-[11px] text-muted-foreground">Water and vitals are saved the moment you add them.</p>
        <div className="mt-3"><VitalsCard uid={uid} day={day} mode="day" /></div>
      </section>

      {/* Charts */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="font-semibold text-foreground">Your trends</h2>
          <div className="flex rounded-full border border-border p-0.5">
            {RANGES.map((r) => (
              <button key={r} onClick={() => setRange(r)} className={cn("h-8 px-3 rounded-full text-xs font-medium", range === r ? "bg-primary text-primary-foreground" : "text-muted-foreground")}>{r}d</button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <ChartCard icon={<Footprints className="h-4 w-4" />} title="Steps" avg={avg("steps")} unit="steps" fmt={(v) => Math.round(v).toLocaleString()}>
            <BarChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="d" tick={{ fontSize: 10 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 10 }} width={36} /><Tooltip />
              <ReferenceLine y={stepsGoal} stroke="hsl(var(--primary))" strokeDasharray="4 4" /><Bar dataKey="steps" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} /></BarChart>
          </ChartCard>
          <ChartCard icon={<Moon className="h-4 w-4" />} title="Sleep" avg={avg("sleep")} unit="h" fmt={(v) => v.toFixed(1)}>
            <LineChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="d" tick={{ fontSize: 10 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 10 }} width={28} domain={[0, 12]} /><Tooltip />
              <ReferenceLine y={7} stroke="hsl(var(--primary))" strokeDasharray="4 4" /><Line type="monotone" dataKey="sleep" stroke="hsl(var(--primary))" strokeWidth={2} connectNulls dot={{ r: 3 }} /></LineChart>
          </ChartCard>
          <ChartCard icon={<Smile className="h-4 w-4" />} title="Mood" avg={avg("mood")} unit="/ 5" fmt={(v) => `${MOODS[Math.round(v) - 1]?.e ?? ""} ${v.toFixed(1)}`}>
            <LineChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="d" tick={{ fontSize: 10 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 10 }} width={28} domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} /><Tooltip />
              <Line type="monotone" dataKey="mood" stroke="hsl(var(--scoring-average))" strokeWidth={2} connectNulls dot={{ r: 3 }} /></LineChart>
          </ChartCard>
          <ChartCard icon={<Droplets className="h-4 w-4" />} title="Water" avg={avg("water")} unit="L" fmt={(v) => v.toFixed(1)}>
            <BarChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="d" tick={{ fontSize: 10 }} interval="preserveStartEnd" /><YAxis tick={{ fontSize: 10 }} width={28} /><Tooltip />
              <ReferenceLine y={waterGoal / 1000} stroke="hsl(var(--primary))" strokeDasharray="4 4" /><Bar dataKey="water" fill="hsl(var(--primary) / 0.6)" radius={[4, 4, 0, 0]} /></BarChart>
          </ChartCard>
          <VitalsCard uid={uid} mode="trends" />
        </div>
      </section>

      {/* Day-wise list */}
      <section className="rounded-2xl border border-border bg-card shadow-sm">
        <h2 className="px-4 pt-4 pb-2 font-semibold text-foreground">Daily log</h2>
        {logged.length === 0 ? <p className="px-4 pb-4 text-sm text-muted-foreground">Nothing logged yet. Pick a day above and save.</p> : (
          <ul className="divide-y divide-border">
            {logged.map((d) => {
              const w = (waterByDay.get(d.day) || []).reduce((a, x) => a + x.amount_ml, 0);
              return (
                <li key={d.day}>
                  <button className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/50" onClick={() => { setDay(d.day); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                    <span className="w-14 shrink-0 text-sm font-semibold text-foreground">{d.day === today ? "Today" : short(d.day)}</span>
                    <span className="flex-1 min-w-0 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {d.steps != null && <span>👣 {d.steps.toLocaleString()}</span>}
                      {d.sleep_hours != null && <span>🌙 {Number(d.sleep_hours)} h{d.sleep_quality ? ` (${d.sleep_quality}/5)` : ""}</span>}
                      {d.mood && <span>{MOODS[d.mood - 1]?.e}</span>}
                      {w > 0 && <span>💧 {(w / 1000).toFixed(1)} L</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function ChartCard({ icon, title, avg, unit, fmt, children }: { icon: React.ReactNode; title: string; avg: number | null; unit: string; fmt: (v: number) => string; children: React.ReactElement }) {
  return (
    <div className="rounded-xl border border-border p-3 min-w-0">
      <div className="flex items-center justify-between mb-2">
        <p className="flex items-center gap-1.5 text-sm font-medium text-foreground"><span className="text-primary">{icon}</span>{title}</p>
        <p className="text-xs text-muted-foreground">Avg {avg != null ? `${fmt(avg)} ${unit}` : "—"}</p>
      </div>
      <div className="h-40"><ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer></div>
    </div>
  );
}
