import { Card, CardContent } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const inr = (v: number | null | undefined) =>
  `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;

export const pct = (v: number | null | undefined, digits = 1) =>
  `${(Number(v) || 0).toFixed(digits)}%`;

export type FinanceKpi = {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "positive" | "negative" | "warning";
  onClick?: () => void;
};

const toneText: Record<string, string> = {
  default: "text-foreground",
  positive: "text-scoring-excellent",
  negative: "text-destructive",
  warning: "text-scoring-average",
};

/** Standard KPI strip used by every Money report: labelled group, equal cards, Indian-formatted values. */
export function FinanceKpiGrid({ title, items, cols = 4 }: { title?: string; items: FinanceKpi[]; cols?: 2 | 3 | 4 | 5 | 6 }) {
  const lg = { 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" }[cols];
  return (
    <section className="space-y-2">
      {title && <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>}
      <div className={cn("grid gap-3 grid-cols-2", lg)}>
        {items.map((k) => {
          const Icon = k.icon;
          return (
            <Card
              key={k.label}
              className={cn("min-w-0 rounded-xl", k.onClick && "cursor-pointer hover:shadow-md transition-shadow")}
              onClick={k.onClick}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground">
                  {Icon && <Icon className="h-4 w-4 shrink-0 text-primary" />}
                  <p className="text-xs font-medium truncate">{k.label}</p>
                </div>
                <p className={cn("mt-2 text-xl font-bold tabular-nums truncate", toneText[k.tone || "default"])} title={String(k.value)}>
                  {k.value}
                </p>
                {k.hint && <p className="text-[11px] text-muted-foreground truncate" title={k.hint}>{k.hint}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
