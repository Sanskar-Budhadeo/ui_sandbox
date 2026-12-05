import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ rpc: vi.fn(), stock: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: {
  rpc: state.rpc,
  from: () => {
    const q: any = new Proxy({}, { get: (_, key) => key === 'then'
      ? (resolve: any) => Promise.resolve({ data: [], error: null }).then(resolve)
      : () => q });
    return q;
  },
} }));
vi.mock('@/components/billing/invoice/normalizeInvoiceItems', () => ({
  normalizeInvoiceItems: async (items: unknown[]) => items,
  zeroPricedItemNames: () => [],
}));
vi.mock('@/components/billing/core/deductInvoiceStock', () => ({ deductInvoiceStock: state.stock }));
vi.mock('@/components/billing/settlementAudit', () => ({ logSettlementAudit: vi.fn() }));
import { usePaymentProcessor } from '@/components/billing/core/usePaymentProcessor';
import { createDualGstinInvoices } from '@/lib/billing/dualGstinBilling';

const clinicId = '11111111-1111-4111-8111-111111111111';
const patientId = '22222222-2222-4222-8222-222222222222';
const linkedId = '33333333-3333-4333-8333-333333333333';
const totals = { subtotal: 1000, totalDiscount: 100, taxableAmount: 900, taxAmount: 0,
  cgst: 0, sgst: 0, igst: 0, total: 900, isInterstate: false } as any;
const item = (type = 'product', amount = 1000) => ({ item_type: type, item_name: 'Cream',
  unit_price: amount, quantity: 1, total_amount: amount } as any);
const invoice = { id: 'saved-invoice', invoice_number: 'CREAM-0042', total_amount: 900,
  paid_amount: 900, status: 'paid' };

beforeEach(() => {
  state.rpc.mockReset(); state.stock.mockReset();
  state.stock.mockResolvedValue(undefined);
  state.rpc.mockImplementation(async (name: string) => ({ error: null, data:
    name === 'next_invoice_number' ? 'CREAM-0042'
      : name === 'create_checkout_invoice_with_benefits'
        ? { mode: 'single_clinical', ...invoice, invoice_id: invoice.id, invoice }
        : invoice }));
});

async function checkout(type = 'product', extra: Record<string, unknown> = {}, paid = 900) {
  const h = renderHook(() => usePaymentProcessor({ totalAmount: 900 }));
  act(() => h.result.current.setInitialAmount(paid));
  let result: any;
  await act(async () => { result = await h.result.current.createInvoiceWithPayment({
    clinicId, patientId, totals, discountPercent: 10, itemPayloads: [item(type)], ...extra,
  }); });
  return result;
}

