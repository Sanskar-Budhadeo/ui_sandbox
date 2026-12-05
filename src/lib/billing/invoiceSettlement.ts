/** Financial headers, including genuine zero totals, win over catalog/line prices. */
export function hasStoredInvoiceAmount(value: unknown): boolean {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
}

export function isFinalizedInvoice(invoice: {
  status?: string | null; payment_status?: string | null; total_amount?: unknown; paid_amount?: unknown;
}): boolean {
  const statuses = [invoice.status, invoice.payment_status].map(value => String(value || '').toLowerCase());
  if (statuses.some(value => ['paid', 'sent', 'refunded', 'cancelled', 'void', 'voided', 'closed'].includes(value))) return true;
  return Number(invoice.paid_amount) > 0 && Number(invoice.paid_amount) >= Number(invoice.total_amount);
}

export function checkoutAppointmentPaymentStatus(status: string): 'paid' | 'partially_paid' | 'pending' {
  return status === 'paid' ? 'paid' : status === 'partially_paid' ? 'partially_paid' : 'pending';
}

/** Collection keeps saved totals until the cashier explicitly changes the bill. */
export function preserveCheckoutBill(hasInvoice: boolean, linesEdited: boolean, discountEdited: boolean): boolean {
  return hasInvoice && !linesEdited && !discountEdited;
}