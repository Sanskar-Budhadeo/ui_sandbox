import { BentoTile } from "./BentoTile";
import { Pill, Palette, Leaf, Wind, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

export type Activity = {
  id: string;
  type: "medicine" | "cosmetic" | "skin" | "hair";
  title: string;
  score?: number | null;
  date: string;
  path: string;
};

const meta = {
  medicine: { icon: Pill, tone: "bg-category-medicine/15 text-category-medicine", label: "Medicine" },
  cosmetic: { icon: Palette, tone: "bg-category-cosmetic/15 text-category-cosmetic", label: "Cosmetic" },
  skin: { icon: Leaf, tone: "bg-category-skin/15 text-category-skin", label: "Skin" },
  hair: { icon: Wind, tone: "bg-category-hair/15 text-category-hair", label: "Hair" },
} as const;

export const RecentActivityStrip = ({ activities }: { activities: Activity[] }) => {
  const navigate = useNavigate();
  if (!activities.length) return null;

  return (
    <BentoTile tone="white" className="p-5">
      <div className="flex items-center justify-between mb-4 px-1">
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">Recent activity</div>
          <h3 className="font-semibold text-foreground text-base">Your latest scans</h3>
        </div>
        <button
          onClick={() => navigate("/reports")}
          className="text-xs font-medium text-primary hover:underline flex items-center gap-1"
        >
          See all <ArrowRight className="w-3 h-3" />
        </button>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
        {activities.map((a) => {
          const m = meta[a.type];
          const Icon = m.icon;
          return (
            <button
              key={a.id}
              onClick={() => navigate(a.path)}
              className="snap-start shrink-0 w-52 text-left p-4 rounded-2xl border border-border bg-card hover:bg-muted/40 hover:-translate-y-0.5 transition-all"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center", m.tone)}>
                  <Icon className="w-4 h-4" strokeWidth={2.2} />
                </div>
                {typeof a.score === "number" && a.score > 0 && (
                  <span className="text-lg font-bold tabular-nums">{Math.round(a.score)}</span>
                )}
              </div>
              <div className="text-sm font-medium text-foreground truncate">{a.title}</div>
              <div className="text-xs text-muted-foreground mt-0.5">
                {(() => {
                  try {
                    return formatDistanceToNow(new Date(a.date), { addSuffix: true });
                  } catch {
                    return "Recently";
                  }
                })()}
              </div>
            </button>
          );
        })}
      </div>
    </BentoTile>
  );
};
