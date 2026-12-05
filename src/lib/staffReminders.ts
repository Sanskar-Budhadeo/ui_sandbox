import { supabase } from '@/integrations/supabase/client';

export type ReminderTaskType = 'confirmation_call' | 'follow_up' | 'lab_prep' | 'payment_check' | 'custom';
export type ReminderTiming = '1d_before' | '2h_before' | '30m_before' | 'custom';

export const REMINDER_TASK_LABELS: Record<ReminderTaskType, string> = {
  confirmation_call: 'Call patient to confirm appointment',
  follow_up: 'Follow-up call',
  lab_prep: 'Check lab preparation',
  payment_check: 'Check payment',
  custom: 'Other task',
};

export interface BookingReminderDraft {
  enabled: boolean;
  taskType: ReminderTaskType;
  timing: ReminderTiming;
  customAt: string; // datetime-local value
  assignedTo: string; // auth user id; '' = me
  note: string;
}

export const emptyBookingReminder = (): BookingReminderDraft => ({
  enabled: false, taskType: 'confirmation_call', timing: '1d_before', customAt: '', assignedTo: '', note: '',
});

/**
 * Reminder time for an appointment. Relative times that would already be past
 * (e.g. "1 day before" for a same-day booking) fall back to "now", so the
 * reminder still appears instead of silently never firing.
 */
export function computeRemindAt(appointmentIso: string, timing: ReminderTiming, customAt: string, now = new Date()): Date | null {
  if (timing === 'custom') {
    if (!customAt) return null;
    const d = new Date(customAt);
    return isNaN(d.getTime()) ? null : d;
  }
  const appt = new Date(appointmentIso).getTime();
  const offset = { '1d_before': 86_400_000, '2h_before': 7_200_000, '30m_before': 1_800_000 }[timing];
  const at = new Date(appt - offset);
  return at < now ? now : at;
}

export async function createReminder(input: {
  clinicId: string; branchId?: string | null; assignedTo?: string | null; title: string; notes?: string | null;
  taskType: ReminderTaskType; remindAt: Date; patientId?: string | null; appointmentId?: string | null; notifyWhatsapp?: boolean;
}) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { error } = await (supabase as any).from('staff_reminders').insert({
    clinic_id: input.clinicId, branch_id: input.branchId ?? null, created_by: user.id,
    assigned_to: input.assignedTo || user.id, title: input.title, notes: input.notes || null,
    task_type: input.taskType, remind_at: input.remindAt.toISOString(),
    patient_id: input.patientId ?? null, appointment_id: input.appointmentId ?? null,
    notify_whatsapp: input.notifyWhatsapp ?? true,
  });
  if (error) throw error;
}

/** Creates the optional reminder chosen in a booking form. Never blocks the booking itself. */
export async function createBookingReminder(draft: BookingReminderDraft, ctx: {
  clinicId: string | null | undefined; branchId?: string | null; appointmentId: string; appointmentDate: string; patientId?: string | null; patientName?: string | null;
}): Promise<boolean> {
  if (!draft.enabled || !ctx.clinicId) return false;
  const at = computeRemindAt(ctx.appointmentDate, draft.timing, draft.customAt);
  if (!at) return false;
  const label = REMINDER_TASK_LABELS[draft.taskType];
  await createReminder({
    clinicId: ctx.clinicId, branchId: ctx.branchId, assignedTo: draft.assignedTo || null,
    title: ctx.patientName ? `${label}: ${ctx.patientName}` : label, notes: draft.note,
    taskType: draft.taskType, remindAt: at, patientId: ctx.patientId, appointmentId: ctx.appointmentId,
  });
  return true;
}

export async function fetchTeamMembers(clinicId: string): Promise<Array<{ user_id: string; full_name: string; role: string }>> {
  const { data, error } = await (supabase as any).rpc('get_task_board_members', { _clinic_id: clinicId });
  if (error) throw error;
  return ((data ?? []) as any[]).filter((m) => m.user_id);
}
