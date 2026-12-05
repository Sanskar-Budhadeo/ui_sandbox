import React from 'react';
import { cn } from '@/lib/utils';
import { 
  CalendarCheck, 
  UserCheck, 
  Sparkles, 
  Stethoscope, 
  CreditCard,
  CheckCircle2,
  Check,
  Clock
} from 'lucide-react';
import { format } from 'date-fns';
import { SchedulerAppointment } from './types';
import { motion } from 'framer-motion';

interface PatientJourneyTimelineProps {
  appointment: SchedulerAppointment;
  onStageAction?: (action: string) => void;
}

interface JourneyStage {
  key: string;
  label: string;
  actionLabel?: string;
  icon: React.ElementType;
  getTimestamp: (apt: SchedulerAppointment) => Date | null;
  isComplete: (apt: SchedulerAppointment) => boolean;
  isCurrent: (apt: SchedulerAppointment) => boolean;
  isNextAction: (apt: SchedulerAppointment) => boolean;
  action?: string;
}

const JOURNEY_STAGES: JourneyStage[] = [
  {
    key: 'booked',
    label: 'Booked',
    icon: CalendarCheck,
    getTimestamp: (apt) => apt.startTime,
    isComplete: () => true,
    isCurrent: (apt) => apt.status === 'booked',
    isNextAction: () => false,
  },
  {
    key: 'checked_in',
    label: 'Check-in',
    actionLabel: 'Tap to check in',
    icon: UserCheck,
    getTimestamp: (apt) => apt.checkedInAt || apt.aiScanStartedAt || apt.aiScanCompletedAt || apt.serviceStartedAt || null,
    isComplete: (apt) => !!apt.checkedInAt || !!apt.aiScanStartedAt || !!apt.aiScanCompletedAt || !!apt.serviceStartedAt || !!apt.serviceCompletedAt || ['checked_in', 'ai_scan', 'scan_done', 'scan_completed', 'consultation_started', 'in_progress', 'pay_pending', 'payment_pending', 'completed'].includes(apt.status),
    isCurrent: (apt) => apt.status === 'checked_in',
    isNextAction: (apt) => apt.status === 'booked' && !apt.checkedInAt && !apt.aiScanCompletedAt && !apt.serviceStartedAt,
    action: 'check_in',
  },
  {
    key: 'ai_scan',
    label: 'Scan',
    actionLabel: 'Tap to start scan',
    icon: Sparkles,
    getTimestamp: (apt) => apt.aiScanCompletedAt || apt.aiScanStartedAt || null,
    isComplete: (apt) => (apt.aiScanStatus === 'completed' && !!apt.linkedAnalysisId) || ['scan_done', 'scan_completed', 'consultation_started', 'in_progress', 'pay_pending', 'completed'].includes(apt.status),
    isCurrent: (apt) => apt.status === 'ai_scan' && !(apt.aiScanStatus === 'completed' && !!apt.linkedAnalysisId),
    isNextAction: (apt) => (apt.status === 'checked_in' || (!!apt.checkedInAt && apt.status === 'booked')) && !apt.aiScanCompletedAt,
    action: 'start_ai_scan',
  },
  {
    key: 'procedure',
    label: 'Procedure',
    actionLabel: 'Tap to start',
    icon: Stethoscope,
    getTimestamp: (apt) => apt.serviceStartedAt || null,
    isComplete: (apt) => !!apt.serviceStartedAt || ['in_progress', 'pay_pending', 'completed'].includes(apt.status),
    isCurrent: (apt) => apt.status === 'in_progress',
    isNextAction: (apt) => (apt.status === 'scan_done' || apt.status === 'consultation_started') && !apt.serviceStartedAt,
    action: 'start_service',
  },
  {
    key: 'completed',
    label: 'Complete',
    actionLabel: 'Tap to complete',
    icon: CheckCircle2,
    getTimestamp: (apt) => apt.serviceCompletedAt || null,
    isComplete: (apt) => apt.status === 'completed' || !!apt.serviceCompletedAt,
    isCurrent: (apt) => apt.status === 'pay_pending',
    isNextAction: (apt) => apt.status === 'in_progress' && !apt.serviceCompletedAt,
    action: 'complete_service',
  },
  {
    key: 'payment',
    label: 'Payment',
    icon: CreditCard,
    getTimestamp: () => null,
    isComplete: (apt) => apt.paymentStatus === 'paid',
    isCurrent: (apt) => apt.paymentStatus === 'partial' || (apt.status === 'completed' && apt.paymentStatus !== 'paid'),
    isNextAction: () => false,
  },
];

const byKey = (k: string) => JOURNEY_STAGES.find((s) => s.key === k)!;
const PAST_CHECKIN = ['checked_in', 'ai_scan', 'scan_done', 'scan_completed', 'consultation_started', 'in_progress', 'pay_pending', 'payment_pending', 'completed'];

