import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { normalizeStaffRole, StaffRole } from '@/config/roleConfig';
import { isInvoiceOutstanding } from '@/lib/invoiceStatus';
import { useStaffAuth } from './useStaffAuth';

export type TaskTone = 'urgent' | 'attention' | 'calm';

export interface StaffTask {
  id: string;
  /** Plain-language sentence, e.g. "3 patients are waiting to be checked in". */
  title: string;
  /** Why it matters / what to do, in everyday words. */
  hint: string;
  count: number;
  actionLabel: string;
  to: string;
  tone: TaskTone;
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * One simple list of "what still needs doing" for the signed-in staff member.
 * Only counts things the person's own role is responsible for.
 */
export const useStaffPendingTasks = () => {
  const { staffProfile } = useStaffAuth();
  const role = (normalizeStaffRole(staffProfile?.staff_role) ?? null) as StaffRole | null;
  const branchId = staffProfile?.branch_id ?? null;
  const clinicId = staffProfile?.clinic_id ?? null;

  const query = useQuery({
    queryKey: ['staff-pending-tasks', role, branchId, clinicId],
    enabled: !!role && (!!branchId || !!clinicId),
    staleTime: 60_000,
    queryFn: async (): Promise<StaffTask[]> => {
      const today = format(new Date(), 'yyyy-MM-dd');
      const tasks: StaffTask[] = [];
      // Branchless visits are matched only within this branch's clinic.
      let branchClinicId: string | undefined;
      if (branchId) {
        const { data: br } = await supabase.from('clinic_branches').select('clinic_id').eq('id', branchId).maybeSingle();
        branchClinicId = (br as any)?.clinic_id;
      }

      const wantsFrontDesk = role === 'front_desk' || role === 'branch_admin';
      const wantsSupport =
        role === 'customer_support' || role === 'marketing' || role === 'branch_admin';
      const wantsPharmacy = role === 'pharmacist' || role === 'branch_admin';
      const wantsBilling =
        role === 'billing_staff' || role === 'front_desk' || role === 'branch_admin';

      // ── Appointments today (front desk + support) ──
      if ((wantsFrontDesk || wantsSupport) && branchId) {
        const { data } = await supabase
          .from('appointments')
          .select('id, status, checked_in_at')
          .eq('clinic_id', branchClinicId ?? '00000000-0000-0000-0000-000000000000')
        .or(`branch_id.eq.${branchId},branch_id.is.null`)
          .gte('appointment_date', `${today}T00:00:00`)
          .lte('appointment_date', `${today}T23:59:59`)
          .is('deleted_at', null);

        const appts = data ?? [];
        const toCheckIn = appts.filter(
          (a) => !a.checked_in_at && ['scheduled', 'confirmed'].includes(a.status as string)
        ).length;
        const toBill = appts.filter((a) => a.status === 'pay_pending').length;

        if (toCheckIn > 0) {
          tasks.push({
            id: 'check-in',
            title: `${toCheckIn} ${plural(toCheckIn, 'patient is', 'patients are')} waiting to be checked in`,
            hint: 'Mark them as arrived so the doctor sees them in the queue.',
            count: toCheckIn,
            actionLabel: 'Open today’s queue',
            to: '/staff/front-desk',
            tone: 'urgent',
          });
        }
        if (toBill > 0 && wantsBilling) {
          tasks.push({
            id: 'to-bill',
            title: `${toBill} finished ${plural(toBill, 'visit needs', 'visits need')} a bill`,
            hint: 'Create the invoice and collect payment before the patient leaves.',
            count: toBill,
            actionLabel: 'Go to billing',
            to: '/staff/billing',
            tone: 'urgent',
          });
        }
      }

      // ── Unpaid invoices today (billing + front desk) ──
      if (wantsBilling && branchId) {
        const { data } = await supabase
          .from('invoices')
          .select('id, status')
          .eq('branch_id', branchId)
          .eq('invoice_date', today);

        const unpaid = (data ?? []).filter((i) => isInvoiceOutstanding(i.status as string)).length;
        if (unpaid > 0) {
          tasks.push({
            id: 'unpaid',
            title: `${unpaid} ${plural(unpaid, 'bill is', 'bills are')} still unpaid today`,
            hint: 'Collect the balance or note how the patient will pay.',
            count: unpaid,
            actionLabel: 'Collect payment',
            to: '/staff/billing',
            tone: 'attention',
          });
        }
      }

      // ── Prescriptions waiting to be dispensed (pharmacy) ──
      if (wantsPharmacy && clinicId) {
        const { data: rx } = await supabase
          .from('prescriptions')
          .select('id')
          .eq('clinic_id', clinicId)
          .gte('created_at', `${today}T00:00:00`)
          .limit(200);

        const rxIds = (rx ?? []).map((r) => r.id);
        let dispensed = new Set<string>();
        if (rxIds.length) {
          const { data: recs } = await supabase
            .from('dispensing_records')
            .select('prescription_id')
            .in('prescription_id', rxIds);
          dispensed = new Set((recs ?? []).map((r) => r.prescription_id).filter(Boolean) as string[]);
        }
        const pending = rxIds.filter((id) => !dispensed.has(id)).length;
        if (pending > 0) {
          tasks.push({
            id: 'dispense',
            title: `${pending} ${plural(pending, 'prescription is', 'prescriptions are')} waiting to be handed over`,
            hint: 'Give the medicines to the patient and record what was dispensed.',
            count: pending,
            actionLabel: 'Dispense now',
            to: '/staff/pharmacy',
            tone: 'urgent',
          });
        }

        const { data: lowStock } = await supabase.rpc('get_low_stock_count', {
          p_clinic_id: clinicId,
          ...(branchId ? { p_branch_id: branchId } : {}),
        } as any);
        const lowCount = Number(lowStock ?? 0);
        if (lowCount > 0) {
          tasks.push({
            id: 'low-stock',
            title: `${lowCount} ${plural(lowCount, 'medicine is', 'medicines are')} running low`,
            hint: 'Tell the clinic to reorder before you run out.',
            count: lowCount,
            actionLabel: 'Check stock',
            to: '/staff/pharmacy',
            tone: 'attention',
          });
        }
      }

      // ── Support: open tickets + follow-up calls due ──
      if (wantsSupport && clinicId) {
        const { count: openTickets } = await supabase
          .from('support_tickets')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', clinicId)
          .in('status', ['open', 'in_progress']);

        if ((openTickets ?? 0) > 0) {
          const n = openTickets as number;
          tasks.push({
            id: 'tickets',
            title: `${n} patient ${plural(n, 'complaint is', 'complaints are')} still open`,
            hint: 'Call the patient back and close the ticket once it is sorted.',
            count: n,
            actionLabel: 'Open support desk',
            to: '/staff/support',
            tone: 'urgent',
          });
        }

        const { count: followUps } = await supabase
          .from('follow_up_schedules')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending')
          .lte('scheduled_date', today);

        if ((followUps ?? 0) > 0) {
          const n = followUps as number;
          tasks.push({
            id: 'follow-ups',
            title: `${n} follow-up ${plural(n, 'call is', 'calls are')} due`,
            hint: 'Ring the patient and book their next visit if needed.',
            count: n,
            actionLabel: 'See follow-ups',
            to: '/staff/support',
            tone: 'attention',
          });
        }
      }

      return tasks;
    },
  });

  return {
    role,
    tasks: query.data ?? [],
    loading: query.isLoading,
    refresh: query.refetch,
  };
};
