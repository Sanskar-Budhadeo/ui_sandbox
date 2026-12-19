import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Utensils, Plus, Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { format, isToday, isYesterday } from "date-fns";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileDietHistoryRedesign } from "@/consumer/components/diet/MobileDietHistoryRedesign";

const dayLabel = (d: Date) => {
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEE, d MMM yyyy");
};

const DietHistory = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isMobile } = useMobileDetection();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("diet_meals")
        .select("*")
        .eq("user_id", user.id)
        .order("consumed_at", { ascending: false })
        .limit(500);
      setRows(data || []);
      setLoading(false);
    })();
  }, [user?.id]);

  const grouped = useMemo(() => {
    const map = new Map<string, { date: Date; meals: any[]; totalKcal: number }>();
    for (const m of rows) {
      const d = new Date(m.consumed_at);
      const key = format(d, "yyyy-MM-dd");
      const dayStart = new Date(d); dayStart.setHours(0, 0, 0, 0);
      const entry = map.get(key) || { date: dayStart, meals: [], totalKcal: 0 };
      entry.meals.push(m);
      entry.totalKcal += m.total_kcal || 0;
      map.set(key, entry);
    }
    return Array.from(map.values());
  }, [rows]);

  if (isMobile) {
    return <MobileDietHistoryRedesign grouped={grouped} loading={loading} />;
  }

  return (
    <div className="w-full bg-background pb-24">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1.5 rounded-lg hover:bg-muted">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-base font-semibold text-foreground">Diet history</div>
          <div className="text-xs text-muted-foreground">All your logged meals</div>
        </div>
        <Button size="sm" onClick={() => navigate("/diet/scan?mode=meal")}>
          <Plus className="h-4 w-4 mr-1" /> New
        </Button>
      </div>

      <div className="p-4 space-y-6">
        {loading && <div className="text-sm text-muted-foreground">Loading…</div>}
        {!loading && grouped.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            <Utensils className="h-8 w-8 mx-auto mb-2 opacity-50" />
            No meals logged yet. Snap a thali or scan a packet to start.
          </div>
        )}

        {grouped.map((g) => (
          <div key={g.date.toISOString()}>
            <div className="flex items-center justify-between mb-2">
              <div className="text-sm font-bold text-foreground">{dayLabel(g.date)}</div>
              <div className="text-xs text-muted-foreground">
                {g.meals.length} meal{g.meals.length === 1 ? "" : "s"} • {Math.round(g.totalKcal)} kcal
              </div>
            </div>
            <div className="space-y-2">
              {g.meals.map((m) => (
                <button
                  key={m.id}
                  onClick={() => navigate(`/diet/meal/${m.id}`)}
                  className="w-full text-left rounded-2xl border border-border bg-card overflow-hidden hover:border-foreground/20 transition flex"
                >
                  {m.photo_url ? (
                    <img src={m.photo_url} alt={m.name || ""} className="w-20 h-20 object-cover shrink-0" />
                  ) : (
                    <div className="w-20 h-20 bg-muted flex items-center justify-center shrink-0">
                      <Utensils className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 p-3 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-foreground truncate">{m.name || "Meal"}</div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {format(new Date(m.consumed_at), "h:mm a")}
                          {m.cuisine && ` • ${m.cuisine}`}
                          {m.source === "label_scan" && " • Label"}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {m.is_favorite && <Heart className="h-3.5 w-3.5 text-scoring-poor fill-scoring-poor" />}
                        <span className="text-xs font-bold text-foreground">{Math.round(m.total_kcal)} kcal</span>
                      </div>
                    </div>
                    <div className="mt-1 flex gap-1.5 text-[10px]">
                      <span className="px-1.5 py-0.5 rounded-full bg-category-medicine-light/50 text-category-medicine">P {Math.round(m.total_protein_g || 0)}g</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-category-hair-light/50 text-category-hair">C {Math.round(m.total_carbs_g || 0)}g</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-category-cosmetic-light/50 text-category-cosmetic">F {Math.round(m.total_fat_g || 0)}g</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DietHistory;