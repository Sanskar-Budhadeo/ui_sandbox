/**
 * Reverse-GST calculator.
 * When a user types a "final amount" different from the auto-computed grand total,
 * we redistribute that amount across the line items so the resulting CGST/SGST
 * (or IGST) + taxable + grand total remain mathematically consistent.
 *
 * Worked example (single item, 18% GST):
 *   base ₹200, tax ₹36 → total ₹236
 *   user enters final ₹200
 *     effectiveTaxable = 200 / 1.18 = ₹169.49
 *     effectiveTax     = 200 − 169.49 = ₹30.51
 *     reverseDiscount  = 200 − 169.49 (i.e. base reduction recorded as discount)
 */
export interface ReverseGstItem {
  /** Pre-tax base for this line (after any per-item discount) */
  base: number;
  /** Tax % for this line (e.g. 18 for 18% GST) */
  taxRate: number;
}

export interface ReverseGstResult {
  taxableAmount: number;
  taxAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  reverseDiscount: number;
  total: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function applyReverseGst(
  items: ReverseGstItem[],
  finalAmount: number,
  options: { isInterstate?: boolean } = {}
): ReverseGstResult {
  const isInterstate = !!options.isInterstate;

  // Pre-tax-inclusive grand total used as the weight for distribution
  const contributions = items.map((i) => {
    const taxable = Math.max(i.base, 0);
    const tax = taxable * (i.taxRate / 100);
    const total = taxable + tax;
    return { ...i, taxable, tax, total };
  });
  const grandTotal = contributions.reduce((s, c) => s + c.total, 0);
  if (grandTotal <= 0 || finalAmount < 0) {
    return {
      taxableAmount: 0,
      taxAmount: 0,
      cgst: 0,
      sgst: 0,
      igst: 0,
      reverseDiscount: 0,
      total: 0,
    };
  }

  let effTaxable = 0;
  let effTax = 0;
  contributions.forEach((c) => {
    const share = (c.total / grandTotal) * finalAmount;
    const rate = c.taxRate / 100;
    const t = rate > 0 ? share / (1 + rate) : share;
    effTaxable += t;
    effTax += share - t;
  });

  // Snap so taxable + tax === total exactly (no ₹0.01-₹0.50 rounding drift).
  const total = round2(finalAmount);
  const taxAmount = round2(effTax);
  const taxableAmount = round2(total - taxAmount);
  const cgst = isInterstate ? 0 : round2(taxAmount / 2);
  const sgst = isInterstate ? 0 : round2(taxAmount - cgst);
  const igst = isInterstate ? taxAmount : 0;

  const reverseDiscount = Math.max(
    round2(contributions.reduce((s, c) => s + c.taxable, 0) - taxableAmount),
    0
  );

  return {
    taxableAmount,
    taxAmount,
    cgst,
    sgst,
    igst,
    reverseDiscount,
    total,
  };
}

/**
 * Money comparisons must tolerate GST rounding drift. Anything within ₹1 of the
 * invoice total counts as fully settled so a ₹8,000 collection against a
 * ₹8,000.37 recomputed total never leaves a phantom balance.
 */
export const SETTLEMENT_TOLERANCE = 1;

/** True when `paid` clears `total` within the rounding tolerance. */
export function isSettled(total: number, paid: number, tolerance = SETTLEMENT_TOLERANCE) {
  return paid >= total - tolerance;
}

/**
 * Returns the invoice total to persist. When the paid amount clears the total
 * within tolerance but doesn't match it exactly, we snap the total down to the
 * collected amount so the generated `balance_amount` column becomes exactly 0.
 */
export function snapTotalToPaid(total: number, paid: number, tolerance = SETTLEMENT_TOLERANCE) {
  if (paid > 0 && paid < total && total - paid <= tolerance) return round2(paid);
  return round2(total);
}


/**
 * Convenience helper when we don't have line-item breakdown but do know the
 * invoice's taxable + tax (so we can derive the blended GST rate).
 */
export function applyReverseGstFromBlend(
  taxableAmount: number,
  taxAmount: number,
  finalAmount: number,
  options: { isInterstate?: boolean } = {}
): ReverseGstResult {
  const rate = taxableAmount > 0 ? (taxAmount / taxableAmount) * 100 : 0;
  return applyReverseGst([{ base: taxableAmount, taxRate: rate }], finalAmount, options);
}
