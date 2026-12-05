import { cn } from "@/lib/utils";

/** Horizontal day picker; each day shows a mini ring of goal completion. */
export function DayStrip({ days, today, selected, onSelect, progress }: {
  days: string[]; today: string; selected: string; onSelect: (d: string) => void; progress: (d: string) => number;
}) {
  return (
    <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
      {days.map((k) => {
        const on = selected === k, p = progress(k), r = 9, c = 2 * Math.PI * r;
        return (
          <button key={k} onClick={() => onSelect(k)}
            className={cn("flex h-[4.5rem] w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border text-xs font-medium",
              on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground")}>
            <span>{k === today ? "Today" : new Date(`${k}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" })}</span>
            <span className="text-sm font-bold">{Number(k.slice(8))}</span>
            <svg viewBox="0 0 24 24" className="h-4 w-4 -rotate-90">
              <circle cx="12" cy="12" r={r} fill="none" stroke="currentColor" strokeOpacity={0.2} strokeWidth="3" />
              {p > 0 && <circle cx="12" cy="12" r={r} fill="none" stroke={on ? "currentColor" : "hsl(var(--primary))"} strokeWidth="3" strokeDasharray={c} strokeDashoffset={c * (1 - p)} strokeLinecap="round" />}
            </svg>
          </button>
        );
      })}
    </div>
  );
}
