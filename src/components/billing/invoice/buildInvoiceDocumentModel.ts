/**
 * buildInvoiceDocumentModel — maps any invoice row shape used across the app
 * (billing sheet, POS, calendar, edge function payloads) into the single
 * `InvoiceDocumentModel` consumed by `renderInvoiceHtml`.
 *
 * All self-healing math lives here so preview / print / PDF / email can never
 * disagree about a number.
 */
import { format } from 'date-fns';
import type { InvoiceDocumentModel, InvoiceDocLineItem, InvoiceDocPayment } from './invoiceDocument';
import { hasStoredInvoiceAmount } from '@/lib/billing/invoiceSettlement';
import { documentDateTime } from './documentDateTime';

export const DEFAULT_INVOICE_TERMS =
  'Refunds & cancellations: as per clinic policy communicated at the time of booking. ' +
  'Consumables and completed services are non-refundable. Please retain this invoice for any claim.';

const num = (v: any) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const round2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

const safeDate = (value: any, pattern = 'dd MMM yyyy'): string | null => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return format(d, pattern);
};

const ageFromBirthDate = (birthDate: any): number | null => {
  if (!birthDate) return null;
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return null;
  const diff = Date.now() - d.getTime();
  const years = Math.floor(diff / (365.25 * 24 * 3600 * 1000));
  // A derived age of 0 almost always means the DOB was defaulted to the
  // registration date rather than a genuine infant — printing "0 yrs" on a tax
  // invoice is worse than printing nothing, so treat it as unknown.
  return years >= 1 && years < 130 ? years : null;
};


export interface BuildInvoiceModelInput {
  invoice: any;
  items?: any[];
  payments?: any[];
  clinic?: {
    name?: string | null;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    gstin?: string | null;
    state?: string | null;
    logoUrl?: string | null;
  };
  patient?: {
    full_name?: string | null;
    phone?: string | null;
    email?: string | null;
    age?: number | null;
    gender?: string | null;
    birth_date?: string | null;
    gid?: string | null;
    id?: string | null;
    address?: string | null;
  } | null;
  doctorName?: string | null;
  soldByName?: string | null;
  generatedBy?: string | null;
  serviceDate?: string | null;
  terms?: string | null;
}

