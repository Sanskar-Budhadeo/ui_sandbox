import { useClinic } from '@/hooks/useClinic';
/**
 * useInvoiceDocument — assembles the ONE `InvoiceDocumentModel` used by every
 * invoice surface. Fetches the pieces the callers usually don't carry
 * (patient age/gender/ID, doctor, receptionist who generated it, payment
 * ledger with references, clinic-configured refund terms).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { buildInvoiceDocumentModel } from '@/components/billing/invoice/buildInvoiceDocumentModel';
import type { InvoiceDocumentModel } from '@/components/billing/invoice/invoiceDocument';
import { reconcileInvoiceById } from '@/components/billing/reconcileInvoice';

interface ClinicHeader {
  name?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  state?: string | null;
  logoUrl?: string | null;
}

interface Options {
  /** Raw invoice row (must contain id; items/payments optional). */
  invoice: any;
  clinic?: ClinicHeader;
  /** Fallbacks when the row already carries them. */
  items?: any[];
  payments?: any[];
  /**
   * Self-heal the stored totals (snap phantom residuals, fix payment status)
   * before building the model, so preview / print / PDF all read the same
   * reconciled numbers. Defaults to true.
   */
  reconcile?: boolean;
}

export const useInvoiceDocument = ({ invoice, clinic, items, payments, reconcile = true }: Options) => {
  const { clinic: activeClinic } = useClinic();
  const [extra, setExtra] = useState<{
    patient?: any;
    doctorName?: string | null;
    soldByName?: string | null;
    soldByNames?: Record<string, string>;
    generatedBy?: string | null;
    terms?: string | null;
    payments?: any[];
    items?: any[];
    clinic?: ClinicHeader;
    invoiceRow?: any;
    serviceDate?: string | null;
  }>({});
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const invoiceId = invoice?.id;

  useEffect(() => {
    setExtra({});
    if (!invoiceId) return;
    let active = true;
    setLoading(true);

    (async () => {
      const next: typeof extra = {};

      // Repair stale totals BEFORE reading them, so every surface renders the
      // reconciled settled total / GST / zero balance.
      if (reconcile) {
        await reconcileInvoiceById(invoiceId, activeClinic?.id, 'invoice_document').catch(() => null);
      }

      // Freshly reconciled financial header — authoritative over the caller's row.
      const { data: totalsRow } = await supabase
        .from('invoices')
        .select('id, invoice_number, invoice_date, created_at, status, payment_status, subtotal, discount_amount, taxable_amount, tax_amount, cgst_total, sgst_total, igst_total, is_interstate, total_amount, paid_amount, balance_amount')
        .eq('id', invoiceId)
        .eq('clinic_id', activeClinic?.id || invoice?.clinic_id || '00000000-0000-0000-0000-000000000000')
        .maybeSingle();
      if (totalsRow) next.invoiceRow = totalsRow;

      // Full invoice row — we need created_by / doctor_id / patient_id / clinic_id / sold_by_user_id
      const { data: row } = await supabase
        .from('invoices')
        .select('id, clinic_id, patient_id, doctor_id, created_by, token_id, notes, sold_by_user_id')
        .eq('id', invoiceId)
        .eq('clinic_id', activeClinic?.id || invoice?.clinic_id || '00000000-0000-0000-0000-000000000000')
        .maybeSingle();

      if (!row) { if (active) setLoading(false); return; }
      const patientId = row?.patient_id || invoice?.patient_id;
      const doctorId = row?.doctor_id || invoice?.doctor_id;
      const clinicId = row?.clinic_id || invoice?.clinic_id;

      const [patientRes, doctorRes, staffRes, settingsRes, payRes, itemRes, clinicRes] = await Promise.all([
        patientId
          ? supabase.from('profiles').select('id, full_name, phone, email, age, gender, birth_date, gid').eq('id', patientId).maybeSingle()
          : Promise.resolve({ data: null } as any),
        doctorId
          ? (async () => {
              // Check if doctorId is already a profile id
              const { data: p } = await supabase.from('profiles').select('full_name').eq('id', doctorId).maybeSingle();
              if (p?.full_name) return { data: p };
              // Otherwise look up via doctor_profiles user_id
              const { data: dp } = await supabase.from('doctor_profiles').select('user_id').eq('id', doctorId).maybeSingle();
              if (dp?.user_id) {
                return supabase.from('profiles').select('full_name').eq('id', dp.user_id).maybeSingle();
              }
              return { data: null };
            })()
          : Promise.resolve({ data: null } as any),
        row?.created_by
          ? supabase.from('profiles').select('full_name').eq('id', row.created_by).maybeSingle()
          : Promise.resolve({ data: null } as any),
        clinicId
          ? supabase.from('invoice_settings' as any).select('invoice_terms').eq('clinic_id', clinicId).maybeSingle()
          : Promise.resolve({ data: null } as any),
        (payments && payments.length)
          ? Promise.resolve({ data: payments } as any)
          : supabase.from('payments')
              .select('payment_method, amount, status, payment_date, payment_reference, card_last_four, created_at')
              .eq('invoice_id', invoiceId).eq('clinic_id', clinicId).neq('status', 'cancelled').order('created_at', { ascending: true }),
        (items && items.length) || (invoice?.invoice_items?.length) || (invoice?.items?.length)
          ? Promise.resolve({ data: null } as any)
          : supabase.from('invoice_items').select('*, invoices!inner(clinic_id)').eq('invoices.clinic_id', clinicId).eq('invoice_id', invoiceId).order('created_at', { ascending: true }),
        clinicId
          ? supabase.from('clinics').select('clinic_name, address, gstin, state_code, clinic_logo_url, phone, email, settings').eq('id', clinicId).maybeSingle()
          : Promise.resolve({ data: null } as any),
      ]);

      // Resolve sold_by if available on the invoice header or any line item
      const candidateItems = (items && items.length) ? items : (invoice?.invoice_items || invoice?.items || itemRes?.data || []);
      const soldById = (row as any)?.sold_by_user_id || invoice?.sold_by_user_id || candidateItems.find((it: any) => it.sold_by)?.sold_by;
      // Resolve the header seller and every line's seller in one read, so the
      // screen, print and PDF all show who sold each item.
      const sellerIds = Array.from(new Set([soldById, ...candidateItems.map((it: any) => it.sold_by)].filter(Boolean))) as string[];
      if (sellerIds.length) {
        const { data: sellers } = await supabase.from('profiles').select('id, full_name').in('id', sellerIds);
        const names: Record<string, string> = {};
        (sellers || []).forEach((p: any) => { if (p?.full_name) names[p.id] = p.full_name; });
        next.soldByNames = names;
        next.soldByName = soldById ? names[soldById] || null : null;
      }

      // KAN-28: show the clinic's human patient code, never the internal UUID.
      let clinicCode: string | null = null;
      if (patientId && clinicId) {
        const { data: rel } = await supabase
          .from('clinic_patient_relationships')
          .select('patient_code, clinic_patient_id')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .limit(1).maybeSingle();
        clinicCode = (rel as any)?.clinic_patient_id || (rel as any)?.patient_code || null;
      }
      next.patient = patientRes?.data
        ? { ...patientRes.data, patientId: clinicCode || patientRes.data.gid || null }
        : null;
      next.doctorName = doctorRes?.data?.full_name ? `Dr. ${doctorRes.data.full_name.replace(/^Dr\.?\s*/i, '')}` : null;
      next.serviceDate = (row as any)?.service_date || (invoice as any)?.service_date || (row as any)?.invoice_date || (invoice as any)?.invoice_date || null;
      next.generatedBy = (staffRes?.data as any)?.full_name || null;
      next.terms = (settingsRes?.data as any)?.invoice_terms || null;
      if (payRes?.data) next.payments = payRes.data as any[];
      if (itemRes?.data) next.items = itemRes.data as any[];
      const c: any = clinicRes?.data;
      if (c) {
        next.clinic = {
          name: c.clinic_name,
          address: c.address,
          gstin: c.gstin,
          state: c.state_code,
          logoUrl: c.settings?.invoice_show_logo === false ? null : c.clinic_logo_url,
          phone: c.phone,
          email: c.email,
        };
      }

      if (active) {
        setExtra(next);
        setLoading(false);
      }
    })().catch(() => { if (active) setLoading(false); });

    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceId, refreshKey, activeClinic?.id]);

  /**
   * Force a reconciliation and re-read, then resolve. Callers await this right
   * before printing / exporting so the PDF is regenerated from settled values.
   */
  const reconcileNow = useCallback(async () => {
    if (!invoiceId) return;
    await reconcileInvoiceById(invoiceId, activeClinic?.id, 'invoice_export').catch(() => null);
    setRefreshKey((k) => k + 1);
    // Let the refetch effect land before the caller renders the document.
    await new Promise((r) => setTimeout(r, 350));
  }, [invoiceId, activeClinic?.id]);

  const model: InvoiceDocumentModel = useMemo(
    () =>
      buildInvoiceDocumentModel({
        invoice: extra.invoiceRow ? { ...invoice, ...extra.invoiceRow } : invoice,
        items: withSellerNames(items || invoice?.invoice_items || invoice?.items || extra.items, extra.soldByNames),
        payments: extra.payments || payments || invoice?.payments,
        clinic: {
          ...(extra.clinic || {}),
          ...Object.fromEntries(Object.entries(clinic || {}).filter(([, v]) => v != null && v !== '')),
          ...(extra.clinic?.logoUrl === null ? { logoUrl: null } : {}),
        },
        patient: extra.patient || invoice?.patient,
        doctorName: extra.doctorName,
        soldByName: extra.soldByName,
        generatedBy: extra.generatedBy,
        terms: extra.terms,
      }),
    [invoice, items, payments, clinic, extra],
  );

  return { model, loading, reconcileNow };
};

/** Attach resolved seller names to lines that only carry a sold_by user ID. */
function withSellerNames(list: any[] | undefined, names?: Record<string, string>) {
  if (!list || !names) return list;
  return list.map((it: any) =>
    it?.sold_by && !it.sold_by_name && names[it.sold_by] ? { ...it, sold_by_name: names[it.sold_by] } : it,
  );
}
