import { describe, expect, it } from 'vitest';
import { withCheckoutBenefits } from '@/lib/billing/checkoutBenefits';
import { groupOutstandingTotal } from '@/lib/billing/groupBillingTotals';
import { isFinalizedInvoice } from '@/lib/billing/invoiceSettlement';
import { buildInvoiceDocumentModel } from '@/components/billing/invoice/buildInvoiceDocumentModel';

describe('saved discount and payment integrity', () => {
  it('uses ₹700 cash plus the selected ₹200 voucher for a ₹900 discounted bill', () => {
    expect(withCheckoutBenefits([{ method: 'cash', amount: 900 }], [{ method: 'voucher', amount: 200 }], 900))
      .toEqual([{ method: 'cash', amount: 700 }, { method: 'voucher', amount: 200 }]);
  });
  it('does not inflate an intentional partial ₹400 payment when a ₹200 wallet payment is selected', () => {
    expect(withCheckoutBenefits([{ method: 'cash', amount: 400 }], [{ method: 'wallet', amount: 200 }], 900))
      .toEqual([{ method: 'cash', amount: 400 }, { method: 'wallet', amount: 200 }]);
  });
  it('replaces stale voucher state instead of duplicating redemption', () => {
    expect(withCheckoutBenefits([{ method: 'cash', amount: 700 }, { method: 'voucher', amount: 100 }], [{ method: 'voucher', amount: 200 }], 900))
      .toEqual([{ method: 'cash', amount: 700 }, { method: 'voucher', amount: 200 }]);
  });
  it('collects the discounted ₹900 group balance, not the ₹1000 item price', () => {
    expect(groupOutstandingTotal([{ totalAmount: 900, paidAmount: 0 }])).toBe(900);
  });
  it('excludes the ₹200 already collected from a ₹900 group invoice', () => {
    expect(groupOutstandingTotal([{ totalAmount: 900, paidAmount: 200 }])).toBe(700);
  });
  it('keeps fully paid invoices out of additional group balances', () => {
    expect(groupOutstandingTotal([{ totalAmount: 900, paidAmount: 900 }])).toBe(0);
  });
  it.each(['paid', 'sent', 'refunded', 'closed'])('protects %s headers from automatic recalculation', status => {
    expect(isFinalizedInvoice({ status, total_amount: 900, paid_amount: 0 })).toBe(true);
  });
  it('prints the saved ₹900 total and zero balance despite ₹1000 product lines', () => {
    const model = buildInvoiceDocumentModel({ invoice: { total_amount: 900, subtotal: 1000, discount_amount: 100, paid_amount: 900, tax_amount: 0 },
      items: [{ item_name: 'Cream', quantity: 1, unit_price: 1000, total_amount: 1000 }] });
    expect(model.totals.total).toBe(900);
    expect(model.totals.paid).toBe(900);
    expect(model.totals.balance).toBe(0);
  });
  it('preserves a genuine zero-total bill instead of reconstructing an amount owed', () => {
    const model = buildInvoiceDocumentModel({ invoice: { total_amount: 0, subtotal: 1000, discount_amount: 1000, paid_amount: 0, tax_amount: 0 },
      items: [{ item_name: 'Cream', quantity: 1, unit_price: 1000, total_amount: 1000 }] });
    expect(model.totals.total).toBe(0);
    expect(model.totals.balance).toBe(0);
  });
});