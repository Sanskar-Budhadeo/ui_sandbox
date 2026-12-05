import { motion } from "framer-motion";
import { Footprints, Minus, Plus, PartyPopper } from "lucide-react";
import { Slider } from "@/components/ui/slider";
import { tap } from "./haptic";

export function StepsRing({ value, goal, onChange }: { value: number; goal: number; onChange: (v: number) => void }) {
  const pct = Math.min(1, value / goal);
  const r = 42, c = 2 * Math.PI * r;
  const hit = value >= goal;
  const set = (v: number) => { tap(); onChange(Math.max(0, Math.min(100000, v))); };

  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground"><Footprints className="h-4 w-4 text-primary" />Steps</p>
      <div className="flex items-center gap-4">
        <div className="relative h-24 w-24 shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth="9" />
            <motion.circle cx="50" cy="50" r={r} fill="none" stroke="hsl(var(--primary))" strokeWidth="9" strokeLinecap="round"
              strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ type: "spring", stiffness: 70, damping: 15 }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            {hit ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1, rotate: [0, -10, 10, 0] }}><PartyPopper className="h-6 w-6 text-primary" /></motion.span>
              : <span className="text-sm font-bold text-foreground">{Math.round(pct * 100)}%</span>}
          </div>
        </div>
        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button aria-label="Minus 1000 steps" onClick={() => set(value - 1000)} className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card"><Minus className="h-4 w-4" /></button>
            <div className="text-center">
              <p className="text-xl font-bold text-foreground">{value.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">goal {goal.toLocaleString()}</p>
            </div>
            <button aria-label="Plus 1000 steps" onClick={() => set(value + 1000)} className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card"><Plus className="h-4 w-4" /></button>
          </div>
          <Slider value={[value]} min={0} max={Math.max(goal * 2, 20000)} step={500} onValueChange={([v]) => onChange(v)} />
        </div>
      </div>
    </div>
  );
}
