import { useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Building2, Calendar, Stethoscope, Video, Repeat, ChevronDown, ChevronUp, CheckCircle2, AlertTriangle } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { AISummaryPreviewCard } from "@/consumer/components/AISummaryPreviewCard";

const visitTypeMeta = (type?: string | null) => {
  const t = (type || "").toLowerCase();
  if (t.includes("tele") || t.includes("video")) return { label: "Tele Consult", Icon: Video };
  if (t.includes("follow")) return { label: "Follow-up", Icon: Repeat };
  return { label: "In-clinic", Icon: Stethoscope };
};

export default function CheckInScreen() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [symptoms, setSymptoms] = useState("");
  const [symptomsTouched, setSymptomsTouched] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const { data: visit, isLoading } = useQuery({
    queryKey: ["check-in-visit", appointmentId],
    queryFn: async () => {
      if (!appointmentId) return null;
      const { data, error } = await supabase
        .from("appointments")
        .select(`
          id, appointment_date, status, visit_type, appointment_type, notes,
          checked_in_at, patient_id, doctor_id, clinic_id,
          doctor:profiles!appointments_doctor_id_fkey(full_name),
          clinic:clinics(clinic_name)
        `)
        .eq("id", appointmentId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!appointmentId,
  });

  const { data: profile } = useQuery({
    queryKey: ["check-in-profile", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from("profiles")
        .select("full_name, phone, allergies, medical_conditions")
        .eq("id", user.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.id,
  });

  const initialSymptoms = useMemo(() => visit?.notes || "", [visit?.notes]);
  const effectiveSymptoms = symptomsTouched ? symptoms : initialSymptoms;
  const { label: visitTypeLabel, Icon: VisitIcon } = visitTypeMeta(visit?.visit_type || visit?.appointment_type);

  const isOwn = !!visit && !!user && visit.patient_id === user.id;
  const alreadyCheckedIn = !!visit?.checked_in_at;

  const handleConfirm = async () => {
    if (!visit || !isOwn) return;
    setSubmitting(true);
    try {
      const mergedNotes = effectiveSymptoms?.trim() || null;
      const { error } = await supabase
        .from("appointments")
        .update({
          checked_in_at: new Date().toISOString(),
          status: "checked_in",
          ...(mergedNotes !== (visit.notes || null) ? { notes: mergedNotes } : {}),
        })
        .eq("id", visit.id)
        .eq("patient_id", user!.id);
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["patient-appointments"] });
      await queryClient.invalidateQueries({ queryKey: ["check-in-visit", visit.id] });
      toast.success("You're checked in. The clinic has been notified.");
      navigate("/doctor-visits");
    } catch (e: any) {
      toast.error(e?.message || "Could not complete check-in");
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4 max-w-2xl mx-auto">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-24 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-48 w-full rounded-2xl" />
      </div>
    );
  }

  if (!visit) {
    return (
      <div className="py-4 text-center">
        <p className="text-sm text-muted-foreground">Appointment not found.</p>
        <Button variant="outline" className="mt-4" onClick={() => navigate(-1)}>Back</Button>
      </div>
    );
  }

  if (!isOwn) {
    return (
      <div className="py-4 text-center">
        <p className="text-sm text-muted-foreground">You don't have access to this appointment.</p>
      </div>
    );
  }

  return (
    <div className="pb-32">
      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* Top bar */}
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="h-9 px-2">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back
          </Button>
          <h1 className="sr-only">Check In</h1>
        </div>

        {/* Visit header */}
        <div className="bg-muted/40 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-sm text-foreground line-clamp-1">
                {visit.clinic?.clinic_name || "Clinic Visit"}
              </p>
              <p className="text-sm text-muted-foreground">
                Dr. {visit.doctor?.full_name || "Unknown"}
              </p>
              <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {format(new Date(visit.appointment_date), "EEE, MMM d • h:mm a")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <VisitIcon className="h-3 w-3" />
                  {visitTypeLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {alreadyCheckedIn && (
          <div className="flex items-start gap-2 text-xs bg-scoring-excellent/10 text-scoring-excellent rounded-xl p-3">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            <span>You already checked in for this appointment.</span>
          </div>
        )}

        {/* Confirm details */}
        <div className="card-minimal rounded-2xl border border-border/50 bg-card">
          <button
            type="button"
            className="w-full flex items-center justify-between p-4"
            onClick={() => setDetailsOpen((v) => !v)}
          >
            <span className="text-sm font-semibold text-foreground">Confirm your details</span>
            {detailsOpen ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          </button>
          {detailsOpen && (
            <div className="px-4 pb-4 space-y-2 text-sm">
              <Row label="Name" value={profile?.full_name} />
              <Row label="Phone" value={profile?.phone} />
              <Row label="Allergies" value={formatList(profile?.allergies) || "None reported"} />
              <Row label="Medical conditions" value={formatList(profile?.medical_conditions) || "None reported"} />
              <Button
                variant="link"
                size="sm"
                className="px-0 h-7 text-xs"
                onClick={() => navigate("/profile")}
              >
                Edit profile
              </Button>
            </div>
          )}
        </div>

        {/* Symptoms */}
        <div className="card-minimal rounded-2xl border border-border/50 bg-card p-4">
          <label className="text-sm font-semibold text-foreground">Reason for visit / symptoms</label>
          <p className="text-xs text-muted-foreground mb-2">Optional — helps the doctor prepare.</p>
          <Textarea
            value={effectiveSymptoms}
            onChange={(e) => { setSymptoms(e.target.value); setSymptomsTouched(true); }}
            placeholder="e.g. Itchy patches on forearms for 2 weeks, worse at night."
            rows={4}
            className="resize-none"
          />
        </div>

        {/* AI summary */}
        <AISummaryPreviewCard
          patientId={user!.id}
          appointmentId={visit.id}
          chiefComplaint={effectiveSymptoms}
        />

        {!alreadyCheckedIn && (
          <div className="flex items-start gap-2 text-[11px] text-muted-foreground bg-muted/40 rounded-xl p-3">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>Once you confirm check-in, the doctor's queue will be notified. You can still update your symptoms before confirming.</span>
          </div>
        )}
      </div>

      {/* Sticky footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur border-t border-border/60 p-3 z-30">
        <div className="max-w-2xl mx-auto flex gap-2">
          <Button variant="outline" className="flex-1 h-11" onClick={() => navigate(-1)} disabled={submitting}>
            Back
          </Button>
          <Button
            className="flex-1 h-11"
            onClick={handleConfirm}
            disabled={submitting || alreadyCheckedIn}
          >
            {alreadyCheckedIn ? "Already checked in" : submitting ? "Checking in…" : "Confirm Check-In"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm text-foreground text-right max-w-[60%] break-words">{value || "—"}</span>
    </div>
  );
}

function formatList(value: unknown): string {
  if (!value) return "";
  if (Array.isArray(value)) return value.filter(Boolean).join(", ");
  return String(value);
}
