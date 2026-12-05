import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Droplets, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { tap } from "./haptic";

type Water = { id: string; amount_ml: number; logged_at: string };
const QUICK = [{ label: "Glass", ml: 250 }, { label: "Bottle", ml: 500 }, { label: "Large", ml: 1000 }];

export function WaterGlass({ entries, goal, onAdd, onRemove, busy }: {
  entries: Water[]; goal: number; onAdd: (ml: number) => void; onRemove: (id: string) => void; busy?: boolean;
}) {
  const total = entries.reduce((a, w) => a + w.amount_ml, 0);
  const pct = Math.min(100, (total / goal) * 100);
  const [pop, setPop] = useState<{ k: number; ml: number } | null>(null);
  const [custom, setCustom] = useState("");

  const add = (ml: number) => {
    if (!ml || ml < 50 || ml > 3000) return;
    tap(); setPop({ k: Date.now(), ml }); onAdd(ml);
    setTimeout(() => setPop(null), 900);
  };

  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-4">
      <div className="flex items-center gap-4">
        <div className="relative h-36 w-24 shrink-0 overflow-hidden rounded-b-[2rem] rounded-t-lg border-2 border-primary/40 bg-card">
          <motion.div className="absolute inset-x-0 bottom-0 bg-primary/70" initial={false}
            animate={{ height: `${pct}%` }} transition={{ type: "spring", stiffness: 80, damping: 16 }}>
            <motion.div className="absolute -top-2 left-[-50%] h-4 w-[200%] rounded-[50%] bg-primary/70"
              animate={{ x: ["0%", "25%", "0%"] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }} />
          </motion.div>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold text-foreground">{(total / 1000).toFixed(2)}L</span>
            <span className="text-[10px] text-muted-foreground">of {(goal / 1000).toFixed(1)}L</span>
          </div>
          <AnimatePresence>
            {pop && (
              <motion.span key={pop.k} className="absolute left-1/2 top-2 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground"
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: -4 }} exit={{ opacity: 0, y: -16 }}>+{pop.ml}</motion.span>
            )}
          </AnimatePresence>
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground"><Droplets className="h-4 w-4 text-primary" />Water</p>
          <div className="grid grid-cols-3 gap-2">
            {QUICK.map((q) => (
              <motion.button key={q.ml} whileTap={{ scale: 0.9 }} disabled={busy} onClick={() => add(q.ml)}
                className="flex h-14 flex-col items-center justify-center rounded-xl border border-border bg-card text-xs font-medium text-foreground hover:border-primary disabled:opacity-50">
                <span>{q.label}</span><span className="text-[10px] text-muted-foreground">{q.ml >= 1000 ? "1 L" : `${q.ml} ml`}</span>
              </motion.button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input className="h-11" type="number" inputMode="numeric" placeholder="Custom ml" value={custom} onChange={(e) => setCustom(e.target.value)} />
            <Button variant="outline" className="h-11 w-11 shrink-0 p-0" aria-label="Add custom amount" disabled={busy}
              onClick={() => { add(parseInt(custom)); setCustom(""); }}><Plus className="h-4 w-4" /></Button>
          </div>
        </div>
      </div>
      {entries.length > 0 && (
        <ul className="mt-3 space-y-1 border-l-2 border-primary/30 pl-3">
          {entries.map((w) => (
            <li key={w.id} className="flex items-center justify-between text-xs text-foreground">
              <span><span className="text-muted-foreground">{new Date(w.logged_at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span> · {w.amount_ml} ml</span>
              <button aria-label="Remove" onClick={() => onRemove(w.id)} className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"><Trash2 className="h-3.5 w-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
