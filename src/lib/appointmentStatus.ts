/**
 * Appointment status state machine + display metadata.
 *
 * Canonical forward path:
 *   scheduled (booked) → tentative → confirmed → checked_in → in_progress → completed
 *
 * Side branches: any non-terminal → cancelled, dropped, no_show
 * Reverse:       completed → in_progress (Undo Complete), confirmed → tentative
 */
import {
  CalendarPlus,
  Hourglass,
  CheckCircle2,
  LogIn,
  Play,
  CheckCircle,
  Ban,
  XCircle,
  UserX,
  CircleSlash,
  CircleDot,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';

export type AppointmentStatusCode =
  | 'booked'        // legacy — treated as "scheduled"
  | 'scheduled'
  | 'tentative'
  | 'confirmed'
  | 'checked_in'
  | 'ai_scan'
  | 'scan_done'
  | 'consultation_started'
  | 'in_progress'
  | 'pay_pending'
  | 'amended'
  | 'completed'
  | 'cancelled'
  | 'dropped'
  | 'no_show'
  | 'voided'
  | 'blocked';

export interface StatusMeta {
  label: string;
  /** semantic color token name for swatches */
  tone:
    | 'neutral'
    | 'amber'
    | 'good'
    | 'excellent'
    | 'cosmetic'
    | 'skin'
    | 'hair'
    | 'medicine'
    | 'poor'
    | 'critical';
  /** tailwind classes for an inline pill */
  pill: string;
  icon: LucideIcon;
}

export const STATUS_META: Record<AppointmentStatusCode, StatusMeta> = {
  booked:      { label: 'Scheduled',  tone: 'neutral',  pill: 'bg-yellow-50 text-yellow-900 border-yellow-300',   icon: CalendarPlus },
  scheduled:   { label: 'Scheduled',  tone: 'neutral',  pill: 'bg-yellow-50 text-yellow-900 border-yellow-300',   icon: CalendarPlus },
  tentative:   { label: 'Tentative',  tone: 'amber',    pill: 'bg-amber-50 text-amber-900 border-amber-300',      icon: Hourglass },
  confirmed:   { label: 'Confirmed',  tone: 'good',     pill: 'bg-emerald-50 text-emerald-800 border-emerald-300',icon: CheckCircle2 },
  checked_in:  { label: 'Checked In', tone: 'good',     pill: 'bg-green-50 text-green-900 border-green-300',      icon: LogIn },
  ai_scan:     { label: 'AI Scan',    tone: 'cosmetic', pill: 'bg-blue-50 text-blue-900 border-blue-300',         icon: CircleDot },
  scan_done:   { label: 'Scan Done',  tone: 'cosmetic', pill: 'bg-cyan-50 text-cyan-900 border-cyan-300',         icon: CircleDot },
  consultation_started: { label: 'Consultation', tone: 'medicine', pill: 'bg-violet-50 text-violet-900 border-violet-300', icon: Stethoscope },
  in_progress: { label: 'In Progress',tone: 'hair',     pill: 'bg-orange-50 text-orange-900 border-orange-300',   icon: Play },
  pay_pending: { label: 'Pay Pending',tone: 'hair',     pill: 'bg-pink-50 text-pink-900 border-pink-300',         icon: CircleDot },
  amended:     { label: 'Amended',    tone: 'amber',    pill: 'bg-amber-50 text-amber-800 border-amber-300',      icon: CircleDot },
  completed:   { label: 'Completed',  tone: 'excellent',pill: 'bg-gray-100 text-gray-700 border-gray-300',        icon: CheckCircle },
  cancelled:   { label: 'Cancelled',  tone: 'poor',     pill: 'bg-gray-100 text-gray-500 border-gray-300',        icon: XCircle },
  dropped:     { label: 'Dropped',    tone: 'poor',     pill: 'bg-rose-50 text-rose-800 border-rose-300',         icon: CircleSlash },
  no_show:     { label: 'No Show',    tone: 'critical', pill: 'bg-red-50 text-red-900 border-red-300',            icon: UserX },
  voided:      { label: 'Voided',     tone: 'poor',     pill: 'bg-gray-200 text-gray-600 border-gray-400',        icon: Ban },
  blocked:     { label: 'Blocked',    tone: 'neutral',  pill: 'bg-gray-800 text-gray-100 border-gray-900',        icon: CircleSlash },
};

/** Returns the next allowed status codes the user may transition to from `current`. */
export function nextAllowedStatuses(current: AppointmentStatusCode): AppointmentStatusCode[] {
  switch (current) {
    case 'booked':
    case 'scheduled':
      return ['tentative', 'confirmed', 'checked_in', 'dropped', 'cancelled', 'no_show'];
    case 'tentative':
      return ['confirmed', 'checked_in', 'dropped', 'cancelled', 'no_show'];
    case 'confirmed':
      return ['tentative', 'checked_in', 'dropped', 'cancelled', 'no_show'];
    case 'checked_in':
    case 'ai_scan':
    case 'scan_done':
      return ['consultation_started', 'in_progress', 'completed', 'dropped', 'cancelled'];
    case 'consultation_started':
      return ['in_progress', 'completed', 'dropped', 'cancelled'];
    case 'in_progress':
    case 'pay_pending':
    case 'amended':
      return ['completed', 'dropped', 'cancelled'];
    case 'completed':
      return ['in_progress']; // Undo Complete
    case 'dropped':
    case 'cancelled':
    case 'no_show':
    case 'voided':
    case 'blocked':
    default:
      return [];
  }
}

/** Action verb shown in menus / dropdowns, given a target status. */
export function transitionLabel(target: AppointmentStatusCode): string {
  switch (target) {
    case 'tentative':   return 'Mark Tentative';
    case 'confirmed':   return 'Confirm Booking';
    case 'checked_in':  return 'Check In';
    case 'in_progress': return 'Start Service';
    case 'completed':   return 'Mark Done';
    case 'dropped':     return 'Drop';
    case 'cancelled':   return 'Cancel';
    case 'no_show':     return 'Mark No Show';
    default:            return STATUS_META[target]?.label ?? target;
  }
}

/**
 * Map a target status to the action keyword the existing
 * useResourceScheduler.updateAppointmentStatus understands.
 */
export function statusToAction(target: AppointmentStatusCode): string {
  switch (target) {
    case 'tentative':   return 'tentative';
    case 'confirmed':   return 'confirm';
    case 'checked_in':  return 'check_in';
    case 'in_progress': return 'start_service';
    case 'completed':   return 'complete_service';
    case 'cancelled':   return 'cancel';
    case 'no_show':     return 'no_show';
    case 'dropped':     return 'drop';
    default:            return target;
  }
}

export function isTerminal(status: AppointmentStatusCode): boolean {
  return ['completed', 'cancelled', 'dropped', 'no_show', 'voided'].includes(status);
}
