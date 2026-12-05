export function groupOutstandingTotal(invoices: { totalAmount: number; paidAmount?: number }[], tips = 0): number {
  return Math.round((invoices.reduce((sum, invoice) => sum + Math.max(0, invoice.totalAmount - (invoice.paidAmount || 0)), 0) + tips) * 100) / 100;
}