import { supabase } from '@/integrations/supabase/client';
import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';

export interface TeamMember {
  userId: string;
  fullName: string;
  role: string;
  email?: string | null;
  phone?: string | null;
  initials: string;
}

export interface ChatChannel {
  id: string;
  label: string;
  description: string;
  iconName: 'Hash' | 'Users' | 'Stethoscope' | 'AlertTriangle';
  badge?: string;
}

export const CHAT_CHANNELS: ChatChannel[] = [
  {
    id: 'general',
    label: 'General',
    description: 'Clinic-wide updates, discussions & announcements',
    iconName: 'Hash',
  },
  {
    id: 'front_desk',
    label: 'Front Desk',
    description: 'Reception, check-ins, appointment flow & enquiries',
    iconName: 'Users',
  },
  {
    id: 'clinical_ot',
    label: 'Clinical & OT',
    description: 'Doctors, nurses, OT prep & procedure alerts',
    iconName: 'Stethoscope',
  },
  {
    id: 'emergency_alerts',
    label: 'Emergency Alerts',
    description: 'High-priority clinical warnings & urgent escalations',
    iconName: 'AlertTriangle',
    badge: 'Urgent',
  },
];

export interface ChatMessage {
  id: string;
  clinic_id: string;
  channel: string;
  sender_id: string;
  recipient_id: string | null;
  body: string;
  patient_id: string | null;
  appointment_id: string | null;
  created_at: string;
  isUrgent?: boolean;
}

export interface StaffReminderRow {
  id: string;
  clinic_id: string;
  branch_id?: string | null;
  created_by: string;
  assigned_to: string;
  title: string;
  notes?: string | null;
  task_type: 'confirmation_call' | 'follow_up' | 'lab_prep' | 'payment_check' | 'custom' | string;
  remind_at: string;
  patient_id?: string | null;
  appointment_id?: string | null;
  status: 'pending' | 'done' | 'cancelled';
  completed_at?: string | null;
  created_at: string;
  patient_name?: string | null;
}

