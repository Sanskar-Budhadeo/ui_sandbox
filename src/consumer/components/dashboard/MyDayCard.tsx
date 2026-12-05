import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Droplets, Footprints, Moon, Smile, Plus, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const db = supabase as any;
const MOODS = ["😞", "😕", "😐", "🙂", "😄"];

const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };

function Ring({ pct, size = 56, children, className }: { pct: number; size?: number; children: React.ReactNode; className?: string }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={6} className="stroke-muted fill-none" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} strokeWidth={6} strokeLinecap="round"
          className={cn("fill-none", className)}
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - Math.min(1, pct / 100)) }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}

export function MyDayCard({ uid }: { uid?: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const day = todayStr();

  const { data } = useQuery({
    queryKey: ["ls-myday", uid, day],
    enabled: !!uid,
    queryFn: async () => {
      const [daily, water, goals] = await Promise.all([
        db.from("lifestyle_daily").select("steps,sleep_hours,mood").eq("user_id", uid).eq("day", day).maybeSingle(),
        db.from("lifestyle_water_logs").select("amount_ml").eq("user_id", uid).gte("logged_at", startOfToday()),
        db.from("lifestyle_goals").select("water_goal_ml,steps_goal").eq("user_id", uid).maybeSingle(),
      ]);
      const waterMl = (water.data || []).reduce((s: number, w: any) => s + (w.amount_ml || 0), 0);
      return {
        steps: daily.data?.steps ?? 0,
        sleep: Number(daily.data?.sleep_hours ?? 0),
        mood: daily.data?.mood ?? null,
        waterMl,
        waterGoal: goals.data?.water_goal_ml || 2500,
        stepsGoal: goals.data?.steps_goal || 8000,
      };
    },
  });

  const addWater = useMutation({
    mutationFn: async () => {
      const { error } = await db.from("lifestyle_water_logs").insert({ user_id: uid, amount_ml: 250 });
      if (error) throw error;
    },
    onSuccess: () => {
      try { navigator.vibrate?.(15); } catch { /* noop */ }
      qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("ls-") });
      toast({ title: "+250 ml water added" });
    },
    onError: (e: any) => toast({ title: "Couldn't add water", description: e?.message, variant: "destructive" }),
  });

  if (!uid) return null;
  const d = data ?? { steps: 0, sleep: 0, mood: null, waterMl: 0, waterGoal: 2500, stepsGoal: 8000 };
  const waterPct = (d.waterMl / d.waterGoal) * 100;
  const stepsPct = (d.steps / d.stepsGoal) * 100;
  const sleepPct = (d.sleep / 8) * 100;
  const done = [waterPct >= 100, stepsPct >= 100, sleepPct >= 87, d.mood != null].filter(Boolean).length;

  const items = [
    { key: "water", label: "Water", value: `${(d.waterMl / 1000).toFixed(1)} L`, pct: waterPct, Icon: Droplets, ring: "stroke-category-cosmetic", icon: "text-category-cosmetic" },
    { key: "steps", label: "Steps", value: d.steps >= 1000 ? `${(d.steps / 1000).toFixed(1)}k` : String(d.steps), pct: stepsPct, Icon: Footprints, ring: "stroke-primary", icon: "text-primary" },
    { key: "sleep", label: "Sleep", value: d.sleep ? `${d.sleep} h` : "—", pct: sleepPct, Icon: Moon, ring: "stroke-category-medicine", icon: "text-category-medicine" },
  ];

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h2 className="font-semibold text-foreground">My Day</h2>
          <p className="text-xs text-muted-foreground">{done} of 4 goals done today</p>
        </div>
        <button
          onClick={() => navigate("/lifestyle")}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary min-h-[44px] px-2"
        >
          Open tracker <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {items.map(({ key, label, value, pct, Icon, ring, icon }) => (
          <button key={key} onClick={() => navigate("/lifestyle")} className="flex flex-col items-center gap-1 rounded-xl py-1 hover:bg-muted/50 transition-colors">
            <Ring pct={pct} className={ring}><Icon className={cn("w-5 h-5", icon)} /></Ring>
            <span className="text-sm font-semibold text-foreground leading-none">{value}</span>
            <span className="text-[11px] text-muted-foreground">{label}</span>
          </button>
        ))}
        <button onClick={() => navigate("/lifestyle")} className="flex flex-col items-center gap-1 rounded-xl py-1 hover:bg-muted/50 transition-colors">
          <Ring pct={d.mood != null ? 100 : 0} className="stroke-category-hair">
            {d.mood != null ? <span className="text-2xl">{MOODS[Math.max(0, Math.min(4, d.mood - 1))]}</span> : <Smile className="w-5 h-5 text-category-hair" />}
          </Ring>
          <span className="text-sm font-semibold text-foreground leading-none">{d.mood != null ? "Logged" : "—"}</span>
          <span className="text-[11px] text-muted-foreground">Mood</span>
        </button>
      </div>

      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={() => addWater.mutate()}
        disabled={addWater.isPending}
        className="mt-3 w-full h-11 rounded-xl bg-accent text-accent-foreground font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
      >
        <Plus className="w-4 h-4" /> Add a glass of water (250 ml)
      </motion.button>
    </section>
  );
}
