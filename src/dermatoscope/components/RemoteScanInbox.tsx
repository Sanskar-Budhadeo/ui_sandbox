import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BellRing, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { startScanSession } from "@/lib/startScanSession";
import { useToast } from "@/hooks/use-toast";

interface Req {
  id: string; patient_id: string; patient_name: string | null; scan_type: string; source: string;
  status: string; appointment_id: string | null; branch_id: string | null; created_at: string;
}

/** Scans requested from the clinic desk (procedure/consultation) waiting for this dermatoscope. */
export function RemoteScanInbox({ clinicId, userId }: { clinicId: string | null; userId?: string }) {
  const [items, setItems] = useState<Req[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const highlight = params.get("request");
  const { toast } = useToast();

  useEffect(() => {
    if (!clinicId) return;
    const load = async () => {
      const since = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
      const { data } = await (supabase as any).from("remote_scan_requests")
        .select("id, patient_id, patient_name, scan_type, source, status, appointment_id, branch_id, created_at")
        .eq("clinic_id", clinicId).in("status", ["pending", "in_progress"]).gte("created_at", since)
        .order("created_at", { ascending: false });
      setItems(data || []);
    };
    load();
    const ch = supabase.channel(`scan-inbox-${clinicId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "remote_scan_requests", filter: `clinic_id=eq.${clinicId}` }, (p: any) => {
        if (p.eventType === "INSERT") toast({ title: "New scan request", description: `${p.new.patient_name || "A patient"} – ${p.new.scan_type}` });
        load();
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [clinicId]);

  const start = async (r: Req) => {
    setBusy(r.id);
    try {
      const scanType = ["facial", "hair", "skin"].includes(r.scan_type) ? r.scan_type : "facial";
      const { sessionId, appointmentId } = await startScanSession({
        patientId: r.patient_id, scanType, appointmentId: r.appointment_id, branchId: r.branch_id, clinicId,
      });
      await (supabase as any).from("remote_scan_requests")
        .update({ status: "in_progress", picked_by: userId ?? null, scan_session_id: sessionId, updated_at: new Date().toISOString() })
        .eq("id", r.id);
      const apt = appointmentId ? `&appointmentId=${appointmentId}` : "";
      navigate(`/dermatoscope/scan?patientId=${r.patient_id}&sessionId=${sessionId}&type=${scanType}${apt}&requestId=${r.id}`);
    } catch (e: any) {
      toast({ title: "Could not start scan", description: e?.message, variant: "destructive" });
    } finally { setBusy(null); }
  };

  if (!items.length) return null;
  return (
    <Card className="rounded-2xl border-primary/40 mb-4">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-center gap-2 font-medium"><BellRing className="h-4 w-4 text-primary" />Scan requests ({items.length})</div>
        {items.map((r) => (
          <div key={r.id} className={`flex items-center gap-3 rounded-xl border p-3 ${highlight === r.id ? "border-primary bg-accent" : "border-border"}`}>
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{r.patient_name || "Patient"}</p>
              <p className="text-xs text-muted-foreground">
                <span className="capitalize">{r.scan_type}</span> · <span className="capitalize">{r.source}</span> · {formatDistanceToNow(new Date(r.created_at), { addSuffix: true })}
              </p>
            </div>
            {r.status === "in_progress" && <Badge variant="secondary">In progress</Badge>}
            <Button size="sm" onClick={() => start(r)} disabled={busy === r.id}>
              {busy === r.id && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}{r.status === "in_progress" ? "Resume" : "Start scan"}
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
