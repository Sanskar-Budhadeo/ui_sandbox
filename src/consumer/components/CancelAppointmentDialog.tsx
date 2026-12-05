import { useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ConsumerSheet } from "@/consumer/components/ConsumerSheet";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { Loader2, AlertTriangle } from "lucide-react";

interface Props {
  visit: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled?: () => void;
}

export const CancelAppointmentDialog = ({ visit, open, onOpenChange, onCancelled }: Props) => {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const queryClient = useQueryClient();

  if (!visit) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const trimmed = reason.trim();
      const cancelNote = `[Cancelled by patient on ${format(new Date(), "MMM d, yyyy h:mm a")}]${
        trimmed ? ` ${trimmed}` : ""
      }`;
      const updatedNotes = visit.notes ? `${visit.notes}\n\n${cancelNote}` : cancelNote;

      const { error } = await supabase
        .from("appointments")
        .update({ status: "cancelled", notes: updatedNotes })
        .eq("id", visit.id);

      if (error) throw error;

      toast.success("Appointment cancelled");
      await queryClient.invalidateQueries({ queryKey: ["patient-appointments"] });
      setReason("");
      onOpenChange(false);
      onCancelled?.();
    } catch (err: any) {
      console.error("Cancel appointment error:", err);
      toast.error(err?.message || "Failed to cancel appointment");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ConsumerSheet
      open={open}
      onOpenChange={(o) => !submitting && onOpenChange(o)}
      dismissible={!submitting}
      title="Cancel this appointment?"
      icon={<AlertTriangle className="h-5 w-5 text-scoring-poor" />}
      footer={
        <>
          <Button
            variant="outline"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            Keep appointment
          </Button>
          <Button
            disabled={submitting}
            onClick={handleConfirm}
            className="bg-scoring-poor text-white hover:bg-scoring-poor/90"
          >
            {submitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Cancelling…
              </>
            ) : (
              "Yes, cancel"
            )}
          </Button>
        </>
      }
    >
      <div className="text-sm text-foreground">
        <span className="font-medium">{visit.clinic?.clinic_name || "Clinic Visit"}</span>
        <br />
        <span className="text-muted-foreground">
          Dr. {visit.doctor?.full_name || "Unknown"} •{" "}
          {format(new Date(visit.appointment_date), "EEE, MMM d • h:mm a")}
        </span>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cancel-reason" className="text-xs">
          Reason (optional)
        </Label>
        <Textarea
          id="cancel-reason"
          placeholder="Let the clinic know why…"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="min-h-[88px] resize-none"
          disabled={submitting}
        />
      </div>
    </ConsumerSheet>
  );
};

export default CancelAppointmentDialog;
