/**
 * Single source of truth for invoice payment-status labels and colours.
 *
 * Legacy rows may still carry `partial`; the DB trigger standardises new rows to
 * `partially_paid`. Some surfaces also persist `completed` for fully settled
 * invoices. Normalise everything here so every billing screen agrees.
 */
export type InvoiceStatusKey = 'paid' | 'partially_paid' | 'pending' | 'cancelled' | 'refunded';

export function normalizeInvoiceStatus(status?: string | null): InvoiceStatusKey {
  const s = (status || '').toLowerCase().trim();
  if (s === 'paid' || s === 'completed' || s === 'settled') return 'paid';
  if (s === 'partial' || s === 'partially_paid' || s === 'part_paid') return 'partially_paid';
  if (s === 'cancelled' || s === 'canceled' || s === 'void') return 'cancelled';
  if (s === 'refunded' || s === 'refund') return 'refunded';
  return 'pending';
}

const STATUS_STYLES: Record<InvoiceStatusKey, string> = {
  paid: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/20',
  partially_paid: 'bg-scoring-average/10 text-scoring-average border-scoring-average/20',
  pending: 'bg-muted text-muted-foreground border-border',
  cancelled: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/20',
  refunded: 'bg-scoring-neutral/10 text-scoring-neutral border-scoring-neutral/20',
};

const STATUS_LABELS: Record<InvoiceStatusKey, string> = {
  paid: 'Paid',
  partially_paid: 'Partially Paid',
  pending: 'Pending',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const getInvoiceStatusClasses = (status?: string | null) =>
  STATUS_STYLES[normalizeInvoiceStatus(status)];

export const getInvoiceStatusLabel = (status?: string | null) =>
  STATUS_LABELS[normalizeInvoiceStatus(status)];

/** True when nothing more is owed on the invoice. */
export const isInvoiceSettled = (status?: string | null) =>
  normalizeInvoiceStatus(status) === 'paid';

/** True when the invoice still needs collection at the front desk. */
export const isInvoiceOutstanding = (status?: string | null) => {
  const s = normalizeInvoiceStatus(status);
  return s === 'pending' || s === 'partially_paid';
};
