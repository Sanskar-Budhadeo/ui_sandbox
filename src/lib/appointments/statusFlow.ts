const FLOW = ['booked', 'checked_in', 'ai_scan', 'scan_done', 'consultation_started', 'in_progress', 'pay_pending', 'completed'];
const REOPENABLE = ['completed', 'cancelled', 'no_show', 'dropped', 'voided'];

/** Completed, cancelled, and no-show visits remain customizable so staff/doctors can revert or change to any state. */
export function allowedAppointmentStatuses(current?: string | null): string[] {
  if (!current) return [...FLOW];
  if (REOPENABLE.includes(current)) {
    return [...FLOW, 'amended', 'cancelled', 'no_show'].filter(s => s !== current);
  }
  const index = FLOW.indexOf(current);
  return [...(index < 0 ? FLOW : FLOW.slice(index + 1)), 'cancelled', 'no_show'];
}