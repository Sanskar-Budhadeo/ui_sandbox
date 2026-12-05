/**
 * Dual GSTIN Billing Engine
 * Handles Option A (Same GSTIN: single invoice) and Option B (Different GSTIN: linked invoices).
 * Keeps pharmacy bank details server-side while giving the frontend clean split totals and cross-linking.
 */
import { supabase } from '@/integrations/supabase/client';
import { BillingLineItem, InvoiceTotals } from '@/components/billing/core/types';

export interface EntitySplitResult {
  hasClinical: boolean;
  hasPharmacy: boolean;
  clinicalItems: BillingLineItem[];
  pharmacyItems: BillingLineItem[];
  clinicalTotals: {
    subtotal: number;
    taxableAmount: number;
    taxAmount: number;
    cgst: number;
    sgst: number;
    igst: number;
    total: number;
  };
  pharmacyTotals: {
    subtotal: number;
    taxableAmount: number;
    taxAmount: number;
    cgst: number;
    sgst: number;
    igst: number;
    total: number;
  };
}

export function isPharmacyItemType(itemType: string): boolean {
  const norm = String(itemType || '').toLowerCase().trim();
  return norm === 'product' || norm === 'medicine' || norm === 'consumable';
}

export function splitItemsByEntity(
  items: BillingLineItem[],
  discountPercent = 0,
  isInterstate = false
): EntitySplitResult {
  const clinicalItems: BillingLineItem[] = [];
  const pharmacyItems: BillingLineItem[] = [];

  for (const item of items) {
    if (isPharmacyItemType(item.item_type)) {
      pharmacyItems.push(item);
    } else {
      clinicalItems.push(item);
    }
  }

  const calc = (list: BillingLineItem[]) => {
    let subtotal = 0;
    let taxAmount = 0;
    let cgst = 0;
    let sgst = 0;
    let igst = 0;
    let total = 0;

    for (const item of list) {
      const lineSub = (Number(item.unit_price) || 0) * (Number(item.quantity) || 1);
      const lineDisc = lineSub * ((Number(item.discount_percent) || 0) / 100);
      const afterDisc = lineSub - lineDisc;
      const rate = Number(item.tax_percent) || 0;
      const lineTax = afterDisc * (rate / 100);

      subtotal += lineSub;
      taxAmount += lineTax;
      if (isInterstate) {
        igst += lineTax;
      } else {
        cgst += lineTax / 2;
        sgst += lineTax / 2;
      }
      total += afterDisc + lineTax;
    }

    // Apply header discount if present
    if (discountPercent > 0 && total > 0) {
      const disc = total * (discountPercent / 100);
      total = Math.max(0, total - disc);
    }

    const round2 = (n: number) => Math.round(n * 100) / 100;
    return {
      subtotal: round2(subtotal),
      taxableAmount: round2(Math.max(0, total - taxAmount)),
      taxAmount: round2(taxAmount),
      cgst: round2(cgst),
      sgst: round2(sgst),
      igst: round2(igst),
      total: round2(total),
    };
  };

  return {
    hasClinical: clinicalItems.length > 0,
    hasPharmacy: pharmacyItems.length > 0,
    clinicalItems,
    pharmacyItems,
    clinicalTotals: calc(clinicalItems),
    pharmacyTotals: calc(pharmacyItems),
  };
}

export function allocatePaymentAcrossSplitInvoices(
  totalPayment: number,
  clinicalTotal: number,
  pharmacyTotal: number
): { clinicalPaid: number; pharmacyPaid: number } {
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const pay = Math.max(0, round2(totalPayment));
  const cTot = Math.max(0, round2(clinicalTotal));
  const pTot = Math.max(0, round2(pharmacyTotal));

  // Priority: clinical bill first, then remaining to pharmacy bill
  const clinicalPaid = Math.min(cTot, pay);
  const remaining = Math.max(0, pay - clinicalPaid);
  const pharmacyPaid = Math.min(pTot, remaining);

  return {
    clinicalPaid: round2(clinicalPaid),
    pharmacyPaid: round2(pharmacyPaid),
  };
}

export interface DualGstinCreateInput {
  clinicId: string;
  patientId: string;
  branchId?: string | null;
  tokenId?: string | null;
  doctorId?: string | null;
  invoiceDate?: string;
  items: any[];
  payments?: any[];
  notes?: string | null;
  discountPercent?: number;
  customerStateCode?: string | null;
  isInterstate?: boolean;
  /** Complete checkout header, including discounts, benefits and clinical links. */
  invoicePayload?: Record<string, unknown>;
}

export interface DualGstinCreateResult {
  mode: 'single_clinical' | 'single_pharmacy' | 'split';
  invoice_id?: string;
  invoice_number?: string;
  billing_entity?: string;
  total_amount?: number;
  paid_amount?: number;
  status?: string;
  invoice?: {
    id: string;
    invoice_number: string;
    total_amount: number;
    paid_amount: number;
    status: string;
    [key: string]: unknown;
  };
  clinical_invoice?: {
    id: string;
    invoice_number: string;
    total_amount: number;
    paid_amount: number;
    status: string;
    seller_name: string;
    seller_gstin: string;
    financial_account_id?: string;
  };
  pharmacy_invoice?: {
    id: string;
    invoice_number: string;
    total_amount: number;
    paid_amount: number;
    status: string;
    seller_name: string;
    seller_gstin: string;
    drug_license_number?: string;
    financial_account_id?: string;
  };
  linked?: boolean;
}

export async function createDualGstinInvoices(
  input: DualGstinCreateInput
): Promise<DualGstinCreateResult> {
  const { data, error } = input.invoicePayload
    ? await supabase.rpc('create_checkout_invoice_with_benefits', {
        _invoice: input.invoicePayload as any,
        _items: input.items,
        _payments: input.payments || [],
      })
    : await supabase.rpc('create_dual_gstin_invoices', {
    _clinic_id: input.clinicId,
    _patient_id: input.patientId,
    _branch_id: input.branchId || null,
    _token_id: input.tokenId || null,
    _doctor_id: input.doctorId || null,
    _invoice_date: input.invoiceDate || new Date().toISOString().split('T')[0],
    _items: input.items,
    _payments: input.payments || [],
    _notes: input.notes || null,
    _discount_percent: input.discountPercent || 0,
    _customer_state_code: input.customerStateCode || null,
    _is_interstate: input.isInterstate || false,
  });

  if (error) {
    console.error('Failed to create dual GSTIN invoices:', error);
    throw error;
  }

  if (!data || typeof data !== 'object' || Array.isArray(data) || !('mode' in data)) {
    throw new Error('Billing result could not be confirmed. Refresh the invoice list before trying again.');
  }
  return data as unknown as DualGstinCreateResult;
}
