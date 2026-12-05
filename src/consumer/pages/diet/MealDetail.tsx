import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { StateMessage } from "@/consumer/components/shared/StateMessage";
import { ArrowLeft, Trash2, Heart, Utensils } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

const MealDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [meal, setMeal] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id || !user?.id) return;
    (async () => {
      setLoading(true);
      const { data: m } = await supabase.from("diet_meals").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
      const { data: it } = await supabase.from("diet_meal_items").select("*").eq("meal_id", id);
      setMeal(m);
      setItems(it || []);
      setLoading(false);
    })();
  }, [id, user?.id]);

  const remove = async () => {
    if (!meal) return;
    if (!window.confirm("Delete this meal from history?")) return;
    await supabase.from("diet_meals").delete().eq("id", meal.id);
    qc.invalidateQueries({ queryKey: ["diet-today"] });
    toast({ title: "Removed" });
    navigate("/diet");
  };

  const toggleFav = async () => {
    if (!meal) return;
    const next = !meal.is_favorite;
    await supabase.from("diet_meals").update({ is_favorite: next }).eq("id", meal.id);
    setMeal({ ...meal, is_favorite: next });
    qc.invalidateQueries({ queryKey: ["diet-today"] });
  };

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  if (!meal) return <StateMessage title="Meal not found" description="This meal may have been deleted." action={<button className="text-sm text-primary font-medium" onClick={() => navigate(-1)}>Go back</button>} />;

  const macros = [
    { k: "Calories", v: Math.round(meal.total_kcal || 0), u: "kcal", c: "bg-scoring-excellent/10 text-scoring-excellent" },
    { k: "Protein", v: Math.round(meal.total_protein_g || 0), u: "g", c: "bg-scoring-good/10 text-scoring-good" },
    { k: "Carbs", v: Math.round(meal.total_carbs_g || 0), u: "g", c: "bg-scoring-average/10 text-scoring-average" },
    { k: "Fat", v: Math.round(meal.total_fat_g || 0), u: "g", c: "bg-scoring-poor/10 text-scoring-poor" },
    { k: "Fiber", v: Math.round(meal.total_fiber_g || 0), u: "g", c: "bg-muted text-foreground" },
    { k: "Sugar", v: Math.round(meal.total_sugar_g || 0), u: "g", c: "bg-muted text-foreground" },
    { k: "Sodium", v: Math.round(meal.total_sodium_mg || 0), u: "mg", c: "bg-muted text-foreground" },
  ];

  return (
    <div className="w-full bg-background pb-24">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1.5 rounded-lg hover:bg-muted">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-base font-semibold text-foreground line-clamp-2 break-words">{meal.name || "Meal"}</div>
          <div className="text-xs text-muted-foreground">{format(new Date(meal.consumed_at), "EEE, d MMM • h:mm a")}</div>
        </div>
        <button onClick={toggleFav} className="p-2 rounded-lg hover:bg-muted">
          <Heart className={`h-4 w-4 ${meal.is_favorite ? "fill-scoring-poor text-scoring-poor" : "text-muted-foreground"}`} />
        </button>
      </div>

      {meal.photo_url ? (
        <img src={meal.photo_url} alt={meal.name || ""} className="w-full h-56 object-cover" />
      ) : (
        <div className="w-full h-40 bg-muted flex items-center justify-center text-muted-foreground">
          <Utensils className="h-10 w-10" />
        </div>
      )}

      <div className="px-5 mt-4 space-y-4">
        {meal.cuisine && (
          <div className="inline-block text-xs px-2 py-1 rounded-full bg-muted text-muted-foreground">{meal.cuisine}</div>
        )}
        {meal.optimal_verdict && (
          <div className="rounded-xl border border-border bg-card p-3 text-sm">
            <div>
              Verdict: <span className="font-semibold capitalize">{meal.optimal_verdict}</span>
            </div>
            <p className="text-muted-foreground mt-1">
              Based on this meal's balance of protein, carbs, fat, fiber, sugar and salt.
            </p>
          </div>
        )}

        <div>
          <h2 className="text-sm font-bold text-foreground mb-2">Nutrition totals</h2>
          <div className="grid grid-cols-3 gap-2">
            {macros.filter((m) => m.v > 0 || ["Protein", "Carbs", "Fat"].includes(m.k)).map((m) => (
              <div key={m.k} className={`rounded-xl p-3 ${m.c}`}>
                <div className="text-[10px] uppercase tracking-wider opacity-80">{m.k}</div>
                <div className="text-lg font-bold mt-0.5">{m.v}<span className="text-xs font-normal ml-0.5">{m.u}</span></div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold text-foreground mb-2">Items</h2>
          {items.length === 0 && (meal.total_kcal || 0) <= 0 ? (
            <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              No itemised breakdown available for this meal.
            </div>
          ) : (
            <div className="space-y-2">
              {(items.length > 0 ? items : [{
                id: "synthetic",
                name: meal.name || "Meal",
                quantity: 1,
                unit: "serving",
                kcal: meal.total_kcal || 0,
              }]).map((i: any) => (
                <div key={i.id} className="rounded-xl border border-border bg-card p-3 flex items-center justify-between">
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-foreground truncate">{i.name}</div>
                    <div className="text-[11px] text-muted-foreground">{i.quantity} {i.unit}</div>
                  </div>
                  <div className="text-sm font-semibold text-foreground shrink-0">{Math.round(i.kcal)} kcal</div>
                </div>
              ))}
              {items.length === 0 && (
                <div className="text-[11px] text-muted-foreground italic px-1">
                  Itemised breakdown wasn't captured for this older meal. New scans will show each component.
                </div>
              )}
            </div>
          )}
        </div>

        <Button variant="outline" className="w-full text-scoring-poor border-scoring-poor/40" onClick={remove}>
          <Trash2 className="h-4 w-4 mr-2" /> Delete meal
        </Button>
      </div>
    </div>
  );
};

export default MealDetail;
