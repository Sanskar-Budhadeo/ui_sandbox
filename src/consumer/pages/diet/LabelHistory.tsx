import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ScanLine, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileLabelHistoryRedesign } from "@/consumer/components/diet/MobileLabelHistoryRedesign";

const scoreColor = (s: number | null) => {
  if (s == null) return "bg-muted text-muted-foreground";
  if (s >= 85) return "bg-scoring-excellent/15 text-scoring-excellent";
  if (s >= 70) return "bg-scoring-good/15 text-scoring-good";
  if (s >= 50) return "bg-scoring-average/15 text-scoring-average";
  if (s >= 30) return "bg-scoring-poor/15 text-scoring-poor";
  return "bg-scoring-critical/15 text-scoring-critical";
};

const LabelHistory = () => {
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
        .from("diet_label_scans")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setRows(data || []);
      setLoading(false);
    })();
  }, [user?.id]);

  if (isMobile) {
    return <MobileLabelHistoryRedesign rows={rows} loading={loading} />;
  }

  return (
    <div className="w-full bg-background pb-24">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="p-1.5 rounded-lg hover:bg-muted">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="text-base font-semibold text-foreground">Label scan history</div>
          <div className="text-xs text-muted-foreground">All your packet decodes</div>
        </div>
        <Button size="sm" onClick={() => navigate("/diet/scan?mode=label")}>
          <Plus className="h-4 w-4 mr-1" /> New
        </Button>
      </div>

      <div className="p-4 space-y-3">
        {loading && <div className="text-sm text-muted-foreground">Loading…</div>}
        {!loading && rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
            <ScanLine className="h-8 w-8 mx-auto mb-2 opacity-50" />
            No label scans yet. Snap a nutrition label to decode it.
          </div>
        )}
        {rows.map((r) => (
          <button
            key={r.id}
            onClick={() => navigate(`/diet/label/${r.id}`)}
            className="w-full text-left rounded-2xl border border-border bg-card overflow-hidden hover:border-foreground/20 transition"
          >
            <div className="flex">
              {r.photo_url ? (
                <img src={r.photo_url} alt={r.product} className="w-24 h-24 object-cover" />
              ) : (
                <div className="w-24 h-24 bg-muted flex items-center justify-center"><ScanLine className="h-6 w-6 text-muted-foreground" /></div>
              )}
              <div className="flex-1 p-3 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {r.brand && <div className="text-[11px] text-muted-foreground truncate">{r.brand}</div>}
                    <div className="font-semibold text-sm text-foreground truncate">{r.product}</div>
                  </div>
                  {r.health_score != null && (
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${scoreColor(r.health_score)}`}>{r.health_score}/100</span>
                  )}
                </div>
                <div className="text-[11px] text-muted-foreground mt-1">{format(new Date(r.created_at), "d MMM yyyy • h:mm a")}</div>
                {r.serving_size && <div className="text-[11px] text-muted-foreground mt-0.5 truncate">Serving: {r.serving_size}</div>}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export default LabelHistory;