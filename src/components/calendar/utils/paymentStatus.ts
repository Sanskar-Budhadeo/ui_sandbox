/**
 * Single source of truth for reading a payment status in the UI.
 *
 * Historically appointments stored `partial` while invoices store
 * `partially_paid`. Both mean the same thing, so every surface must treat
 * them identically — otherwise a partially paid bill can fall through to the
 * "Paid"/"Pending" branch and mislabel the appointment.
 */
export type NormalizedPaymentStatus = 'paid' | 'partial' | 'pending' | 'voided' | 'refunded';

export const normalizePaymentStatus = (value?: string | null): NormalizedPaymentStatus => {
  const v = String(value || '').toLowerCase().trim();
  if (v === 'paid' || v === 'fully_paid' || v === 'settled' || v === 'package_covered') return 'paid';
  if (v === 'partial' || v === 'partially_paid' || v === 'part_paid') return 'partial';
  if (v === 'voided' || v === 'void') return 'voided';
  if (v === 'refunded' || v === 'refund') return 'refunded';
  return 'pending';
};

export const isFullyPaid = (value?: string | null) => normalizePaymentStatus(value) === 'paid';
export const isPartiallyPaid = (value?: string | null) => normalizePaymentStatus(value) === 'partial';

/**
 * A package-covered visit is only "paid" once the package invoice itself has
 * no balance. While EMI/installments are outstanding it must not read as paid.
 */
export const isPackageCoveredWithDue = (value?: string | null, packageBalanceDue?: number | null) =>
  String(value || '').toLowerCase().trim() === 'package_covered' && Number(packageBalanceDue || 0) > 0.5;

export const paymentStatusLabel = (value?: string | null, packageBalanceDue?: number | null): string => {
  if (isPackageCoveredWithDue(value, packageBalanceDue)) return 'Package (Installment Due)';
  if (String(value || '').toLowerCase().trim() === 'package_covered') return 'Paid (Package)';
  switch (normalizePaymentStatus(value)) {
    case 'paid':
      return 'Paid';
    case 'partial':
      return 'Partial';
    case 'voided':
      return 'Voided';
    case 'refunded':
      return 'Refunded';
    default:
      return 'Pending';
  }
};
