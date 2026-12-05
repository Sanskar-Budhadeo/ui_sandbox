import { useMemo, useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { addDays, format, isSameDay, startOfDay } from "date-fns";
import { ArrowRight, Clock, Loader2, RefreshCw, Sun, Sunrise, Sunset } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  useDoctorAvailability,
  useDoctorDayOffMap,
} from "@/consumer/hooks/useDoctorAvailability";
import type { SlotInfo } from "@/consumer/utils/availability";

interface Props {
  visit: any | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRescheduled?: () => void;
}

const groupSlots = (slots: SlotInfo[]) => {
  const groups: { label: string; Icon: typeof Sun; items: SlotInfo[] }[] = [
    { label: "Morning", Icon: Sunrise, items: [] },
    { label: "Afternoon", Icon: Sun, items: [] },
    { label: "Evening", Icon: Sunset, items: [] },
  ];
  slots.forEach((s) => {
    const h = s.start.getHours();
    if (h < 12) groups[0].items.push(s);
    else if (h < 17) groups[1].items.push(s);
    else groups[2].items.push(s);
  });
  return groups.filter((g) => g.items.length > 0);
};

export const RescheduleAppointmentSheet = ({
  visit,
  open,
  onOpenChange,
  onRescheduled,
}: Props) => {
  const today = startOfDay(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(today);
  const [selectedSlot, setSelectedSlot] = useState<Date | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [conflictedSlots, setConflictedSlots] = useState<Set<number>>(new Set());
  const queryClient = useQueryClient();

  const dayOptions = useMemo(
    () => Array.from({ length: 14 }, (_, i) => addDays(today, i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open],
  );

  const availability = useDoctorAvailability({
    doctorId: visit?.doctor_id,
    branchId: visit?.branch_id,
    date: open ? selectedDate : null,
    excludeAppointmentId: visit?.id,
    slotMinutes: visit?.duration_minutes || 30,
  });

  const { offDates, reasonByDate } = useDoctorDayOffMap(
    visit?.doctor_id,
    visit?.branch_id,
    14,
  );

  const grouped = useMemo(() => groupSlots(availability.slots), [availability.slots]);
  const dayOff = availability.dayOff;

  const handleConfirm = async () => {
    if (!visit || !selectedSlot) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("book-appointment-slot", {
        body: {
          mode: "reschedule",
          appointmentId: visit.id,
          patientId: visit.patient_id,

          doctorId: visit.doctor_id,
          slotStart: selectedSlot.toISOString(),
          durationMinutes: visit.duration_minutes || 30,
        },
      });
      if (error) {
        const ctx: any = (error as any).context;
        let payload: any = null;
        try {
          payload = await ctx?.json?.();
        } catch {}
        if (payload?.error === "slot_unavailable") {
          setConflictedSlots((prev) => new Set(prev).add(selectedSlot.getTime()));
          setConfirmOpen(false);
          setSelectedSlot(null);
          availability.refetch();
          toast.error(payload.reason || "This slot was just taken — please pick another.");
          return;
        }
        throw new Error(payload?.error || error.message || "Failed to reschedule");
      }
      if (data?.error) throw new Error(data.error);

      toast.success("Appointment rescheduled");
      await queryClient.invalidateQueries({ queryKey: ["patient-appointments"] });
      setConfirmOpen(false);
      setSelectedSlot(null);
      onOpenChange(false);
      onRescheduled?.();
    } catch (err: any) {
      console.error("Reschedule error:", err);
      toast.error(err?.message || "Failed to reschedule");
    } finally {
      setSubmitting(false);
    }
  };

  if (!visit) return null;
  const originalDate = new Date(visit.appointment_date);

  return (
    <>
      <Sheet open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
        <SheetContent
          side="bottom"
          className="rounded-t-3xl max-h-[92vh] overflow-y-auto p-0 flex flex-col"
        >
          <SheetHeader className="text-left p-5 pb-3 border-b border-border/50">
            <SheetTitle className="text-base">Reschedule appointment</SheetTitle>
            <p className="text-xs text-muted-foreground">
              Currently {format(originalDate, "EEE, MMM d • h:mm a")}
            </p>
          </SheetHeader>

          {/* Date strip */}
          <div className="px-5 pt-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-medium text-muted-foreground">Select a date</p>
              <button
                onClick={() => availability.refetch()}
                className="text-[11px] text-muted-foreground inline-flex items-center gap-1 hover:text-foreground"
              >
                <RefreshCw className={cn("h-3 w-3", availability.isFetching && "animate-spin")} />
                {availability.isFetching ? "Updating…" : "Live"}
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-2 -mx-5 px-5 snap-x">
              {dayOptions.map((d) => {
                const key = format(d, "yyyy-MM-dd");
                const off = offDates.has(key);
                const active = isSameDay(d, selectedDate);
                return (
                  <button
                    key={d.toISOString()}
                    disabled={off}
                    title={off ? reasonByDate[key] || "Doctor off" : undefined}
                    onClick={() => {
                      setSelectedDate(d);
                      setSelectedSlot(null);
                      setConflictedSlots(new Set());
                    }}
                    className={cn(
                      "shrink-0 snap-start min-w-[58px] rounded-2xl py-2.5 px-2 border text-center transition-all",
                      active && !off
                        ? "bg-primary text-primary-foreground border-primary shadow-sm"
                        : "bg-card border-border text-foreground hover:border-primary/40",
                      off && "opacity-40 cursor-not-allowed line-through",
                    )}
                  >
                    <div className="text-[10px] uppercase tracking-wide opacity-80">
                      {format(d, "EEE")}
                    </div>
                    <div className="text-lg font-semibold leading-tight">
                      {format(d, "d")}
                    </div>
                    <div className="text-[10px] opacity-80">{format(d, "MMM")}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Slots */}
          <div className="px-5 pt-2 pb-28 space-y-5 flex-1">
            {availability.isLoading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            ) : dayOff ? (
              <div className="text-center py-10 text-sm text-muted-foreground">
                {availability.reason || "Doctor isn't available on this date."}
              </div>
            ) : grouped.length === 0 ? (
              <div className="text-center py-10 text-sm text-muted-foreground">
                No open slots on this day.
              </div>
            ) : (
              grouped.map(({ label, Icon, items }) => (
                <div key={label}>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-2">
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {items.map((s) => {
                      const t = s.start.getTime();
                      const isConflict = conflictedSlots.has(t);
                      const disabled = s.status !== "available" || isConflict;
                      const active = selectedSlot?.getTime() === t;
                      return (
                        <button
                          key={s.start.toISOString()}
                          disabled={disabled}
                          onClick={() => setSelectedSlot(s.start)}
                          className={cn(
                            "rounded-xl py-2.5 text-sm font-medium border transition-all",
                            active &&
                              "bg-primary text-primary-foreground border-primary shadow-sm",
                            !active && !disabled &&
                              "bg-card border-border text-foreground hover:border-primary/40",
                            disabled && !isConflict &&
                              "bg-muted/40 border-transparent text-muted-foreground/60 line-through cursor-not-allowed",
                            isConflict &&
                              "bg-scoring-poor/10 border-scoring-poor/30 text-scoring-poor line-through cursor-not-allowed",
                          )}
                        >
                          {format(s.start, "h:mm a")}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Sticky CTA */}
          <div className="sticky bottom-0 left-0 right-0 bg-background border-t border-border/50 p-4">
            <Button
              className="w-full h-11"
              disabled={!selectedSlot || submitting}
              onClick={() => setConfirmOpen(true)}
            >
              {selectedSlot
                ? `Confirm ${format(selectedSlot, "EEE, MMM d • h:mm a")}`
                : "Pick a new time"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Confirm dialog */}
      <AlertDialog open={confirmOpen} onOpenChange={(o) => !submitting && setConfirmOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reschedule this appointment?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-center">
                  <div className="bg-muted/60 rounded-xl p-3 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-muted-foreground">From</div>
                    <div className="flex items-center gap-1.5 text-sm text-foreground">
                      <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                      {format(originalDate, "h:mm a")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {format(originalDate, "EEE, MMM d")}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <div className="bg-primary/10 border border-primary/20 rounded-xl p-3 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-primary">To</div>
                    <div className="flex items-center gap-1.5 text-sm text-foreground">
                      <Clock className="h-3.5 w-3.5 text-primary" />
                      {selectedSlot && format(selectedSlot, "h:mm a")}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {selectedSlot && format(selectedSlot, "EEE, MMM d")}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  We'll re-check availability when you confirm.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Back</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleConfirm();
              }}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                "Confirm reschedule"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
