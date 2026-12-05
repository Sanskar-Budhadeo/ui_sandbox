import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Camera, Loader2, Smartphone, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { requestDermatoscopeScan, cancelDermatoscopeScan, useRemoteScanStatus, type RemoteScanRequestInput } from "@/lib/remoteScan";

interface Props {
  request: Omit<RemoteScanRequestInput, "clinicId"> & { clinicId?: string | null };
  onScanHere: () => void;
  onRemoteDone: () => void;
  onSkip?: () => void;
}

/** Lets the user scan on this screen or send the scan to the clinic's dermatoscope and wait for it. */
export function ScanLocationChooser({ request, onScanHere, onRemoteDone, onSkip }: Props) {
  const [reqId, setReqId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const status = useRemoteScanStatus(reqId);

  const send = async () => {
    if (!request.clinicId) { toast.error("Clinic not found for this visit"); return; }
    setSending(true);
    try {
      const { id, notified } = await requestDermatoscopeScan({ ...request, clinicId: request.clinicId });
      setReqId(id);
      toast.success(notified ? `Sent to dermatoscope (${notified} device${notified > 1 ? "s" : ""} notified)` : "Sent to dermatoscope. It will appear on the dermatoscope home screen.");
    } catch (e: any) {
      toast.error(e?.message || "Could not send to dermatoscope");
    } finally { setSending(false); }
  };

  if (reqId) {
    if (status === "completed") {
      return (
        <Alert><CheckCircle2 className="h-4 w-4" /><AlertDescription className="flex items-center justify-between gap-3">
          Scan received from the dermatoscope.
          <Button size="sm" onClick={onRemoteDone}>Continue</Button>
        </AlertDescription></Alert>
      );
    }
    return (
      <Card className="rounded-2xl"><CardContent className="p-6 text-center space-y-3">
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
        <p className="font-medium">{status === "in_progress" ? "Scan in progress on the dermatoscope…" : "Waiting for the dermatoscope to start the scan…"}</p>
        <p className="text-sm text-muted-foreground">This screen moves on automatically when the scan is saved.</p>
        <div className="flex gap-2 justify-center flex-wrap">
          <Button variant="outline" onClick={async () => { await cancelDermatoscopeScan(reqId); setReqId(null); onScanHere(); }}>Scan here instead</Button>
          <Button variant="ghost" onClick={async () => { await cancelDermatoscopeScan(reqId); setReqId(null); }}>Cancel request</Button>
        </div>
      </CardContent></Card>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-3">
        <button type="button" onClick={onScanHere} className="text-left rounded-2xl border border-border p-4 hover:border-primary hover:bg-accent transition-colors">
          <Camera className="h-6 w-6 text-primary mb-2" />
          <p className="font-medium">Open scan here</p>
          <p className="text-sm text-muted-foreground">Use this device's camera now.</p>
        </button>
        <button type="button" onClick={send} disabled={sending} className="text-left rounded-2xl border border-border p-4 hover:border-primary hover:bg-accent transition-colors disabled:opacity-60">
          {sending ? <Loader2 className="h-6 w-6 animate-spin text-primary mb-2" /> : <Smartphone className="h-6 w-6 text-primary mb-2" />}
          <p className="font-medium">Send to dermatoscope</p>
          <p className="text-sm text-muted-foreground">Notify the dermatoscope app and wait for the scan.</p>
        </button>
      </div>
      {onSkip && <Button variant="outline" className="w-full" onClick={onSkip}>Skip scan for now</Button>}
    </div>
  );
}
