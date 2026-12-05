import React from "react";
import { useQuery } from "@tanstack/react-query";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, RefreshCw, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

interface Props {
  patientId: string;
  appointmentId: string;
  chiefComplaint?: string;
}

export const AISummaryPreviewCard: React.FC<Props> = ({ patientId, appointmentId, chiefComplaint }) => {
  const { data, isLoading, isFetching, refetch, error } = useQuery({
    queryKey: ["consumer-ai-summary", patientId, appointmentId, chiefComplaint],
    queryFn: async () => {
      const { data: currentAppt } = await supabase
        .from("appointments")
        .select("id, appointment_date, status, visit_type, notes, doctor_id, clinic_id")
        .eq("id", appointmentId).eq("patient_id", patientId)
        .maybeSingle();
      if (!currentAppt?.clinic_id) throw new Error("Appointment clinic unavailable");
      // History is assembled server-side (service role) so RLS gaps can never
      // make the summary claim there is no patient history.
      const { data: fnData, error: fnErr } = await supabase.functions.invoke("ai-patient-summary", {
        body: {
          patientId,
          clinicId: currentAppt.clinic_id,
          extraContext: {
            appointmentContext: {
              ...(currentAppt || {}),
              patientStatedReason: chiefComplaint || null,
            },
          },
        },
      });
      if (fnErr) throw fnErr;
      if ((fnData as any)?.error) throw new Error((fnData as any).error);
      return (fnData as any)?.summary as string;
    },
    enabled: !!patientId && !!appointmentId,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const handleRegenerate = async () => {
    try {
      await refetch();
      toast.success("Summary refreshed");
    } catch {
      toast.error("Could not regenerate summary");
    }
  };

  return (
    <div className="card-elevated rounded-2xl p-4 border border-border/50 bg-card">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <Brain className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">AI Doctor Summary</p>
            <p className="text-xs text-muted-foreground">Preview of what your doctor will see</p>
          </div>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 px-2"
          onClick={handleRegenerate}
          disabled={isFetching}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-full" />
        </div>
      ) : error ? (
        <div className="flex items-start gap-2 text-xs text-scoring-poor bg-scoring-poor/10 rounded-xl p-3">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>Could not generate summary. You can still proceed with check-in.</span>
        </div>
      ) : (
        <div className="prose prose-sm max-w-none text-foreground prose-headings:text-foreground prose-headings:font-semibold prose-headings:text-sm prose-p:text-sm prose-li:text-sm prose-strong:text-foreground">
          <ReactMarkdown>{data || "No summary available."}</ReactMarkdown>
        </div>
      )}

      <p className="mt-3 text-[11px] text-muted-foreground italic">
        This is the summary your doctor will see. Add anything missing in the symptoms box above.
      </p>
    </div>
  );
};
