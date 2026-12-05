import { describe, expect, it, vi } from 'vitest';
import { allocateInstallmentPayment } from '@/lib/billing/installmentAllocation';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
import { collectInvoicePayment } from '@/lib/billing/collectInvoicePayment';

describe('installment collection', () => {
  it('collects the full paise balance without floating-point digits', async () => {
    rpc.mockImplementation(async (_name, args) => {
      const amount = args._payments[0].amount;
      if (amount !== Number(amount.toFixed(2))) {
        return { data: null, error: new Error('Payment must be positive with at most two decimal places') };
      }
      return { data: { paid_amount: 1062.36, balance_amount: 0 }, error: null };
    });
    const result = await collectInvoicePayment('invoice', [{ method: 'cash', amount: 1062.36 - 500 }], 'collection');
    expect(rpc).toHaveBeenLastCalledWith('collect_invoice_payment', expect.objectContaining({
      _payments: [{ method: 'cash', amount: 562.36 }],
    }));
    expect(result).toEqual({ paid_amount: 1062.36, balance_amount: 0 });
  });
  it('rounds each split tender independently and preserves its reference', async () => {
    rpc.mockResolvedValue({ data: {}, error: null });
    await collectInvoicePayment('invoice', [
      { method: 'cash', amount: 1062.36 - 700 },
      { method: 'upi', amount: 0.1 + 0.2, reference: 'QA-UPI' },
    ], 'collection');
    expect(rpc).toHaveBeenLastCalledWith('collect_invoice_payment', expect.objectContaining({
      _payments: [{ method: 'cash', amount: 362.36 }, { method: 'upi', amount: 0.3, reference: 'QA-UPI' }],
    }));
  });
  it('rounds invoice adjustment amounts without mutating the input', async () => {
    rpc.mockResolvedValue({ data: {}, error: null });
    const patch = { discount_amount: 0.1 + 0.2, total_amount: 1062.36 - 500 };
    await collectInvoicePayment('invoice', [{ method: 'cash', amount: 562.36 }], 'collection', patch);
    expect(rpc).toHaveBeenLastCalledWith('collect_invoice_payment', expect.objectContaining({
      _invoice_patch: { discount_amount: 0.3, total_amount: 562.36 },
    }));
    expect(patch.discount_amount).toBe(0.1 + 0.2);
  });
  it('passes bank-transfer reference into the atomic collection', async () => {
    rpc.mockResolvedValue({ data: {}, error: null });
    await collectInvoicePayment('invoice', [{ method: 'bank_transfer', amount: 500, reference: 'QA-TRANSFER' }], 'collection');
    expect(rpc).toHaveBeenLastCalledWith('collect_invoice_payment', expect.objectContaining({
      _payments: [{ method: 'bank_transfer', amount: 500, reference: 'QA-TRANSFER' }],
    }));
  });
  it('marks an installment partial rather than pending when partly paid', () => {
    expect(allocateInstallmentPayment([{ id: '1', amount: 1000, paid_amount: 200 }], 300))
      .toEqual([{ id: '1', paid_amount: 500, status: 'partial' }]);
  });
  it('allocates in sequence without overpaying an installment', () => {
    expect(allocateInstallmentPayment([{ id: '1', amount: 1000, paid_amount: 800 }, { id: '2', amount: 1000 }], 500))
      .toEqual([{ id: '1', paid_amount: 1000, status: 'paid' }, { id: '2', paid_amount: 300, status: 'partial' }]);
  });
  it('keeps split tenders in one idempotent transaction', async () => {
    rpc.mockResolvedValue({ data: { payment_ids: ['cash', 'upi'] }, error: null });
    await collectInvoicePayment('invoice', [{ method: 'cash', amount: 200 }, { method: 'upi', amount: 300 }], 'collection');
    expect(rpc).toHaveBeenCalledWith('collect_invoice_payment', {
      _invoice_id: 'invoice', _collection_id: 'collection', _invoice_patch: {},
      _payments: [{ method: 'cash', amount: 200 }, { method: 'upi', amount: 300 }],
    });
  });
  it('propagates a transaction failure instead of reporting a collection success', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('Transaction rolled back') });
    await expect(collectInvoicePayment('invoice', [{ method: 'cash', amount: 500 }], 'collection')).rejects.toThrow('Transaction rolled back');
  });
});