export const buildInvoiceDocumentModel = ({
  invoice,
  items,
  payments,
  clinic,
  patient,
  doctorName,
  soldByName,
  generatedBy,
  serviceDate,
  terms,
}: BuildInvoiceModelInput): InvoiceDocumentModel => {
  const rawItems: any[] = items || invoice?.invoice_items || invoice?.items || [];
  const rawPayments: any[] = (payments || invoice?.payments || []).filter(
    (p: any) => (p?.status || 'completed') !== 'cancelled',
  );

  const docItems: InvoiceDocLineItem[] = rawItems.map((it: any) => {
    const qty = num(it.quantity) || 1;
    const unitPrice = num(it.unit_price);
    const gross = unitPrice * qty;
    const discountAmount = num(it.discount_amount) || gross * (num(it.discount_percent) / 100);
    const taxPercent = num(it.tax_percent);
    const taxable = Math.max(gross - discountAmount, 0);
    const taxAmount = it.tax_amount !== undefined && it.tax_amount !== null
      ? num(it.tax_amount)
      : taxable * (taxPercent / 100);
    const totalAmount = num(it.total_amount) || taxable + taxAmount;
    return {
      name: it.item_name || it.name || 'Item',
      description: it.item_description || null,
      sacCode: it.hsn_code || it.sac_code || null,
      quantity: qty,
      unitPrice,
      discountAmount,
      taxPercent,
      taxAmount,
      totalAmount,
      soldByName: it.sold_by_name || it.sold_by_user?.full_name || null,
    };
  });

  // ── Totals ──
  // Once an invoice has a persisted total, that header is the financial source
  // of truth. A negotiated final amount/reverse-GST settlement intentionally
  // differs from the original line totals; recomputing from those lines would
  // resurrect the pre-settlement amount in preview, print and PDF.
  const computedSubtotal = docItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const computedItemDiscount = docItems.reduce((s, i) => s + i.discountAmount, 0);
  const computedTax = docItems.reduce((s, i) => s + i.taxAmount, 0);
  const computedTotal = docItems.reduce((s, i) => s + i.totalAmount, 0);

  const storedTotal = num(invoice?.total_amount);
  const useComputed = !hasStoredInvoiceAmount(invoice?.total_amount);

  const storedSubtotal = num(invoice?.subtotal);
  const storedTaxable = num(invoice?.taxable_amount);
  const subtotal = storedSubtotal > 0 ? storedSubtotal : computedSubtotal;
  const total = useComputed ? computedTotal : storedTotal;
  const tax = hasStoredInvoiceAmount(invoice?.tax_amount) ? num(invoice.tax_amount) : computedTax;
  const headerDiscount = storedTaxable > 0
    ? Math.max(subtotal - storedTaxable, 0)
    : Math.max(subtotal + tax - total, 0);
  const discount = !useComputed
    ? headerDiscount
    : Math.max(num(invoice?.discount_amount), computedItemDiscount);
  const isInterstate = !!invoice?.is_interstate;

  const taxableValue = storedTaxable > 0 ? storedTaxable : Math.max(subtotal - discount, 0);
  const igst = isInterstate ? (useComputed ? tax : num(invoice?.igst_total) || tax) : 0;
  const cgst = isInterstate ? 0 : (useComputed ? tax / 2 : (invoice?.cgst_total != null ? num(invoice.cgst_total) : tax / 2));
  const sgst = isInterstate ? 0 : (useComputed ? tax / 2 : (invoice?.sgst_total != null ? num(invoice.sgst_total) : tax / 2));

  // Weighted GST rate for the "@ x%" labels — derived from the actual lines so
  // mixed-rate invoices still show a truthful headline percentage.
  const taxBase = docItems.reduce((s, i) => s + Math.max(i.unitPrice * i.quantity - i.discountAmount, 0), 0);
  const distinctRates = Array.from(new Set(docItems.filter(i => i.taxPercent > 0).map(i => i.taxPercent)));
  const headerGstAmount = round2(cgst + sgst + igst);
  const gstPercent = distinctRates.length === 1
    ? distinctRates[0]
    : taxBase > 0
      ? Math.round(((cgst + sgst + igst) / taxBase) * 10000) / 100
      : num(invoice?.tax_percent) ||
        // No line items to derive from: reverse the rate out of the header
        // taxable value so "CGST @ 0% ₹15.00" can never be printed.
        (taxableValue > 0 && headerGstAmount > 0
          ? Math.round((headerGstAmount / taxableValue) * 10000) / 100
          : 0);

  // Self-heal: an invoice header may carry a total with no persisted line items
  // (auto-invoice created before services were attached, then settled at POS).
  // Reconstruct a single display line from the header so the document always
  // shows what was billed instead of "No line items on this invoice".
  const reconstructedFromHeader = docItems.length === 0 && total > 0;
  if (reconstructedFromHeader) {
    docItems.push({
      name: invoice?.service_name || invoice?.appointment_type || 'Services rendered',
      description: 'Reconstructed from invoice totals — itemised breakdown not recorded',
      sacCode: null,
      quantity: 1,
      unitPrice: round2(taxableValue || total),
      discountAmount: 0,
      taxPercent: gstPercent || 0,
      taxAmount: headerGstAmount,
      totalAmount: round2(total),
    });
  }


  const docPayments: InvoiceDocPayment[] = rawPayments.map((p: any) => ({
    method: p.payment_method || p.method || 'other',
    amount: num(p.amount),
    reference: p.payment_reference || p.reference || (p.card_last_four ? `XX${p.card_last_four}` : null),
    paidAt: documentDateTime(p.payment_date || p.paid_at, p.created_at),
  }));

  const paidFromLedger = docPayments.reduce((s, p) => s + p.amount, 0);
  // The caller may only hand us the payment split just collected (supplementary
  // payment), while the invoice row already carries the cumulative paid amount.
  // Always take the larger of the two so the printed invoice never understates
  // what the patient has already paid.
  const paid = Math.max(paidFromLedger, num(invoice?.paid_amount));
  const rawResidual = Math.max(round2(total - paid), 0);
  const toleranceApplied = rawResidual > 0 && rawResidual <= 1;
  const balance = toleranceApplied ? 0 : rawResidual;

  // ── Totals audit trail ──
  let cumulative = 0;
  const auditCollections = docPayments.map((p, i) => {
    cumulative = round2(cumulative + p.amount);
    return {
      label: p.reference ? `Ref ${p.reference}` : `Payment ${i + 1}`,
      method: p.method,
      date: p.paidAt,
      amount: p.amount,
      cumulative,
    };
  });
  // The invoice row can carry a cumulative paid amount larger than the ledger
  // handed to us (e.g. only the latest split was passed in) — surface the gap
  // rather than silently under-reporting collections.
  const ledgerGap = round2(paid - paidFromLedger);
  if (ledgerGap > 0.01) {
    cumulative = round2(cumulative + ledgerGap);
    auditCollections.push({
      label: 'Earlier collections (recorded on invoice)',
      method: null,
      date: null,
      amount: ledgerGap,
      cumulative,
    });
  }

  const gstAmount = round2(cgst + sgst + igst);
  const effectiveLineTotal = reconstructedFromHeader ? round2(total) : round2(computedTotal);
  const audit = {
    lineItemsTotal: effectiveLineTotal,
    settledTotal: round2(total),
    settlementDelta: round2(total - effectiveLineTotal),
    collections: auditCollections,
    totalCollected: round2(paid),
    taxableValue: round2(taxableValue),
    gstPercent: gstPercent || 0,
    gstAmount,
    isInterstate,
    cgst: round2(cgst),
    sgst: round2(sgst),
    igst: round2(igst),
    residual: rawResidual,
    toleranceApplied,
    balance,
    note: reconstructedFromHeader
      ? 'No itemised lines were recorded against this invoice; the single line shown was reconstructed from the stored invoice totals.'
      : toleranceApplied
        ? 'Balance snapped to nil under the ₹1 GST rounding tolerance; the settled total and GST above were re-derived from the cumulative amount collected.'
        : Math.abs(round2(total - computedTotal)) >= 0.01
          ? 'Settled total was agreed with the patient; GST shown is reverse-computed from that settled amount.'
          : null,
  };


  const rawAge = Number(patient?.age);
  const age = Number.isFinite(rawAge) && rawAge >= 1
    ? rawAge
    : ageFromBirthDate(patient?.birth_date);
  // KAN-28: show the clinic's own patient code first, never a cut-off internal id.
  const patientId = (patient as any)?.patientId || (patient as any)?.clinic_patient_code || patient?.gid || null;


  return {
    clinic: {
      name: clinic?.name || 'Medikno Clinic',
      address: clinic?.address || null,
      phone: clinic?.phone || null,
      email: clinic?.email || null,
      gstin: clinic?.gstin || null,
      state: clinic?.state || null,
      logoUrl: clinic?.logoUrl || null,
    },
    invoice: {
      number: invoice?.invoice_number || '—',
      date: documentDateTime(invoice?.invoice_date, invoice?.created_at) || '—',
      serviceDate: serviceDate || safeDate(invoice?.service_date || invoice?.invoice_date),
      status: invoice?.status || 'draft',
      notes: invoice?.notes || null,
      terms: terms || DEFAULT_INVOICE_TERMS,
      generatedBy: generatedBy || null,
    },
    patient: {
      name: patient?.full_name || invoice?.patient?.full_name || 'Patient',
      patientId,
      phone: patient?.phone || invoice?.patient?.phone || null,
      email: patient?.email || invoice?.patient?.email || null,
      age: age ?? null,
      gender: patient?.gender || null,
      address: patient?.address || null,
    },
    doctorName: doctorName || (invoice?.doctor?.full_name ? `Dr. ${invoice.doctor.full_name}` : null),
    soldByName: soldByName || invoice?.sold_by_name || (invoice?.sold_by_user?.full_name ? invoice.sold_by_user.full_name : null),
    items: docItems,
    totals: {
      subtotal,
      discount,
      taxableValue,
      isInterstate,
      gstPercent: gstPercent || 0,
      cgst,
      sgst,
      igst,
      total,
      paid,
      balance,
    },
    payments: docPayments,
    audit,

  };
};
