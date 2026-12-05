import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Moon, Star, Sun } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { tap } from "./haptic";

const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const fromMin = (m: number) => { const v = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`; };

/** Bedtime/wake picker; only total hours are stored. */
export function SleepWindow({ hours, quality, onHours, onQuality }: {
  hours: number; quality: number; onHours: (h: number) => void; onQuality: (q: number) => void;
}) {
  const [wake, setWake] = useState("07:00");
  const [bed, setBed] = useState(fromMin(toMin("07:00") - Math.round(hours * 60)));
  useEffect(() => { setBed(fromMin(toMin(wake) - Math.round(hours * 60))); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [hours]);

  const fromTimes = (b: string, w: string) => {
    let d = toMin(w) - toMin(b); if (d <= 0) d += 1440;
    onHours(Math.round((d / 60) * 2) / 2);
  };

  return (
    <div className="rounded-2xl border border-border bg-muted/30 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-foreground"><Moon className="h-4 w-4 text-primary" />Sleep</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted-foreground">Bedtime
          <Input type="time" className="h-11" value={bed} onChange={(e) => { setBed(e.target.value); fromTimes(e.target.value, wake); }} />
        </label>
        <label className="text-xs text-muted-foreground">Wake up
          <Input type="time" className="h-11" value={wake} onChange={(e) => { setWake(e.target.value); fromTimes(bed, e.target.value); }} />
        </label>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Moon className="h-4 w-4 text-muted-foreground" />
        <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-muted">
          <motion.div className="h-full rounded-full bg-primary" initial={false} animate={{ width: `${Math.min(100, (hours / 12) * 100)}%` }} />
        </div>
        <Sun className="h-4 w-4 text-muted-foreground" />
        <span className="w-12 text-right text-sm font-bold text-foreground">{hours ? `${hours}h` : "—"}</span>
      </div>
      <Slider className="mt-3" value={[hours]} min={0} max={14} step={0.5} onValueChange={([v]) => onHours(v)} />
      <div className="mt-3 flex items-center justify-between">
        <span className="text-xs text-muted-foreground">Quality</span>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((q) => (
            <motion.button key={q} whileTap={{ scale: 0.8 }} aria-label={`Quality ${q}`} onClick={() => { tap(); onQuality(quality === q ? 0 : q); }}
              className="flex h-11 w-9 items-center justify-center">
              <Star className={cn("h-6 w-6", q <= quality ? "fill-primary text-primary" : "text-muted-foreground")} />
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
