import { cn } from "@/lib/utils";

interface Props {
  label: string;
  value: number;
  goal: number;
  unit?: string;
  color?: "good" | "average" | "poor";
}
export const MacroBar = ({ label, value, goal, unit = "g", color = "good" }: Props) => {
  const pct = Math.min(100, (value / Math.max(goal, 1)) * 100);
  const colorClass = {
    good: "bg-scoring-excellent",
    average: "bg-scoring-average",
    poor: "bg-scoring-poor",
  }[color];
  return (
    <div className="rounded-2xl bg-card/60 border border-border p-3 min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-lg font-bold text-foreground">{Math.round(value)}</span>
        <span className="text-xs text-muted-foreground">/ {goal}{unit}</span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className={cn("h-full rounded-full transition-all", colorClass)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};
