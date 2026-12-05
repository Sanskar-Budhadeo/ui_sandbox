import { useClinic } from '@/hooks/useClinic';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { startOfDay, endOfDay } from 'date-fns';

export type CompletenessKey =
  | 'service' | 'invoice' | 'payment' | 'consumable' | 'scan' | 'casesheet'
  | 'vitals' | 'prescription' | 'procedure' | 'treatment_plan' | 'consent' | 'feedback'
  | 'counselling';

export const MANDATORY_KEYS: CompletenessKey[] = [
  'service','invoice','payment','consumable','scan','casesheet',
  'vitals','prescription','procedure','treatment_plan','consent','feedback'
];

export const KEY_LABEL: Record<CompletenessKey, string> = {
  service: 'Service', invoice: 'Invoice', payment: 'Payment', consumable: 'Consumables',
  scan: 'Scan', casesheet: 'Case sheet', vitals: 'Vitals', prescription: 'Rx',
  procedure: 'Procedure', treatment_plan: 'Tx Plan', consent: 'Consent', feedback: 'Feedback',
  counselling: 'Counselling',
};

export interface VisitCompletenessRow {
  appointmentId: string;
  counts: Record<CompletenessKey, number>;
  missing: CompletenessKey[];
  presentCount: number;
  totalCount: number;
}

interface AppointmentLite { id: string; appointment_date: string | null; }

