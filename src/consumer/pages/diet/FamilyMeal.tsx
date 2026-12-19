import { useState } from "react";
import { Plus, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useDietProfile } from "@/consumer/hooks/useDietProfile";
import { useDietToday } from "@/consumer/hooks/useDietToday";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileFamilyMealRedesign } from "@/consumer/components/diet/MobileFamilyMealRedesign";


const FamilyMeal = () => {
  const { user } = useAuth();
  const { profile } = useDietProfile();

  const { data: today } = useDietToday();
  const { toast } = useToast();
  const { isMobile } = useMobileDetection();
  const [items, setItems] = useState<string[]>(["Dal", "Rice", "Roti"]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const add = () => {
    const v = input.trim();
    if (!v) return;
    setItems([...items, v]);
    setInput("");
  };
  const remove = (i: number) => setItems(items.filter((_, j) => j !== i));

  const optimize = async () => {
    if (!user?.id || items.length === 0) return;
    setLoading(true);
    try {
      const remaining = profile.daily_kcal_goal - (today?.totals.kcal || 0);
      const { data, error } = await supabase.functions.invoke("diet-family-optimizer", {
        body: { menu: items, profile, today_kcal_remaining: remaining },
      });
      if (error) throw error;
      if (!data || data.error) throw new Error(data?.error || "Failed");
      setResult(data);
      await supabase.from("diet_family_plans").insert({ user_id: user.id, menu: items, guidance: data });
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (isMobile) {
    return (
      <MobileFamilyMealRedesign
        items={items}
        input={input}
        loading={loading}
        result={result}
        onInputChange={setInput}
        onAdd={add}
        onRemove={remove}
        onOptimize={optimize}
      />
    );
  }

  const tone = (a: string) => a === "skip" ? "border-scoring-poor/40 bg-scoring-poor/5" : a === "halve" ? "border-scoring-average/40 bg-scoring-average/5" : a === "extra" ? "border-category-skin/40 bg-category-skin-light" : "border-scoring-excellent/40 bg-scoring-excellent/5";

  return (
    <div className="w-full bg-background pb-24">
      <div className="px-4 pt-3">
        <p className="text-xs text-muted-foreground">Same plate, different portions — for you.</p>
      </div>

      <div className="mx-4 mt-4">
        <h2 className="text-sm font-bold text-foreground mb-2">Tonight's menu</h2>
        <div className="flex flex-wrap gap-2 mb-3">
          {items.map((it, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-full bg-card border border-border px-3 py-1 text-sm">
              {it}
              <button onClick={() => remove(i)} aria-label={`Remove ${it}`}><X className="h-3 w-3 text-muted-foreground" /></button>
            </span>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="Add item (e.g., Paneer)"
            className="min-w-0 flex-1 rounded-full bg-muted/50 border border-border px-4 py-2 text-sm focus:outline-none"
          />
          <Button aria-label="Add" size="icon" onClick={add} variant="outline" className="rounded-full shrink-0"><Plus className="h-4 w-4" /></Button>
        </div>
        <Button onClick={optimize} disabled={loading || items.length === 0} className="w-full mt-3" size="lg">
          {loading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Optimizing…</> : "Get my portions"}
        </Button>
      </div>

      {result && (
        <div className="mx-4 mt-4 space-y-3">
          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="text-xs uppercase text-muted-foreground">For you</div>
            <p className="mt-1 text-sm text-foreground">{result.verdict_summary}</p>
          </div>
          {result.items?.map((it: any, i: number) => (
            <div key={i} className={cn("rounded-2xl border p-3", tone(it.action))}>
              <div className="flex items-center justify-between gap-2">
                <div className="font-semibold text-foreground truncate">{it.name}</div>
                <span className="text-[10px] uppercase font-bold text-foreground shrink-0">{it.action}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">{it.portion}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{it.why}</div>
            </div>
          ))}
          {result.tip && (
            <div className="rounded-2xl border border-category-skin/30 bg-category-skin-light/40 p-3 text-sm text-foreground">
              💡 {result.tip}
            </div>
          )}
        </div>
      )}
    </div>
  );
};


export default FamilyMeal;