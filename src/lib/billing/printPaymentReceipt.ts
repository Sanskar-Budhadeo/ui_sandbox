/** Opens a printable payment receipt (not a tax invoice) in a new window. */
export interface ReceiptData {
  title?: string;
  patientName?: string | null;
  invoiceNumber?: string | null;
  packageName?: string | null;
  amount: number;
  note?: string | null;
  schedule?: { due_date: string; amount: number; paid_amount?: number | string | null; installment_no?: number }[];
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));

export function printPaymentReceipt(d: ReceiptData): boolean {
  const w = window.open('', '_blank', 'width=460,height=640');
  if (!w) return false;
  const row = (k: string, v: unknown) => (v ? `<tr><td>${k}</td><td><b>${esc(v)}</b></td></tr>` : '');
  const sched = d.schedule?.length
    ? `<h4>Installment schedule</h4><table><tr><th>Installment</th><th>Amount</th><th>Paid</th><th>Remaining</th></tr>${d.schedule.map((r, i) => `<tr><td>#${r.installment_no || i + 1} · ${esc(r.due_date)}</td><td>₹${esc(Number(r.amount).toFixed(2))}</td><td>₹${esc(Number(r.paid_amount || 0).toFixed(2))}</td><td>₹${esc(Math.max(0, Number(r.amount) - Number(r.paid_amount || 0)).toFixed(2))}</td></tr>`).join('')}</table>`
    : '';
  w.document.write(`<html><head><title>${esc(d.title || 'Payment Receipt')}</title><style>body{font-family:sans-serif;padding:24px}td{padding:4px 12px 4px 0}</style></head><body>
    <h2>${esc(d.title || 'Payment Receipt')}</h2><table>
    ${row('Patient:', d.patientName)}${row('Invoice:', d.invoiceNumber)}${row('Package:', d.packageName)}
    ${row('Date:', new Date().toLocaleString('en-IN'))}${row('Amount received:', `₹${d.amount.toFixed(2)}`)}${row('Status:', d.note)}
    </table>${sched}<p style="font-size:12px;color:#666">This is a payment receipt, not a tax invoice.</p>
    <script>window.onload=()=>{window.print()}</script></body></html>`);
  w.document.close();
  return true;
}
