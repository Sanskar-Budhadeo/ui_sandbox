import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Building2, Calendar, Stethoscope, Video, Repeat, CalendarClock, Ban, Info, LogIn } from "lucide-react";
import { format } from "date-fns";
import { AppointmentStatusTracker } from "./AppointmentStatusTracker";
import { CancelAppointmentDialog } from "./CancelAppointmentDialog";
import { RescheduleAppointmentSheet } from "./RescheduleAppointmentSheet";

interface Props {
  visit: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const visitTypeMeta = (type?: string | null) => {
  const t = (type || "").toLowerCase();
  if (t.includes("tele") || t.includes("video")) return { label: "Tele Consult", Icon: Video };
  if (t.includes("follow")) return { label: "Follow-up", Icon: Repeat };
  return { label: "In-clinic", Icon: Stethoscope };
};

const isModifiable = (visit: any) => {
  if (!visit) return false;
  const status = (visit.status || "").toLowerCase();
  if (visit.checked_in_at) return false;
  if (!["scheduled", "booked"].includes(status)) return false;
  if (new Date(visit.appointment_date).getTime() <= Date.now()) return false;
  return true;
};

const canCheckIn = (visit: any) => {
  if (!visit) return false;
  const status = (visit.status || "").toLowerCase();
  if (visit.checked_in_at) return false;
  if (!["scheduled", "booked", "confirmed"].includes(status)) return false;
  const apptMs = new Date(visit.appointment_date).getTime();
  const now = Date.now();
  // Within 2 hours before to 1 hour after appointment time
  return apptMs - now <= 2 * 60 * 60 * 1000 && now - apptMs <= 60 * 60 * 1000;
};

export const VisitStatusSheet = ({ visit, open, onOpenChange }: Props) => {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const navigate = useNavigate();

  if (!visit) return null;
  const { label: visitTypeLabel, Icon: VisitIcon } = visitTypeMeta(
    visit.visit_type || visit.appointment_type,
  );
  const canModify = isModifiable(visit);
  const checkInEligible = canCheckIn(visit);
  const status = (visit.status || "").toLowerCase();
  const terminalCancelled = status === "cancelled" || status === "no_show";

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom" className="rounded-t-3xl max-h-[88vh] overflow-y-auto">
          <SheetHeader className="text-left pb-2">
            <SheetTitle className="text-base">Appointment Status</SheetTitle>
          </SheetHeader>

          {/* Visit summary */}
          <div className="bg-muted/40 rounded-2xl p-4 mb-5">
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

          {/* Tracker */}
          <div className="px-1">
            <AppointmentStatusTracker
              variant="full"
              status={visit.status}
              checked_in_at={visit.checked_in_at}
              service_started_at={visit.service_started_at}
              service_completed_at={visit.service_completed_at}
              appointment_date={visit.appointment_date}
              created_at={visit.created_at}
            />
          </div>

          {visit.notes && (
            <div className="mt-2 mb-4 p-3 rounded-xl bg-muted/40 border border-border/40">
              <p className="text-xs font-medium text-muted-foreground mb-1">Notes</p>
              <p className="text-sm text-foreground whitespace-pre-wrap">{visit.notes}</p>
            </div>
          )}

          {/* Footer actions */}
          <div className="mt-4 pt-4 border-t border-border/50 space-y-2">
            {checkInEligible && (
              <Button
                className="w-full h-11"
                onClick={() => {
                  onOpenChange(false);
                  navigate(`/visits/${visit.id}/check-in`);
                }}
              >
                <LogIn className="h-4 w-4 mr-1.5" />
                Check In Now
              </Button>
            )}
            {canModify ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  className="h-11"
                  onClick={() => setRescheduleOpen(true)}
                >
                  <CalendarClock className="h-4 w-4 mr-1.5" />
                  Reschedule
                </Button>
                <Button
                  variant="ghost"
                  className="h-11 text-scoring-poor hover:text-scoring-poor hover:bg-scoring-poor/10"
                  onClick={() => setCancelOpen(true)}
                >
                  <Ban className="h-4 w-4 mr-1.5" />
                  Cancel
                </Button>
              </div>
            ) : (
              <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/40 rounded-xl p-3">
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>
                  {terminalCancelled
                    ? "This appointment has been cancelled."
                    : visit.checked_in_at
                    ? "You've already checked in — please speak to clinic staff for any changes."
                    : status === "completed"
                    ? "This appointment is complete."
                    : "Past appointments can't be modified — please contact the clinic."}
                </span>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <CancelAppointmentDialog
        visit={visit}
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        onCancelled={() => onOpenChange(false)}
      />

      <RescheduleAppointmentSheet
        visit={visit}
        open={rescheduleOpen}
        onOpenChange={setRescheduleOpen}
        onRescheduled={() => onOpenChange(false)}
      />
    </>
  );
};