export function getInitials(name: string): string {
  if (!name) return 'TM';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function normalizeRole(rawRole: string | null | undefined): string {
  if (!rawRole) return 'Staff';
  const r = rawRole.toLowerCase();
  if (r.includes('doc') || r.includes('consultant')) return 'Doctor';
  if (r.includes('admin') || r.includes('owner')) return 'Clinic Admin';
  if (r.includes('reception') || r.includes('front')) return 'Front Desk';
  if (r.includes('nurse')) return 'Nurse';
  if (r.includes('therapist')) return 'Therapist';
  if (r.includes('account') || r.includes('cashier')) return 'Billing / Accounts';
  if (r.includes('manager')) return 'Manager';
  return rawRole.charAt(0).toUpperCase() + rawRole.slice(1);
}

/**
 * Loads all team members for a clinic, merging staff, doctors, and clinic admins.
 * Deduplicates by user_id so every colleague has a single unified entry.
 */
export async function fetchTeamMembersWithDoctors(clinicId: string): Promise<TeamMember[]> {
  if (!clinicId) return [];

  const map = new Map<string, TeamMember>();

  // 1. Fetch staff members from get_task_board_members
  try {
    const { data: staffData } = await (supabase as any).rpc('get_task_board_members', { _clinic_id: clinicId });
    if (Array.isArray(staffData)) {
      for (const s of staffData) {
        if (!s.user_id) continue;
        map.set(s.user_id, {
          userId: s.user_id,
          fullName: s.full_name || 'Staff Member',
          role: normalizeRole(s.role),
          initials: getInitials(s.full_name || 'Staff'),
        });
      }
    }
  } catch (err) {
    console.warn('[teamChat] get_task_board_members fallback:', err);
  }

  // 2. Fetch doctors linked to this clinic
  try {
    const docs = await loadClinicDoctors(clinicId);
    for (const d of docs) {
      if (!d.user_id) continue;
      const existing = map.get(d.user_id);
      map.set(d.user_id, {
        userId: d.user_id,
        fullName: d.full_name || existing?.fullName || 'Doctor',
        role: 'Doctor',
        initials: getInitials(d.full_name || 'Doctor'),
      });
    }
  } catch (err) {
    console.warn('[teamChat] loadClinicDoctors fallback:', err);
  }

  // 3. Fetch clinic admins
  try {
    const query = supabase
      .from('clinic_admins')
      .select('user_id, profiles(full_name)')
      .eq('clinic_id', clinicId);
    const { data: admins } = await fetchAllRows(query);
    if (Array.isArray(admins)) {
      for (const a of admins) {
        if (!a.user_id) continue;
        const name = (a as any).profiles?.full_name || 'Clinic Admin';
        const existing = map.get(a.user_id);
        if (!existing) {
          map.set(a.user_id, {
            userId: a.user_id,
            fullName: name,
            role: 'Clinic Admin',
            initials: getInitials(name),
          });
        }
      }
    }
  } catch (err) {
    console.warn('[teamChat] clinic_admins fallback:', err);
  }

  return Array.from(map.values()).sort((a, b) => {
    // Sort Doctors first, then Admins, then by name
    if (a.role === 'Doctor' && b.role !== 'Doctor') return -1;
    if (b.role === 'Doctor' && a.role !== 'Doctor') return 1;
    if (a.role === 'Clinic Admin' && b.role !== 'Clinic Admin') return -1;
    if (b.role === 'Clinic Admin' && a.role !== 'Clinic Admin') return 1;
    return a.fullName.localeCompare(b.fullName);
  });
}

/**
 * Loads messages for a given channel or direct message target.
 */
export async function fetchMessages(
  clinicId: string,
  currentUserId: string,
  target: { kind: 'channel' | 'dm'; id: string },
  limit = 200
): Promise<ChatMessage[]> {
  if (!clinicId || !currentUserId) return [];

  let query = (supabase as any)
    .from('team_chat_messages')
    .select('id, clinic_id, channel, sender_id, recipient_id, body, patient_id, appointment_id, created_at')
    .eq('clinic_id', clinicId);

  if (target.kind === 'channel') {
    query = query.eq('channel', target.id).is('recipient_id', null);
  } else {
    query = query.or(
      `and(sender_id.eq.${currentUserId},recipient_id.eq.${target.id}),and(sender_id.eq.${target.id},recipient_id.eq.${currentUserId})`
    );
  }

  const { data, error } = await query.order('created_at', { ascending: false }).limit(limit);
  if (error) {
    console.error('[teamChat] Failed to fetch messages:', error);
    return [];
  }

  const rows = ((data ?? []) as any[]).map((r) => ({
    ...r,
    isUrgent: typeof r.body === 'string' && (r.body.startsWith('[URGENT]') || r.channel === 'emergency_alerts'),
  }));

  return rows.reverse();
}

/**
 * Sends a message to a channel or direct recipient.
 */
export async function sendChatMessage(params: {
  clinicId: string;
  senderId: string;
  body: string;
  channel: string;
  recipientId?: string | null;
  patientId?: string | null;
  appointmentId?: string | null;
}): Promise<ChatMessage> {
  const { clinicId, senderId, body, channel, recipientId, patientId, appointmentId } = params;
  if (!clinicId || !senderId || !body.trim()) {
    throw new Error('Message body and sender are required');
  }

  const payload: any = {
    clinic_id: clinicId,
    sender_id: senderId,
    body: body.trim(),
    channel: recipientId ? 'dm' : channel,
    recipient_id: recipientId || null,
    patient_id: patientId || null,
    appointment_id: appointmentId || null,
  };

  const { data, error } = await (supabase as any)
    .from('team_chat_messages')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Fetches staff reminders for the clinic.
 */
export async function fetchStaffReminders(
  clinicId: string,
  filter: 'all' | 'pending' | 'due' | 'done' = 'pending',
  assignedToUserId?: string | null
): Promise<StaffReminderRow[]> {
  if (!clinicId) return [];

  let query = (supabase as any)
    .from('staff_reminders')
    .select('id, clinic_id, branch_id, created_by, assigned_to, title, notes, task_type, remind_at, patient_id, appointment_id, status, completed_at, created_at')
    .eq('clinic_id', clinicId);

  if (filter === 'pending' || filter === 'due') {
    query = query.eq('status', 'pending');
  } else if (filter === 'done') {
    query = query.eq('status', 'done');
  }

  if (assignedToUserId) {
    query = query.eq('assigned_to', assignedToUserId);
  }

  const { data, error } = await query.order('remind_at', { ascending: true }).limit(250);
  if (error) {
    console.error('[teamChat] Failed to fetch reminders:', error);
    return [];
  }

  let list = (data ?? []) as StaffReminderRow[];
  if (filter === 'due') {
    const now = Date.now();
    list = list.filter((r) => new Date(r.remind_at).getTime() <= now);
  }

  return list;
}

/**
 * Marks a reminder as done or updates status.
 */
export async function updateReminderStatus(
  reminderId: string,
  status: 'pending' | 'done' | 'cancelled'
): Promise<void> {
  const updates: any = {
    status,
    completed_at: status === 'done' ? new Date().toISOString() : null,
  };
  const { error } = await (supabase as any)
    .from('staff_reminders')
    .update(updates)
    .eq('id', reminderId);

  if (error) throw error;
}

/**
 * Snoozes a reminder by N minutes or hours.
 */
export async function snoozeReminder(reminderId: string, minutes: number): Promise<void> {
  const newDate = new Date(Date.now() + minutes * 60_000).toISOString();
  const { error } = await (supabase as any)
    .from('staff_reminders')
    .update({ remind_at: newDate, status: 'pending' })
    .eq('id', reminderId);

  if (error) throw error;
}
