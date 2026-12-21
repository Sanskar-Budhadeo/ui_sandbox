import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useDietToday } from "@/consumer/hooks/useDietToday";
import { DietTabBar } from "@/consumer/components/diet/DietTabBar";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileDietInsightsRedesign } from "@/consumer/components/diet/MobileDietInsightsRedesign";

const Insights = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: today } = useDietToday();
  const { isMobile } = useMobileDetection();
  const [insights, setInsights] = useState<any[]>([]);
  const [skinTrend, setSkinTrend] = useState<{ count: number; avg: number } | null>(null);
  const [dietWindow, setDietWindow] = useState<{ days: number; avgKcal: number; avgSugar: number } | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      const since = new Date(Date.now() - 30 * 86400000).toISOString();
      const [{ data: meals }, { data: scans }, { data: corrs }] = await Promise.all([
        supabase.from("diet_meals").select("consumed_at,total_kcal,total_sugar_g").eq("user_id", user.id).gte("consumed_at", since),
        supabase.from("scans").select("id,created_at,product_category").eq("user_id", user.id).eq("product_category", "skin").gte("created_at", since),
        supabase.from("diet_skin_correlations").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
      ]);
      setInsights(corrs || []);
      const days = Math.max(1, new Set((meals || []).map(m => m.consumed_at.slice(0, 10))).size);
      const totalKcal = (meals || []).reduce((a, m) => a + (m.total_kcal || 0), 0);
      const totalSugar = (meals || []).reduce((a, m) => a + (m.total_sugar_g || 0), 0);
      setDietWindow({ days, avgKcal: Math.round(totalKcal / days), avgSugar: Math.round(totalSugar / days) });
      setSkinTrend({ count: scans?.length || 0, avg: 0 });
    })();
  }, [user?.id]);

  if (isMobile) {
    return (
      <MobileDietInsightsRedesign
        insights={insights}
        skinTrend={skinTrend}
        dietWindow={dietWindow}
        todayMealsCount={today?.meals.length ?? 0}
      />
    );
  }

  return (
    <div className="w-full bg-background pb-24">


      <div className="mx-5 mt-5 grid grid-cols-2 gap-3">
        <Stat label="Avg kcal/day" value={dietWindow?.avgKcal ?? "—"} sub="last 30 days" />
        <Stat label="Avg sugar/day" value={dietWindow?.avgSugar != null ? `${dietWindow.avgSugar}g` : "—"} sub="last 30 days" />
        <Stat label="Skin scans" value={skinTrend?.count ?? "—"} sub="last 30 days" />
        <Stat label="Meals logged" value={today?.meals.length ?? 0} sub="today" />
      </div>

      <div className="mx-5 mt-5">
        <h2 className="text-sm font-bold text-foreground mb-2">Insights</h2>
        {insights.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Log meals and skin scans for 14+ days to unlock personalised insights.
          </div>
        ) : (
          <div className="space-y-3">
            {insights.map((c) => (
              <div key={c.id} className="rounded-2xl border border-category-skin/30 bg-category-skin-light/40 p-4">
                <div className="font-semibold text-foreground">{c.insight_title}</div>
                <p className="text-sm text-muted-foreground mt-1">{c.insight_body}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      <DietTabBar />
    </div>
  );
};

const Stat = ({ label, value, sub }: any) => (
  <div className="rounded-2xl border border-border bg-card p-3">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="text-xl font-bold text-foreground mt-1">{value}</div>
    <div className="text-[10px] text-muted-foreground">{sub}</div>
  </div>
);

export default Insights;