import { useState, useRef, useEffect } from "react";
import { Upload, Loader2, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { MobileBloodTestRedesign } from "@/consumer/components/diet/MobileBloodTestRedesign";


const BloodTest = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const { isMobile } = useMobileDetection();

  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);

  useEffect(() => {
    if (!user?.id) return;
    supabase.from("diet_blood_reports").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5)
      .then(({ data }) => setHistory(data || []));
  }, [user?.id]);

  const analyze = async (file: File) => {
    if (!user?.id) return;
    setAnalyzing(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve((reader.result as string).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const { data, error } = await supabase.functions.invoke("diet-blood-report", { body: { image_base64: base64 } });
      if (error) throw error;
      if (!data || data.error) throw new Error(data?.error || "Failed");

      const path = `${user.id}/blood/${Date.now()}.${file.name.split(".").pop()}`;
      const up = await supabase.storage.from("diet-photos").upload(path, file, { contentType: file.type });
      let fileUrl: string | null = null;
      if (!up.error) {
        const { data: signed } = await supabase.storage.from("diet-photos").createSignedUrl(path, 60 * 60 * 24 * 365);
        fileUrl = signed?.signedUrl || null;
      }
      await supabase.from("diet_blood_reports").insert({
        user_id: user.id, file_url: fileUrl, summary: data.summary, markers: data.markers || [], swaps: data.swaps || [],
      });
      setResult(data);
      toast({ title: "Analyzed" });
    } catch (e: any) {
      toast({ title: "Failed", description: e.message, variant: "destructive" });
    } finally {
      setAnalyzing(false);
    }
  };

  if (isMobile) {
    return (
      <MobileBloodTestRedesign
        analyzing={analyzing}
        result={result}
        history={history}
        onUploadFile={analyze}
        onSelectHistory={(item) =>
          setResult({
            summary: item.summary,
            markers: item.markers,
            swaps: item.swaps,
          })
        }
        onResetResult={() => setResult(null)}
      />
    );
  }

  return (
    <div className="w-full bg-background pb-24">
      <div className="px-4 pt-3">
        <p className="text-xs text-muted-foreground">Upload your blood report — get specific Indian food swaps.</p>
      </div>

      {!result && (
        <div className="mx-4 mt-4 rounded-3xl border border-dashed border-border bg-card p-6 text-center">
          <FlaskConical className="h-10 w-10 text-category-hair mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Upload your blood test (PDF or image) — get specific Indian food swaps, not generic advice.</p>
          <Button className="mt-5 w-full sm:w-auto" onClick={() => fileRef.current?.click()} disabled={analyzing}>
            {analyzing ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Analyzing…</> : <><Upload className="h-4 w-4 mr-2" /> Upload Report</>}
          </Button>
          <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden"
            onChange={(e) => e.target.files?.[0] && analyze(e.target.files[0])} />
        </div>
      )}


      {result && (
        <div className="mx-4 mt-4 space-y-4">

          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="text-xs uppercase text-muted-foreground">Summary</div>
            <p className="mt-1 text-sm text-foreground">{result.summary}</p>
          </div>

          <div>
            <h2 className="text-sm font-bold text-foreground mb-2">Markers</h2>
            <div className="space-y-2">
              {result.markers?.map((m: any, i: number) => (
                <div key={i} className="rounded-xl border border-border bg-card p-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-foreground">{m.name}</div>
                    <div className="text-xs text-muted-foreground">{m.reference}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-foreground">{m.value}</div>
                    <span className={
                      "text-[10px] uppercase font-bold " +
                      (m.status === "high" || m.status === "low" ? "text-scoring-poor" : m.status === "borderline" ? "text-scoring-average" : "text-scoring-excellent")
                    }>{m.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-scoring-good mb-2">YOUR FOOD SWAPS 🌿</h2>
            <div className="space-y-2">
              {result.swaps?.map((s: any, i: number) => (
                <div key={i} className="rounded-xl border border-scoring-good/30 bg-scoring-good/5 p-3">
                  <div className="text-sm font-semibold text-foreground">{s.swap}</div>
                  <div className="text-xs text-muted-foreground mt-1">{s.why}</div>
                  {s.frequency && <div className="text-[11px] text-scoring-good font-medium mt-1">{s.frequency}</div>}
                </div>
              ))}
            </div>
          </div>

          <Button variant="outline" className="w-full" onClick={() => setResult(null)}>Upload another</Button>
        </div>
      )}

      {!result && history.length > 0 && (
        <div className="mx-4 mt-6">
          <h2 className="text-sm font-bold text-foreground mb-2">Past Reports</h2>
          <div className="space-y-2">
            {history.map((h) => (
              <button key={h.id} onClick={() => setResult({ summary: h.summary, markers: h.markers, swaps: h.swaps })}
                className="w-full text-left rounded-xl border border-border bg-card p-3">
                <div className="text-sm text-foreground line-clamp-2">{h.summary || "Blood report"}</div>
                <div className="text-xs text-muted-foreground mt-1">{new Date(h.created_at).toLocaleDateString()}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};


export default BloodTest;