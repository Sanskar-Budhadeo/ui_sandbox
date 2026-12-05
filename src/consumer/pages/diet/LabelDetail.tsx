import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { StateMessage } from "@/consumer/components/shared/StateMessage";
import { ArrowLeft, Trash2, AlertTriangle, CheckCircle2, Lightbulb, Plus, Minus, Utensils } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

const scoreColor = (s: number | null) => {
  if (s == null) return "bg-muted text-muted-foreground";
  if (s >= 85) return "bg-scoring-excellent text-white";
  if (s >= 70) return "bg-scoring-good text-white";
  if (s >= 50) return "bg-scoring-average text-white";
  if (s >= 30) return "bg-scoring-poor text-white";
  return "bg-scoring-critical text-white";
};

const NutrientList = ({ title, items, icon: Icon, tone }: any) => {
  if (!items?.length) return null;
  return (
    <div className={`rounded-2xl border p-3 ${tone}`}>
      <div className="flex items-center gap-2 mb-2">
        <Icon className="h-4 w-4" />
        <h3 className="text-sm font-bold">{title}</h3>
      </div>
      <div className="space-y-1">
        {items.map((n: any, i: number) => (
          <div key={i} className="flex items-center justify-between text-sm">
            <span>{n.emoji ? `${n.emoji} ` : ""}{n.name}</span>
            <span className="font-semibold">{n.value}{n.dv_percent != null ? ` · ${n.dv_percent}% DV` : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const LabelDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [row, setRow] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [servings, setServings] = useState(1);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!id || !user?.id) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase.from("diet_label_scans").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
      setRow(data);
      setLoading(false);
    })();
  }, [id, user?.id]);

  const remove = async () => {
    if (!row) return;
    if (!window.confirm("Delete this label scan?")) return;
    await supabase.from("diet_label_scans").delete().eq("id", row.id);
    toast({ title: "Removed" });
    navigate("/diet/labels");
  };

  const addToIntake = async () => {
    if (!row || !user?.id) return;
    setAdding(true);
    try {
      const ps = (row.per_serving || {}) as Record<string, number>;
      const n = (k: string) => Number(ps[k] || 0) * servings;
      const name = [row.brand, row.product].filter(Boolean).join(" ");
      await supabase.from("diet_meals").insert({
        user_id: user.id,
        source: "label_scan",
        name: name || row.product,
        photo_url: row.photo_url,
        servings,
        total_kcal: n("kcal"),
        total_protein_g: n("protein_g"),
        total_carbs_g: n("carbs_g"),
        total_fat_g: n("fat_g"),
        total_fiber_g: n("fiber_g"),
        total_sugar_g: n("sugar_g"),
        total_sodium_mg: n("sodium_mg"),
      });
      qc.invalidateQueries({ queryKey: ["diet-today"] });
      toast({ title: `Added ${servings} serving${servings === 1 ? "" : "s"} to today's intake` });
      navigate("/diet");
    } catch (e: any) {
      toast({ title: "Add failed", description: e.message, variant: "destructive" });
    } finally {
      setAdding(false);
    }
  };

  if (loading) return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  if (!row) return <StateMessage title="Scan not found" description="This scan may have been deleted." action={<button className="text-sm text-primary font-medium" onClick={() => navigate(-1)}>Go back</button>} />;

  const ps = (row.per_serving || {}) as Record<string, any>;
  const psEntries = Object.entries(ps);

  return (
    <div className="w-full bg-background pb-24">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1.5 rounded-lg hover:bg-muted">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1 min-w-0">
          {row.brand && <div className="text-[11px] text-muted-foreground truncate">{row.brand}</div>}
          <div className="text-base font-semibold text-foreground line-clamp-2 break-words">{row.product}</div>
        </div>
      </div>

      {row.photo_url && <img src={row.photo_url} alt={row.product} className="w-full max-h-72 object-cover" />}

      <div className="px-5 mt-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs text-muted-foreground">{format(new Date(row.created_at), "EEE, d MMM yyyy")}</div>
          {row.health_score != null && (
            <span className={`text-xs font-bold px-3 py-1 rounded-full ${scoreColor(row.health_score)}`}>Health {row.health_score}/100</span>
          )}
        </div>
        {row.serving_size && (
          <div className="text-sm text-foreground">Serving size: <span className="font-semibold">{row.serving_size}</span></div>
        )}

        {psEntries.length > 0 && (
          <div className="rounded-2xl border border-border bg-card p-3">
            <h3 className="text-sm font-bold mb-2">Per serving</h3>
            <div className="grid grid-cols-2 gap-y-1 gap-x-3 text-sm">
              {psEntries.map(([k, v]) => (
                <div key={k} className="flex items-center justify-between border-b border-border/50 py-1">
                  <span className="capitalize text-muted-foreground">{k.replace(/_/g, " ")}</span>
                  <span className="font-semibold text-foreground">{String(v)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <NutrientList title="Excessive" items={row.excessive} icon={AlertTriangle} tone="bg-scoring-poor/5 border-scoring-poor/30 text-scoring-poor" />
        <NutrientList title="Limited" items={row.limited} icon={AlertTriangle} tone="bg-scoring-average/5 border-scoring-average/30 text-scoring-average" />
        <NutrientList title="Optimal" items={row.optimal} icon={CheckCircle2} tone="bg-scoring-excellent/5 border-scoring-excellent/30 text-scoring-excellent" />

        {Array.isArray(row.remedies) && row.remedies.length > 0 && (
          <div className="rounded-2xl border border-category-skin/30 bg-category-skin-light/40 p-3">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="h-4 w-4 text-category-skin" />
              <h3 className="text-sm font-bold text-foreground">Smart swaps</h3>
            </div>
            <div className="space-y-3">
              {row.remedies.map((r: any, i: number) => (
                <div key={i}>
                  <div className="text-sm font-semibold text-foreground">{r.title}</div>
                  <div className="text-xs text-muted-foreground mb-1">{r.reason}</div>
                  <ul className="text-xs space-y-0.5">
                    {(r.recommendations || []).map((rec: any, j: number) => (
                      <li key={j}>• <span className="font-medium">{rec.food}</span> ({rec.portion}) — {rec.why}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-border bg-card p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-foreground">Log to today's intake</div>
              <div className="text-[11px] text-muted-foreground">Pick how many servings you ate</div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => setServings((s) => Math.max(0.5, +(s - 0.5).toFixed(1)))}
                className="h-8 w-8 rounded-full bg-muted flex items-center justify-center"
                aria-label="Less"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center font-bold text-foreground">{servings}</span>
              <button
                onClick={() => setServings((s) => +(s + 0.5).toFixed(1))}
                className="h-8 w-8 rounded-full bg-muted flex items-center justify-center"
                aria-label="More"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
          <Button onClick={addToIntake} disabled={adding} className="w-full mt-3">
            <Utensils className="h-4 w-4 mr-2" />
            {adding ? "Adding…" : `Add ${servings} serving${servings === 1 ? "" : "s"} to intake`}
          </Button>
        </div>

        <Button variant="outline" className="w-full text-scoring-poor border-scoring-poor/40" onClick={remove}>
          <Trash2 className="h-4 w-4 mr-2" /> Delete scan
        </Button>
      </div>
    </div>
  );
};

export default LabelDetail;