describe('product checkout settlement regression', () => {
  it('includes a voucher chosen at submit time without waiting for a React state update', async () => {
    await checkout('product', { voucherId: linkedId, paymentSplits: [{ method: 'card', amount: 700 }, { method: 'voucher', amount: 200 }] });
    expect(state.rpc).toHaveBeenCalledWith('create_checkout_invoice_with_benefits', expect.objectContaining({
      _payments: [expect.objectContaining({ amount: 700, payment_method: 'card' }),
        expect.objectContaining({ amount: 200, payment_method: 'voucher', voucher_id: linkedId })],
      _invoice: expect.objectContaining({ paid_amount: 900, total_amount: 900 }),
    }));
  });
  it.each(['product', 'medicine', 'consumable'])('keeps the ₹900 discounted total for a ₹1000 %s bill', async type => {
    const result = await checkout(type);
    expect(state.rpc).toHaveBeenCalledWith('create_checkout_invoice_with_benefits', expect.objectContaining({
      _invoice: expect.objectContaining({ subtotal: 1000, discount_amount: 100, total_amount: 900, paid_amount: 900 }),
    }));
    expect(result.invoice.total_amount - result.invoice.paid_amount).toBe(0);
    expect(result.status).toBe('paid');
    expect(state.rpc).not.toHaveBeenCalledWith('create_dual_gstin_invoices', expect.anything());
  });

  it('preserves the coupon ID and ₹100 coupon reduction', async () => {
    await checkout('medicine', { couponId: linkedId, couponDiscountAmount: 100 });
    expect(state.rpc).toHaveBeenCalledWith('create_checkout_invoice_with_benefits', expect.objectContaining({
      _invoice: expect.objectContaining({ coupon_id: linkedId, coupon_discount_amount: 100 }),
    }));
  });

  it('preserves the selected series number and clinical links', async () => {
    await checkout('product', { invoiceSeriesId: linkedId, sessionId: linkedId, caseSheetId: linkedId, invoiceDate: '2026-11-21',
      therapistId: linkedId, referralSourceId: linkedId, createdBy: linkedId });
    expect(state.rpc).toHaveBeenCalledWith('create_checkout_invoice_with_benefits', expect.objectContaining({
      _invoice: expect.objectContaining({ invoice_series_id: linkedId, invoice_number: 'CREAM-0042',
        session_id: linkedId, case_sheet_id: linkedId, therapist_id: linkedId, referral_source_id: linkedId, created_by: linkedId, invoice_date: '2026-11-21' }),
    }));
  });

  it('keeps the voucher identity on the ₹900 payment inside checkout', async () => {
    const h = renderHook(() => usePaymentProcessor({ totalAmount: 900 }));
    act(() => h.result.current.addPaymentMethod('voucher'));
    await act(async () => { await h.result.current.createInvoiceWithPayment({
      clinicId, patientId, totals, discountPercent: 10, itemPayloads: [item('medicine')], voucherId: linkedId,
    }); });
    expect(state.rpc).toHaveBeenCalledWith('create_checkout_invoice_with_benefits', expect.objectContaining({
      _payments: [expect.objectContaining({ payment_method: 'voucher', voucher_id: linkedId, amount: 900 })],
    }));
  });

  it('keeps wallet payments in the benefits transaction', async () => {
    const h = renderHook(() => usePaymentProcessor({ totalAmount: 900 }));
    act(() => h.result.current.addPaymentMethod('wallet'));
    await act(async () => { await h.result.current.createInvoiceWithPayment({
      clinicId, patientId, totals, discountPercent: 10, itemPayloads: [item('product')],
    }); });
    expect(state.rpc).toHaveBeenCalledWith('create_checkout_invoice_with_benefits', expect.objectContaining({
      _payments: [expect.objectContaining({ payment_method: 'wallet', amount: 900 })],
    }));
  });

  it('returns partial when the clinical bill is paid but pharmacy is not', async () => {
    const clinical = { ...invoice, id: 'clinical', total_amount: 540, paid_amount: 540 };
    const pharmacy = { ...invoice, id: 'pharmacy', total_amount: 360, paid_amount: 260, status: 'partially_paid' };
    state.rpc.mockResolvedValue({ error: null, data: { mode: 'split', clinical_invoice: clinical,
      pharmacy_invoice: pharmacy, status: 'partially_paid' } });
    const result = await checkout('product', { itemPayloads: [item('service', 600), item('product', 400)] }, 800);
    expect(result.status).toBe('partially_paid');
    expect(result.invoice.paid_amount).toBe(540);
    expect(result.pharmacyInvoice.paid_amount).toBe(260);
    expect(state.stock).toHaveBeenCalledTimes(1);
    expect(state.stock).toHaveBeenCalledWith('clinical', clinicId, 'CREAM-0042', undefined);
  });

  it('returns paid and deducts each invoice stock when both split bills are paid', async () => {
    state.rpc.mockResolvedValue({ error: null, data: { mode: 'split', status: 'paid',
      clinical_invoice: { ...invoice, id: 'clinical', total_amount: 540, paid_amount: 540 },
      pharmacy_invoice: { ...invoice, id: 'pharmacy', total_amount: 360, paid_amount: 360 } } });
    const result = await checkout();
    expect(result.status).toBe('paid');
    expect(state.stock).toHaveBeenCalledTimes(2);
  });

  it('does not fall back to another invoice after a failed checkout', async () => {
    state.rpc.mockResolvedValue({ data: null, error: { message: 'Voucher unavailable' } });
    await expect(checkout()).rejects.toMatchObject({ message: 'Voucher unavailable' });
    expect(state.rpc).toHaveBeenCalledTimes(1);
    expect(state.stock).not.toHaveBeenCalled();
  });

  it('does not retry an ambiguous checkout result', async () => {
    state.rpc.mockResolvedValue({ data: { mode: 'single_clinical', invoice_id: invoice.id }, error: null });
    await expect(checkout()).rejects.toThrow('could not be confirmed');
    expect(state.rpc).toHaveBeenCalledTimes(1);
  });

  it('keeps legacy Quick Collect input compatible with the benefits-safe server implementation', async () => {
    state.rpc.mockResolvedValue({ error: null, data: { mode: 'single_pharmacy', invoice_id: invoice.id, status: 'paid', invoice } });
    await createDualGstinInvoices({ clinicId, patientId, items: [item()], payments: [{ amount: 900, payment_method: 'card' }], discountPercent: 10 });
    expect(state.rpc).toHaveBeenCalledWith('create_dual_gstin_invoices', expect.objectContaining({
      _clinic_id: clinicId, _patient_id: patientId, _discount_percent: 10,
    }));
  });

  it('keeps service-only checkout on the standard benefits path', async () => {
    const result = await checkout('service');
    expect(state.rpc).toHaveBeenCalledWith('create_clinic_invoice_with_benefits', expect.objectContaining({
      _invoice: expect.objectContaining({ total_amount: 900 }),
    }));
    expect(result.status).toBe('paid');
  });
});