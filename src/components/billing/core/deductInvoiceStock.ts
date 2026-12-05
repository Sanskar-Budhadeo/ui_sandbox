/**
 * @deprecated Stock deduction is now handled by the DB trigger
 * `trg_deduct_stock_on_invoice_item_insert` on `invoice_items` (fires the
 * moment an invoice item is created, regardless of payment status).
 *
 * This function is kept as a no-op so that existing call sites continue to
 * compile. It does NOT touch inventory anymore.
 */
export async function deductInvoiceStock(
  _invoiceId: string,
  _clinicId: string,
  _invoiceNumber?: string,
  _performedBy?: string | null,
) {
  // Intentionally no-op — see file-level comment.
  return;
}
