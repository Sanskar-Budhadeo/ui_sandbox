import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface DietMeal {
  id: string;
  consumed_at: string;
  source: string;
  name: string | null;
  cuisine: string | null;
  servings: number;
  photo_url: string | null;
  total_kcal: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  total_fiber_g: number;
  total_sugar_g: number;
  total_sodium_mg: number;
  optimal_verdict: string | null;
  is_favorite: boolean;
}

export const useDietToday = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["diet-today", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const { data, error } = await supabase
        .from("diet_meals")
        .select("*")
        .eq("user_id", user!.id)
        .gte("consumed_at", start.toISOString())
        .order("consumed_at", { ascending: false });
      if (error) throw error;
      const meals = (data || []) as DietMeal[];
      const totals = meals.reduce(
        (a, m) => ({
          kcal: a.kcal + (m.total_kcal || 0),
          protein: a.protein + (m.total_protein_g || 0),
          carbs: a.carbs + (m.total_carbs_g || 0),
          fat: a.fat + (m.total_fat_g || 0),
          fiber: a.fiber + (m.total_fiber_g || 0),
          sugar: a.sugar + (m.total_sugar_g || 0),
          sodium: a.sodium + (m.total_sodium_mg || 0),
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }
      );
      return { meals, totals };
    },
  });
};

// Day-wise kcal trend for the last N days (default 7)
export const useDietTrend = (days = 7) => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["diet-trend", user?.id, days],
    enabled: !!user?.id,
    queryFn: async () => {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      since.setDate(since.getDate() - (days - 1));
      const { data, error } = await supabase
        .from("diet_meals")
        .select("consumed_at,total_kcal,total_fiber_g,total_sugar_g,total_sodium_mg")
        .eq("user_id", user!.id)
        .gte("consumed_at", since.toISOString());
      if (error) throw error;

      // Build day buckets
      const buckets: Record<string, { kcal: number; fiber: number; sugar: number; sodium: number }> = {};
      for (let i = 0; i < days; i++) {
        const d = new Date(since);
        d.setDate(since.getDate() + i);
        const key = d.toISOString().slice(0, 10);
        buckets[key] = { kcal: 0, fiber: 0, sugar: 0, sodium: 0 };
      }
      for (const m of data || []) {
        const key = (m as any).consumed_at.slice(0, 10);
        if (!buckets[key]) continue;
        buckets[key].kcal += Number((m as any).total_kcal || 0);
        buckets[key].fiber += Number((m as any).total_fiber_g || 0);
        buckets[key].sugar += Number((m as any).total_sugar_g || 0);
        buckets[key].sodium += Number((m as any).total_sodium_mg || 0);
      }
      return Object.entries(buckets).map(([date, v]) => ({
        date,
        label: new Date(date).toLocaleDateString("en-IN", { weekday: "short" }),
        kcal: Math.round(v.kcal),
        fiber: Math.round(v.fiber),
        sugar: Math.round(v.sugar),
        sodium: Math.round(v.sodium),
      }));
    },
  });
};
