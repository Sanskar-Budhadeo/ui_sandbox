import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Footprints, Moon, Smile, Timer, Plus, Minus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { lsKey } from "./lsKeys";

const db = supabase as any;
const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

type Daily = { steps: number | null; sleep_hours: number | null; sleep_quality: number | null; mood: number | null };
type Fast = { id: string; started_at: string; ended_at: string | null; target_hours: number };

const MOODS = ["😞", "😕", "😐", "🙂", "😄"];
const PLANS = [12, 14, 16, 18];

export function DailyHabits({ uid, stepsGoal }: { uid: string; stepsGoal: number }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const day = todayStr();
  const [stepsInput, setStepsInput] = useState("");
  const [now, setNow] = useState(Date.now());
  const [plan, setPlan] = useState(16);

  const daily = useQuery({
    queryKey: ["ls-daily", uid, day],
    queryFn: async () => {
      const { data } = await db.from("lifestyle_daily").select("steps,sleep_hours,sleep_quality,mood").eq("user_id", uid).eq("day", day).maybeSingle();
      return (data || { steps: null, sleep_hours: null, sleep_quality: null, mood: null }) as Daily;
    },
  });
  const fast = useQuery({
    queryKey: ["ls-fast", uid],
    queryFn: async () => {
      const { data } = await db.from("lifestyle_fasts").select("*").eq("user_id", uid).order("started_at", { ascending: false }).limit(1).maybeSingle();
      return (data || null) as Fast | null;
    },
  });

  const active = fast.data && !fast.data.ended_at ? fast.data : null;
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, [active]);

  const onErr = (e: any) => toast({ title: "Couldn't save", description: e?.message ?? "Please try again", variant: "destructive" });

  const saveDaily = useMutation({
    mutationFn: async (patch: Partial<Daily>) => {
      const { error } = await db.from("lifestyle_daily").upsert({ user_id: uid, day, ...daily.data, ...patch, updated_at: new Date().toISOString() }, { onConflict: "user_id,day" });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ predicate: lsKey }),
    onError: onErr,
  });
  const startFast = useMutation({
    mutationFn: async () => { const { error } = await db.from("lifestyle_fasts").insert({ user_id: uid, target_hours: plan }); if (error) throw error; },
    onSuccess: () => { setNow(Date.now()); qc.invalidateQueries({ predicate: lsKey }); },
    onError: onErr,
  });
  const endFast = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("lifestyle_fasts").update({ ended_at: new Date().toISOString() }).eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ predicate: lsKey }); toast({ title: "Fast ended" }); },
    onError: onErr,
  });

  const d = daily.data;
  const steps = d?.steps ?? 0;
  const stepsPct = Math.min(100, (steps / (stepsGoal || 8000)) * 100);
  const sleep = Number(d?.sleep_hours ?? 0);

  const elapsedH = active ? (now - new Date(active.started_at).getTime()) / 3600000 : 0;
  const fastPct = active ? Math.min(100, (elapsedH / active.target_hours) * 100) : 0;
  const fmt = (h: number) => `${Math.floor(h)}h ${String(Math.floor((h % 1) * 60)).padStart(2, "0")}m`;

  const addSteps = () => {
    const n = parseInt(stepsInput);
    if (!n || n < 0 || n > 100000) return toast({ title: "Enter steps between 1 and 100,000", variant: "destructive" });
    saveDaily.mutate({ steps: n });
    setStepsInput("");
  };

  return (
    <div className="grid gap-4">
      <Card icon={<Timer className="h-5 w-5" />} title="Fasting timer">
        {active ? (
          <>
            <p className="text-2xl font-bold text-foreground">{fmt(elapsedH)} <span className="text-sm font-normal text-muted-foreground">/ {active.target_hours}h</span></p>
            <Bar pct={fastPct} />
            <p className="mt-2 text-xs text-muted-foreground">
              {fastPct >= 100 ? "Goal reached! You can eat now." : `Ends around ${new Date(new Date(active.started_at).getTime() + active.target_hours * 3600000).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`}
            </p>
            <Button variant="outline" className="mt-3 h-11 w-full" onClick={() => endFast.mutate(active.id)} disabled={endFast.isPending}>End fast</Button>
          </>
        ) : (
          <>
            <div className="grid grid-cols-4 gap-1.5">
              {PLANS.map((p) => (
                <button key={p} onClick={() => setPlan(p)}
                  className={cn("h-10 rounded-lg border text-sm font-medium", plan === p ? "border-primary bg-accent text-accent-foreground" : "border-border text-muted-foreground")}>{p}:{24 - p}</button>
              ))}
            </div>
            <Button className="mt-3 h-11 w-full" onClick={() => startFast.mutate()} disabled={startFast.isPending}>Start {plan}-hour fast</Button>
          </>
        )}
      </Card>
    </div>
  );
}

function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm min-w-0">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-9 h-9 rounded-xl bg-accent text-accent-foreground flex items-center justify-center">{icon}</span>
        <h2 className="font-semibold text-foreground">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
    </div>
  );
}