export function useVisitCompleteness(patientId: string, appointments: AppointmentLite[] | undefined) {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const ids = (appointments || []).map(a => a.id).sort().join(',');
  return useQuery({
    queryKey: ['visit-completeness', patientId, clinicId, ids],
    enabled: !!clinicId && !!patientId && !!appointments?.length,
    queryFn: async (): Promise<Record<string, VisitCompletenessRow>> => {
      if (!clinicId) return {};
      const { data: owned, error: ownershipError } = await supabase.from('appointments')
        .select('id, appointment_date').eq('patient_id', patientId).eq('clinic_id', clinicId).eq('clinic_id', clinicId).in('id', (appointments || []).map(a => a.id));
      if (ownershipError) throw ownershipError;
      const scopedAppointments = owned || [];
      const apptIds = scopedAppointments.map(a => a.id);
      if (!apptIds.length) return {};
      const dates = scopedAppointments
        .filter(a => a.appointment_date)
        .map(a => new Date(a.appointment_date as string));
      const dayStart = dates.length ? startOfDay(new Date(Math.min(...dates.map(d => d.getTime())))).toISOString() : undefined;
      const dayEnd = dates.length ? endOfDay(new Date(Math.max(...dates.map(d => d.getTime())))).toISOString() : undefined;

      // Per-appointment fetches
      const [services, consumables, scans, consents, feedback, prescriptions, procedures, treatmentPlans, labOrders, packageUsage] = await Promise.all([
        supabase.from('appointment_services').select('appointment_id').in('appointment_id', apptIds),
        supabase.from('appointment_consumables').select('appointment_id').in('appointment_id', apptIds),
        supabase.from('patient_scan_sessions').select('appointment_id, session_status, completed_at').in('appointment_id', apptIds),
        supabase.from('patient_consents').select('appointment_id').in('appointment_id', apptIds).eq('consent_status', 'signed').not('provider_signature_data', 'is', null),
        supabase.from('appointment_feedback').select('appointment_id').in('appointment_id', apptIds),
        supabase.from('prescriptions').select('appointment_id, patient_id, created_at').eq('clinic_id', clinicId).or(`appointment_id.in.(${apptIds.join(',')}),patient_id.eq.${patientId}`),
        supabase.from('procedure_bookings').select('appointment_id').in('appointment_id', apptIds),
        supabase.from('patient_treatment_plans').select('appointment_id, created_at, start_date').eq('clinic_id', clinicId).or(`appointment_id.in.(${apptIds.join(',')}),patient_id.eq.${patientId}`),
        supabase.from('lab_test_orders').select('appointment_id').in('appointment_id', apptIds),
        supabase.from('package_session_usage').select('appointment_id').in('appointment_id', apptIds),
      ]);

      // Patient-wide date-bucketed fetches (invoices/payments/vitals/casesheets)
      const datedQueries = dayStart && dayEnd ? await Promise.all([
        supabase.from('invoices').select('id, invoice_date').eq('patient_id', patientId).eq('clinic_id', clinicId).gte('invoice_date', dayStart).lte('invoice_date', dayEnd),
        supabase.from('patient_vitals').select('created_at').eq('patient_id', patientId).eq('clinic_id', clinicId).gte('created_at', dayStart).lte('created_at', dayEnd),
        supabase.from('derma_case_sheets').select('visit_date').eq('patient_id', patientId).eq('clinic_id', clinicId).gte('visit_date', dayStart).lte('visit_date', dayEnd),
        supabase.from('consultation_notes').select('created_at').eq('patient_id', patientId).eq('clinic_id', clinicId).gte('created_at', dayStart).lte('created_at', dayEnd),
      ]) : [{ data: [] }, { data: [] }, { data: [] }, { data: [] }];

      const [invoicesRes, vitalsRes, dermaRes, notesRes] = datedQueries as any[];
      const invoiceList = invoicesRes.data || [];
      const invoiceIds = invoiceList.map((i: any) => i.id);
      const paymentsRes = invoiceIds.length
        ? await supabase.from('payments').select('invoice_id').in('invoice_id', invoiceIds)
        : { data: [] as any[] };

      // Bucket by ISO date (yyyy-mm-dd in local TZ)
      const dayKey = (d: string | Date) => {
        const dt = typeof d === 'string' ? new Date(d) : d;
        return `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
      };

      const invoicesByDay: Record<string, string[]> = {};
      invoiceList.forEach((i: any) => {
        const k = dayKey(i.invoice_date);
        (invoicesByDay[k] = invoicesByDay[k] || []).push(i.id);
      });
      const paymentsByInvoice: Record<string, number> = {};
      ((paymentsRes as any).data || []).forEach((p: any) => {
        paymentsByInvoice[p.invoice_id] = (paymentsByInvoice[p.invoice_id] || 0) + 1;
      });
      const countByDay = (rows: any[] | null | undefined, field: string) => {
        const out: Record<string, number> = {};
        (rows || []).forEach(r => { const k = dayKey(r[field]); out[k] = (out[k] || 0) + 1; });
        return out;
      };
      const vitalsByDay = countByDay(vitalsRes.data, 'created_at');
      const dermaByDay = countByDay(dermaRes.data, 'visit_date');
      const notesByDay = countByDay(notesRes.data, 'created_at');

      const tally = (rows: any[] | null | undefined): Record<string, number> => {
        const m: Record<string, number> = {};
        (rows || []).forEach((r: any) => { m[r.appointment_id] = (m[r.appointment_id] || 0) + 1; });
        return m;
      };
      const svcMap = tally(services.data);
      const consMap = tally(consumables.data);
      // Only a finished scan session counts — merely opening the scan screen
      // creates a pending session and must not show the step as complete.
      const scanMap = tally((scans.data || []).filter((r: any) => {
        const status = String(r?.session_status || '').toLowerCase();
        return !!r?.completed_at || ['completed', 'complete', 'analyzed', 'report_ready', 'reported'].includes(status);
      }));
      const consentMap = tally(consents.data);
      const fbMap = tally(feedback.data);
      // Prescriptions: direct appointment_id match + same-day fallback
      const rxMap: Record<string, number> = {};
      const rxByDay: Record<string, number> = {};
      (prescriptions.data || []).forEach((r: any) => {
        if (r.appointment_id && apptIds.includes(r.appointment_id)) {
          rxMap[r.appointment_id] = (rxMap[r.appointment_id] || 0) + 1;
        }
        if (r.created_at) {
          const k = dayKey(r.created_at);
          rxByDay[k] = (rxByDay[k] || 0) + 1;
        }
      });
      const procMap = tally(procedures.data);
      // Treatment plans: direct appointment_id match + same-day fallback (start_date or created_at)
      const tpMap: Record<string, number> = {};
      const tpByDay: Record<string, number> = {};
      (treatmentPlans.data || []).forEach((r: any) => {
        if (r.appointment_id && apptIds.includes(r.appointment_id)) {
          tpMap[r.appointment_id] = (tpMap[r.appointment_id] || 0) + 1;
        }
        const dateField = r.start_date || r.created_at;
        if (dateField) {
          const k = dayKey(dateField);
          tpByDay[k] = (tpByDay[k] || 0) + 1;
        }
      });
      const labMap = tally(labOrders.data); // not mandatory, but exposed
      const pkgMap = tally(packageUsage.data); // appointments redeemed via package

      const out: Record<string, VisitCompletenessRow> = {};
      scopedAppointments.forEach(a => {
        const dk = a.appointment_date ? dayKey(a.appointment_date) : '';
        const dayInvoices = invoicesByDay[dk] || [];
        const dayPayments = dayInvoices.reduce((sum, id) => sum + (paymentsByInvoice[id] || 0), 0);
        const redeemedFromPackage = (pkgMap[a.id] || 0) > 0;
        const counts: Record<CompletenessKey, number> = {
          service: svcMap[a.id] || 0,
          // Package-redeemed visits don't require a separate invoice or payment
          invoice: redeemedFromPackage ? 1 : dayInvoices.length,
          payment: redeemedFromPackage ? 1 : dayPayments,
          consumable: consMap[a.id] || 0,
          scan: scanMap[a.id] || 0,
          casesheet: (dermaByDay[dk] || 0) + (notesByDay[dk] || 0),
          vitals: vitalsByDay[dk] || 0,
          prescription: (rxMap[a.id] || 0) || (dk ? (rxByDay[dk] || 0) : 0),
          procedure: procMap[a.id] || 0,
          treatment_plan: (tpMap[a.id] || 0) || (tpByDay[dk] || 0),
          consent: consentMap[a.id] || 0,
          feedback: fbMap[a.id] || 0,
          counselling: 0,
        };
        const missing = MANDATORY_KEYS.filter(k => (counts[k] || 0) === 0);
        out[a.id] = {
          appointmentId: a.id,
          counts,
          missing,
          presentCount: MANDATORY_KEYS.length - missing.length,
          totalCount: MANDATORY_KEYS.length,
        };
        // Stash optional lab info on the object (non-typed, for tooltip use)
        (out[a.id] as any).labOrders = labMap[a.id] || 0;
      });
      return out;
    },
  });
}