// Consultation: doctor visit. A procedure is NOT part of it — it needs its own booking or an upgrade.
const CONSULTATION_STAGES: JourneyStage[] = [
  byKey('booked'),
  byKey('checked_in'),
  { ...byKey('ai_scan'), label: 'Scan', actionLabel: 'Optional scan' },
  {
    key: 'consultation',
    label: 'Consultation',
    actionLabel: 'Tap to start',
    icon: Stethoscope,
    getTimestamp: (apt) => apt.serviceStartedAt || null,
    isComplete: (apt) => ['pay_pending', 'completed'].includes(apt.status) || !!apt.serviceCompletedAt,
    isCurrent: (apt) => apt.status === 'consultation_started' || apt.status === 'in_progress',
    isNextAction: (apt) => ['checked_in', 'ai_scan', 'scan_done'].includes(apt.status) || (!!apt.checkedInAt && apt.status === 'booked'),
    action: 'start_consultation',
  },
  {
    ...byKey('completed'),
    isNextAction: (apt) => ['consultation_started', 'in_progress'].includes(apt.status) && !apt.serviceCompletedAt,
  },
  byKey('payment'),
];

// Procedure: check-in runs the safety/consent/therapist/room steps, then the procedure, then therapist sign-off.
const PROCEDURE_STAGES: JourneyStage[] = [
  byKey('booked'),
  { ...byKey('checked_in'), label: 'Check-in', actionLabel: 'Safety & consent' },
  {
    ...byKey('procedure'),
    isNextAction: (apt) => (PAST_CHECKIN.slice(0, 5).includes(apt.status) || (!!apt.checkedInAt && apt.status === 'booked')) && !apt.serviceStartedAt,
  },
  { ...byKey('completed'), label: 'Sign-off', actionLabel: 'Therapist sign-off' },
  byKey('payment'),
];

export const PatientJourneyTimeline: React.FC<PatientJourneyTimelineProps> = ({
  appointment,
  onStageAction
}) => {
  if (['cancelled', 'no_show', 'blocked'].includes(appointment.status)) {
    return null;
  }

  const a = appointment as any;
  const isProcedure =
    appointment.appointmentCategory === 'procedure' ||
    String(a.appointmentType || a.appointment_type || a.appointment_category || '').toLowerCase() === 'procedure' ||
    !!a.procedureInfo ||
    !!a.procedureSessionId ||
    appointment.serviceType?.toLowerCase() === 'procedure';
  const stages = isProcedure ? PROCEDURE_STAGES : CONSULTATION_STAGES;

  return (
    <div className="px-4 py-3 glass-surface border-b">
      <div className="flex items-center justify-between mb-2 text-[10px]">
        <span className="font-semibold uppercase tracking-wider text-muted-foreground">
          {isProcedure ? 'Procedure flow' : 'Consultation flow'}
        </span>
        {!isProcedure && (
          <span className="text-muted-foreground">Procedure? Book it separately or upgrade</span>
        )}
      </div>
      {/* Stages wrap instead of scrolling sideways: a horizontal scroller nested in the
          dialog's scroll area could not be dragged, hiding the later stages. */}
      <div className="flex flex-wrap items-start justify-center gap-x-1 gap-y-3">
        {stages.map((stage, index) => {
          const Icon = stage.icon;
          const isComplete = stage.isComplete(appointment);
          const isCurrent = stage.isCurrent(appointment);
          const isNext = stage.isNextAction(appointment);
          const timestamp = stage.getTimestamp(appointment);
          const isLast = index === stages.length - 1;
          const isClickable = isNext && !!stage.action && !!onStageAction;

          return (
            <React.Fragment key={stage.key}>
              <div 
                className={cn(
                  "flex flex-col items-center gap-1 w-[60px] shrink-0 transition-all",
                  isClickable && "cursor-pointer group"
                )}
                onClick={() => {
                  if (isClickable && stage.action) {
                    onStageAction(stage.action);
                  }
                }}
              >
                {/* Icon Circle */}
                <div className="relative">
                  {/* Pulsing ring for next action */}
                  {isNext && (
                    <motion.div
                      className="absolute inset-0 rounded-full bg-primary/20"
                      animate={{ scale: [1, 1.5, 1], opacity: [0.6, 0, 0.6] }}
                      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  )}
                  <div
                    className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center transition-all relative z-10',
                      isComplete && !isCurrent && 'bg-scoring-excellent text-white',
                      isCurrent && 'bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-1 ring-offset-background',
                      isNext && 'bg-primary/15 text-primary border-2 border-primary border-dashed group-hover:bg-primary group-hover:text-primary-foreground',
                      !isComplete && !isCurrent && !isNext && 'bg-muted text-muted-foreground'
                    )}
                  >
                    {isComplete && !isCurrent ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                  </div>
                </div>

                {/* Label */}
                <span
                  className={cn(
                    'text-[10px] font-medium text-center leading-tight',
                    isComplete || isCurrent ? 'text-foreground' : 
                    isNext ? 'text-primary font-semibold' : 'text-muted-foreground'
                  )}
                >
                  {stage.label}
                </span>

                {/* Timestamp or action hint */}
                <span className="text-[9px] text-muted-foreground h-3">
                  {isNext && stage.actionLabel ? (
                    <span className="text-primary/70 font-medium">{stage.actionLabel}</span>
                  ) : timestamp ? (
                    format(timestamp, 'h:mm a')
                  ) : isCurrent ? (
                    <span className="flex items-center gap-0.5">
                      <Clock className="h-2.5 w-2.5" />
                      Now
                    </span>
                  ) : '—'}
                </span>
              </div>

              {/* Connector Line */}
              {!isLast && (
                <div
                  className={cn(
                    'h-0.5 w-3 mt-4 flex-none transition-all rounded-full',
                    isComplete ? 'bg-scoring-excellent' : 
                    isNext ? 'bg-primary/30' : 'bg-muted'
                  )}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
