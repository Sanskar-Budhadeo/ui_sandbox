import { useClinic } from "@/hooks/useClinic";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { BookOpen, RefreshCw, Loader2, Sparkles, Clock, AlertTriangle, Download } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { generatePdfBlob, generateFilename } from "@/utils/pdfGenerator";
import { savePdfBlob, describePdfSave } from "@/lib/reports/savePdfFile";
import { waitForContainerImages } from "@/utils/renderPrintElement";

interface Props {
  patientId: string;
}

const HandbookTab: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const qc = useQueryClient();
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  const { data: patientName } = useQuery({
    queryKey: ["patient-name", patientId],
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name").eq("id", patientId).maybeSingle();
      return data?.full_name || "Patient";
    },
    enabled: !!patientId,
  });


  const { data: handbooks, isLoading, error, refetch } = useQuery({
    queryKey: ["patient-handbooks", clinicId, patientId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from("patient_handbooks")
        .select("*")
        .eq("patient_id", patientId).eq("clinic_id", clinicId)
        .order("version", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!patientId,
  });

  const versions = handbooks || [];
  const current = versions.find((h: any) => String(h.id) === selectedVersion) || versions[0];

  const regenerate = async () => {
    if (!clinicId) return;
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-patient-handbook", {
        body: { patient_id: patientId, clinic_id: clinicId },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const created = (data as any)?.handbook;
      if (!created?.id) throw new Error("No handbook was returned by the generator");

      // Seed the cache with the returned row so it renders immediately even if
      // the read-back is delayed or restricted.
      qc.setQueryData(["patient-handbooks", clinicId, patientId], (prev: any) => {
        const rest = Array.isArray(prev) ? prev.filter((h: any) => h.id !== created.id) : [];
        return [created, ...rest].sort((a: any, b: any) => (b.version || 0) - (a.version || 0));
      });
      setSelectedVersion(String(created.id));

      if (!created.content_md?.trim()) {
        toast.warning(`Handbook v${created.version} was created but the AI returned no content. Try again.`);
      } else {
        toast.success(`Handbook v${created.version} generated`);
      }
      await qc.invalidateQueries({ queryKey: ["patient-handbooks", clinicId, patientId] });
    } catch (e: any) {
      toast.error("Failed to generate handbook: " + e.message);
    } finally {
      setGenerating(false);
    }
  };
  const exportPdf = async () => {
    if (!current?.content_md?.trim()) {
      toast.error("There is no handbook content to export yet");
      return;
    }
    const host = printRef.current;
    if (!host) return;

    setExporting(true);
    try {
      await waitForContainerImages(host, 4000);
      const filename = generateFilename(patientName || "Patient", `Handbook_v${current.version}`);
      const blob = await generatePdfBlob(host, filename);
      if (!blob) throw new Error("Could not render the handbook to PDF");
      const result = await savePdfBlob(blob, filename);
      toast[result.ok ? "success" : "error"](describePdfSave(result, `Handbook v${current.version}`));
    } catch (e: any) {
      toast.error("Export failed: " + (e?.message || "unknown error"));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <Card>
        <CardHeader className="pb-3 flex flex-row items-center justify-between flex-wrap gap-3">
          <CardTitle className="text-base flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Patient Handbook
            {current && (
              <Badge variant="outline" className="ml-2">
                v{current.version}
              </Badge>
            )}
          </CardTitle>
          <div className="flex items-center gap-2 flex-wrap">
            {versions.length > 1 && (
              <Select value={selectedVersion || String(versions[0].id)} onValueChange={(v) => setSelectedVersion(v)}>
                <SelectTrigger className="w-[160px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {versions.map((v: any) => (
                    <SelectItem key={v.id} value={String(v.id)}>
                      v{v.version} · {format(new Date(v.generated_at), "dd MMM, HH:mm")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {current && (
              <Button size="sm" variant="outline" onClick={exportPdf} disabled={exporting}>
                {exporting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Download className="h-4 w-4 mr-1" />}
                Export PDF
              </Button>
            )}
            <Button size="sm" onClick={regenerate} disabled={generating}>
              {generating ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <RefreshCw className="h-4 w-4 mr-1" />}
              {versions.length === 0 ? "Generate Handbook" : "Regenerate"}
            </Button>
          </div>

        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : error ? (
            <div className="text-center py-10 space-y-2">
              <AlertTriangle className="h-9 w-9 mx-auto text-destructive/70" />
              <p className="text-sm font-medium text-foreground">Could not load handbooks</p>
              <p className="text-xs text-muted-foreground max-w-md mx-auto break-words">
                {(error as any)?.message || "Unknown error"}
              </p>
              <Button size="sm" variant="outline" onClick={() => refetch()}>Retry</Button>
            </div>
          ) : !current ? (

            <div className="text-center py-12 text-muted-foreground">
              <Sparkles className="h-10 w-10 mx-auto mb-3 opacity-40" />
              <p className="text-sm mb-1">No handbook yet.</p>
              <p className="text-xs">
                A handbook auto-generates after every completed visit, or click "Generate Handbook" above.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                Generated {format(new Date(current.generated_at), "dd MMM yyyy, HH:mm")} · Medikno LLM
              </div>
              <article className="prose prose-sm dark:prose-invert max-w-none">
                <ReactMarkdown>{current.content_md || ""}</ReactMarkdown>
              </article>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Off-screen A4 surface used only for PDF export (plain colors so
          html2canvas never sees unsupported oklch/hsl-var values). */}
      <div
        aria-hidden
        style={{
          position: 'fixed',
          left: '-10000px',
          top: 0,
          width: '794px',
          background: '#ffffff',
          color: '#171717',
          padding: '32px',
          fontFamily: 'Inter, Arial, sans-serif',
        }}
      >
        <div ref={printRef} style={{ width: '730px', background: '#ffffff', color: '#171717' }}>
          <div style={{ borderBottom: '2px solid #10b981', paddingBottom: 12, marginBottom: 20 }}>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Patient Handbook</h1>
            <p style={{ fontSize: 13, color: '#525252', margin: '6px 0 0' }}>
              {patientName || 'Patient'}
              {current ? ` · v${current.version} · ${format(new Date(current.generated_at), 'dd MMM yyyy, HH:mm')}` : ''}
            </p>
          </div>
          <div className="handbook-print-body" style={{ fontSize: 13, lineHeight: 1.65 }}>
            <ReactMarkdown>{current?.content_md || ''}</ReactMarkdown>
          </div>
          <p style={{ marginTop: 24, fontSize: 11, color: '#737373' }}>
            Generated by Medikno · For patient education only. Follow your clinician's advice.
          </p>
        </div>
      </div>
    </div>

  );
};

export default HandbookTab;
