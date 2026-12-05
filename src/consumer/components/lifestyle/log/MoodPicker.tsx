import { motion } from "framer-motion";
import { Smile } from "lucide-react";
import { cn } from "@/lib/utils";
import { tap } from "./haptic";

export const MOODS = [{ e: "😞", l: "Low" }, { e: "😕", l: "Meh" }, { e: "😐", l: "Okay" }, { e: "🙂", l: "Good" }, { e: "😄", l: "Great" }];

export function MoodPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground"><Smile className="h-4 w-4 text-primary" />Mood</p>
      <div className="grid grid-cols-5 gap-1.5">
        {MOODS.map((m, i) => {
          const on = value === i + 1;
          return (
            <motion.button key={i} whileTap={{ scale: 0.85 }} animate={on ? { scale: [1, 1.2, 1] } : { scale: 1 }}
              onClick={() => { tap(); onChange(on ? 0 : i + 1); }} aria-label={`Mood ${m.l}`}
              className={cn("flex h-16 flex-col items-center justify-center rounded-xl border", on ? "border-primary bg-accent" : "border-border bg-card opacity-75")}>
              <span className="text-2xl leading-none">{m.e}</span>
              <span className={cn("mt-1 text-[10px]", on ? "font-semibold text-accent-foreground" : "text-muted-foreground")}>{m.l}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
