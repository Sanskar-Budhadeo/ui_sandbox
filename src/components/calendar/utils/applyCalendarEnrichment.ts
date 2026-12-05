import { sessionInstallmentDue, isPackageSession } from './installmentDue';

export interface CalendarEnrichmentRow {
  appointment_id: string;
  invoice_id?: string | null;
  invoice_balance?: number | string | null;
  invoice_paid_any?: boolean | null;
  patient_code?: string | null;
  has_purchased_package?: boolean | null;
  purchased_package?: {
    name?: string | null;
    completed_sessions?: number | null;
    total_sessions?: number | null;
  } | null;
  package_due?: {
    invoice_id: string;
    balance: number | string;
    installments?: any[] | null;
  } | null;
}

/**
 * Applies get_calendar_day_enrichment results to calendar cards:
 * invoices are the source of truth for money (KAN-61), package sessions only
 * show what is due on their own day (KAN-25/41), and the clinic's own patient ID.
 */
export function applyCalendarEnrichment<T extends Record<string, any>>(
  appointments: T[],
  rows: CalendarEnrichmentRow[],
): T[] {
  const byApt = new Map(rows.map((r) => [r.appointment_id, r]));
  appointments.forEach((a: any) => {
    const r = byApt.get(a.id);
    if (!r) return;
    if (r.patient_code) a.patientCode = r.patient_code;

    if (r.has_purchased_package || r.purchased_package) {
      a.hasPurchasedPackage = true;
      if (!a.activePackage && r.purchased_package) {
        a.activePackage = {
          name: r.purchased_package.name || 'Package',
          completedSessions: Number(r.purchased_package.completed_sessions || 0),
          totalSessions: Number(r.purchased_package.total_sessions || 0),
        };
      }
    }

    if (r.invoice_id) {
      if (!a.invoiceId) {
        a.invoiceId = r.invoice_id;
        a.invoice_id = r.invoice_id;
      }
      if (String(a.paymentStatus) !== 'package_covered') {
        const bal = Number(r.invoice_balance || 0);
        if (bal <= 0.5) a.paymentStatus = 'paid';
        else if (r.invoice_paid_any) a.paymentStatus = 'partial';
      }
    }

    const d = r.package_due;
    if (!d || !isPackageSession(a)) return;
    const visitDay = a.startTime
      ? new Date(a.startTime).toLocaleDateString('en-CA')
      : new Date().toLocaleDateString('en-CA');
    const inst = d.installments;
    const bal = inst && inst.length ? sessionInstallmentDue(inst, visitDay).amount : Number(d.balance || 0);
    if (bal <= 0.5) return; // nothing due for this session — stays "Paid (Package)"
    a.packageDueInvoiceId = d.invoice_id;
    a.packageBalanceDue = bal;
    a.paymentStatus = 'partial';
  });
  return appointments;
}
