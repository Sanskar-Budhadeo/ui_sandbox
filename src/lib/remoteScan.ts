import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type RemoteScanStatus = "pending" | "in_progress" | "completed" | "cancelled";

export interface RemoteScanRequestInput {
  clinicId: string;
  branchId?: string | null;
  patientId: string;
  patientName?: string | null;
  appointmentId?: string | null;
  procedureSessionId?: string | null;
  source: "procedure" | "consultation";
  scanType: string;
}

/** Create a scan request for the dermatoscope app and push-notify clinic devices. */
export async function requestDermatoscopeScan(input: RemoteScanRequestInput): Promise<{ id: string; notified: number }> {
  const { data, error } = await (supabase as any)
    .from("remote_scan_requests")
    .insert({
      clinic_id: input.clinicId,
      branch_id: input.branchId ?? null,
      patient_id: input.patientId,
      patient_name: input.patientName ?? null,
      appointment_id: input.appointmentId ?? null,
      procedure_session_id: input.procedureSessionId ?? null,
      source: input.source,
      scan_type: input.scanType,
    })
    .select("id")
    .single();
  if (error) throw error;
  let notified = 0;
  try {
    const { data: n } = await supabase.functions.invoke("notify-scan-request", { body: { request_id: data.id } });
    notified = n?.delivered || 0;
  } catch (e) {
    console.error("notify-scan-request failed", e);
  }
  return { id: data.id, notified };
}

export async function cancelDermatoscopeScan(id: string) {
  await (supabase as any).from("remote_scan_requests").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", id);
}

export async function completeDermatoscopeScan(id: string, analysisId?: string | null) {
  await (supabase as any).from("remote_scan_requests")
    .update({ status: "completed", analysis_id: analysisId ?? null, completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id);
}

/** Live status of one request (used by the waiting screen). */
export function useRemoteScanStatus(id: string | null) {
  const [status, setStatus] = useState<RemoteScanStatus | null>(null);
  useEffect(() => {
    if (!id) { setStatus(null); return; }
    let alive = true;
    (supabase as any).from("remote_scan_requests").select("status").eq("id", id).maybeSingle()
      .then(({ data }: any) => alive && data && setStatus(data.status));
    const ch = supabase
      .channel(`remote-scan-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "remote_scan_requests", filter: `id=eq.${id}` },
        (p: any) => setStatus(p.new.status))
      .subscribe();
    // Fallback poll in case realtime is unavailable
    const t = setInterval(() => {
      (supabase as any).from("remote_scan_requests").select("status").eq("id", id).maybeSingle()
        .then(({ data }: any) => alive && data && setStatus(data.status));
    }, 10000);
    return () => { alive = false; clearInterval(t); supabase.removeChannel(ch); };
  }, [id]);
  return status;
}
