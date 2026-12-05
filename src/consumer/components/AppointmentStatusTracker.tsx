import { Check, X, CalendarCheck, LogIn, Stethoscope, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export type AppointmentStage = "confirmed" | "checked_in" | "in_service" | "completed";
export type AppointmentTerminal = "cancelled" | "no_show";

export interface AppointmentStatusInput {
  status?: string | null;
  checked_in_at?: string | null;
  service_started_at?: string | null;
  service_completed_at?: string | null;
  appointment_date?: string | null;
  created_at?: string | null;
}

export interface DerivedStatus {
  terminal: AppointmentTerminal | null;
  currentIndex: number; // 0..3 for stages array
  stages: Array<{
    key: AppointmentStage;
    label: string;
    timestamp: string | null;
    reached: boolean;
    active: boolean;
  }>;
}

const STAGE_LABELS: Record<AppointmentStage, string> = {
  confirmed: "Confirmed",
  checked_in: "Checked-in",
  in_service: "In Service",
  completed: "Completed",
};

const STAGE_ICONS: Record<AppointmentStage, React.ComponentType<{ className?: string }>> = {
  confirmed: CalendarCheck,
  checked_in: LogIn,
  in_service: Stethoscope,
  completed: CheckCircle2,
};

export function deriveAppointmentStatus(input: AppointmentStatusInput): DerivedStatus {
  const status = (input.status || "").toLowerCase();

  if (status === "cancelled" || status === "no_show") {
    const stages = (Object.keys(STAGE_LABELS) as AppointmentStage[]).map((key) => ({
      key,
      label: STAGE_LABELS[key],
      timestamp: null,
      reached: false,
      active: false,
    }));
    return {
      terminal: status as AppointmentTerminal,
      currentIndex: -1,
      stages,
    };
  }

  // Stage is driven by the appointment status only. Scan-only activity stamps
  // service_started_at / service_completed_at without the visit progressing, so
  // timestamp presence must not mark later stages as reached (issue #19).
  let currentIndex = 0; // confirmed by default
  if (status === "completed") currentIndex = 3;
  else if (status === "in_progress") currentIndex = 2;
  else if (input.checked_in_at) currentIndex = 1;

  const timestamps: Record<AppointmentStage, string | null> = {
    confirmed: input.created_at ?? input.appointment_date ?? null,
    checked_in: input.checked_in_at ?? null,
    in_service: input.service_started_at ?? null,
    completed: input.service_completed_at ?? null,
  };

  const stages = (Object.keys(STAGE_LABELS) as AppointmentStage[]).map((key, idx) => ({
    key,
    label: STAGE_LABELS[key],
    timestamp: timestamps[key],
    reached: idx <= currentIndex,
    active: idx === currentIndex,
  }));

  return { terminal: null, currentIndex, stages };
}

interface Props extends AppointmentStatusInput {
  variant?: "compact" | "full";
  className?: string;
}

export const AppointmentStatusTracker = ({ variant = "compact", className, ...input }: Props) => {
  const derived = deriveAppointmentStatus(input);

  if (derived.terminal) {
    const label = derived.terminal === "cancelled" ? "Cancelled" : "No-show";
    return (
      <div
        className={cn(
          "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full",
          "bg-scoring-poor/10 text-scoring-poor border border-scoring-poor/20",
          "text-xs font-medium",
          className,
        )}
      >
        <X className="h-3 w-3" />
        {label}
      </div>
    );
  }

  if (variant === "compact") {
    return (
      <div className={cn("flex items-center gap-1", className)}>
        {derived.stages.map((s, idx) => {
          const showConnector = idx > 0;
          return (
            <div key={s.key} className="flex items-center gap-1">
              {showConnector && (
                <div
                  className={cn(
                    "h-0.5 w-3 rounded-full",
                    derived.stages[idx - 1].reached && s.reached
                      ? "bg-scoring-excellent"
                      : "bg-border",
                  )}
                />
              )}
              <div
                className={cn(
                  "h-2 w-2 rounded-full transition-all",
                  s.reached && !s.active && "bg-scoring-excellent",
                  s.active && "bg-primary ring-2 ring-primary/30 h-2.5 w-2.5",
                  !s.reached && "bg-muted",
                )}
                aria-label={s.label}
                title={s.label}
              />
            </div>
          );
        })}
        <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">
          {derived.stages[derived.currentIndex].label}
        </span>
      </div>
    );
  }

  // full variant — vertical timeline with timestamps
  return (
    <div className={cn("space-y-0", className)}>
      {derived.stages.map((s, idx) => {
        const Icon = STAGE_ICONS[s.key];
        const isLast = idx === derived.stages.length - 1;
        return (
          <div key={s.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div
                className={cn(
                  "h-9 w-9 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors",
                  s.reached && !s.active && "bg-scoring-excellent border-scoring-excellent text-white",
                  s.active && "bg-primary border-primary text-primary-foreground ring-4 ring-primary/15",
                  !s.reached && "bg-muted border-border text-muted-foreground",
                )}
              >
                {s.reached && !s.active ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
              </div>
              {!isLast && (
                <div
                  className={cn(
                    "w-0.5 flex-1 my-1 min-h-[28px]",
                    s.reached && derived.stages[idx + 1].reached
                      ? "bg-scoring-excellent"
                      : "bg-border",
                  )}
                />
              )}
            </div>
            <div className="flex-1 pb-5 pt-1.5">
              <p
                className={cn(
                  "text-sm font-semibold",
                  s.reached ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {s.label}
              </p>
              {s.timestamp ? (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {format(new Date(s.timestamp), "MMM d, yyyy • h:mm a")}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground/60 mt-0.5">
                  {s.active ? "In progress" : "Pending"}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
