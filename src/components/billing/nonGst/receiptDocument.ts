/**
 * Receipt renderer for No-GST clinics. Separate from the tax-invoice renderer:
 * no GSTIN, no HSN, no tax columns, titled "Receipt".
 */
import { escapeHtml, amountInWords, type InvoiceDocumentModel, type InvoiceDocVariant } from '../invoice/invoiceDocument';

const money = (n: number) => Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const titleCase = (s: string) => s.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export interface RenderReceiptOptions {
  isLetterhead?: boolean;
  letterheadTopMm?: number;
  watermarkHtml?: string;
}

export const renderReceiptHtml = (
  model: InvoiceDocumentModel,
  variant: InvoiceDocVariant = 'a4',
  options?: RenderReceiptOptions,
): string => {
  const { clinic, invoice, patient, items, totals, payments } = model;
  const compact = variant === 'compact';
  const isPaid = totals.balance <= 0.01;
  const ageGender = [
    patient.age !== null && patient.age !== undefined && patient.age !== '' ? `${patient.age} yrs` : '',
    patient.gender ? titleCase(String(patient.gender)) : '',
  ].filter(Boolean).join(' / ');

  const rows = items.length
    ? items.map((it, i) => {
        const lineTotal = Math.max(0, it.unitPrice * it.quantity - (it.discountAmount || 0));
        return `<tr><td class="c">${i + 1}</td>
          <td><div>${escapeHtml(it.name)}</div>${it.description ? `<div class="mk-idesc">${escapeHtml(it.description)}</div>` : ''}${it.soldByName ? `<div class="mk-idesc" style="color:#0284c7;font-size:10px">Sold by: ${escapeHtml(it.soldByName)}</div>` : ''}</td>
          <td class="c">${it.quantity}</td><td class="r">${money(it.unitPrice)}</td>
          <td class="r">${it.discountAmount > 0 ? `-${money(it.discountAmount)}` : '—'}</td>
          <td class="r" style="font-weight:600">${money(lineTotal)}</td></tr>`;
      }).join('')
    : `<tr><td colspan="6" class="c" style="color:#6b7280;padding:12px 0">No items</td></tr>`;

  const paymentRows = payments.length
    ? `<div class="mk-box"><div class="mk-lbl">Payment Details</div><table class="mk-pay"><tbody>${payments.map((p) => `<tr>
        <td>${escapeHtml(titleCase(p.method))}${p.reference ? ` <span class="mk-kv mk-mono">Ref: ${escapeHtml(p.reference)}</span>` : ''}${p.paidAt ? ` <span class="mk-kv">· ${escapeHtml(p.paidAt)}</span>` : ''}</td>
        <td class="r">₹ ${money(p.amount)}</td></tr>`).join('')}</tbody></table></div>`
    : '';

  const total = totals.subtotal - totals.discount;
  const payable = Math.abs(total - totals.total) < 1 ? totals.total : total;

  const letterheadClass = options?.isLetterhead ? 'is-letterhead' : '';
  const topPadStyle = options?.isLetterhead
    ? `padding-top:${Math.max(0, options.letterheadTopMm ?? 45)}mm!important;`
    : '';

  return `<div class="mk-inv ${compact ? 'mk-compact' : 'mk-a4'} ${letterheadClass}" style="position:relative;${topPadStyle}">
  ${options?.watermarkHtml || ''}
  <div class="mk-hd">
    <div class="mk-hd-l">
      ${clinic.logoUrl ? `<img class="mk-logo" src="${escapeHtml(clinic.logoUrl)}" alt="${escapeHtml(clinic.name)}" crossorigin="anonymous" />` : ''}
      <div>
        <div class="mk-cname">${escapeHtml(clinic.name)}</div>
        ${clinic.address ? `<div class="mk-sub">${escapeHtml(clinic.address)}</div>` : ''}
        ${[clinic.phone, clinic.email].filter(Boolean).length ? `<div class="mk-sub">${escapeHtml([clinic.phone, clinic.email].filter(Boolean).join(' · '))}</div>` : ''}
      </div>
    </div>
    <div class="mk-hd-r">
      <div class="mk-title">Receipt</div>
      <div class="mk-mono" style="font-weight:600">${escapeHtml(invoice.number)}</div>
      <div class="mk-sub">${escapeHtml(invoice.date)}</div>
      <div class="mk-badge ${isPaid ? 'paid' : 'due'}">${escapeHtml(String(invoice.status || '').toUpperCase())}</div>
    </div>
  </div>
  <div class="mk-parties">
    <div class="mk-party">
      <div class="mk-lbl">Received From</div>
      <div class="mk-val">${escapeHtml(patient.name)}</div>
      ${patient.patientId ? `<div class="mk-kv">Patient ID: <span class="mk-mono">${escapeHtml(patient.patientId)}</span></div>` : ''}
      ${ageGender ? `<div class="mk-kv">${escapeHtml(ageGender)}</div>` : ''}
      ${patient.phone ? `<div class="mk-kv">${escapeHtml(patient.phone)}</div>` : ''}
    </div>
    <div class="mk-party">
      <div class="mk-lbl">Clinic</div>
      <div class="mk-val">${escapeHtml(clinic.name)}</div>
      ${model.doctorName ? `<div class="mk-kv">Attending: ${escapeHtml(model.doctorName)}</div>` : ''}
      ${model.soldByName ? `<div class="mk-kv">Sold By: <b>${escapeHtml(model.soldByName)}</b></div>` : ''}
      ${invoice.serviceDate ? `<div class="mk-kv">Service Date: ${escapeHtml(invoice.serviceDate)}</div>` : ''}
    </div>
  </div>
  <table class="mk-items">
    <thead><tr><th class="c">#</th><th>Description</th><th class="c">Qty</th><th class="r">Rate</th><th class="r">Disc</th><th class="r">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="mk-bottom">
    <div class="mk-bottom-l">
      <div class="mk-box"><div class="mk-lbl">Amount in Words</div><div class="mk-words">${escapeHtml(amountInWords(payable))}</div></div>
      ${paymentRows}
      ${invoice.notes ? `<div class="mk-box"><div class="mk-lbl">Notes</div><div style="font-size:9.5px;white-space:pre-line">${escapeHtml(invoice.notes)}</div></div>` : ''}
    </div>
    <div class="mk-tot">
      <div class="mk-row"><span>Subtotal</span><span>₹ ${money(totals.subtotal)}</span></div>
      ${totals.discount > 0 ? `<div class="mk-row disc"><span>Discount</span><span>-₹ ${money(totals.discount)}</span></div>` : ''}
      <div class="mk-row grand"><span>Total</span><span>₹ ${money(payable)}</span></div>
      <div class="mk-row"><span>Paid</span><span>₹ ${money(totals.paid)}</span></div>
      <div class="mk-row ${totals.balance > 0.01 ? 'bal' : ''}"><span>Balance Due</span><span>₹ ${money(Math.max(0, totals.balance))}</span></div>
    </div>
  </div>
  <div class="mk-foot">
    <div class="mk-terms">${escapeHtml(invoice.terms || 'Refunds and cancellations are governed by the clinic policy.')}</div>
    <div class="mk-sign"><div class="l">Authorised Signatory</div></div>
  </div>
  <div class="mk-note">Clinic not registered under GST. No tax charged. Digitally generated · Powered by Medikno${invoice.generatedBy ? ` · Generated by ${escapeHtml(invoice.generatedBy)}` : ''}</div>
</div>`;
};

/** Plain-text receipt (WhatsApp / SMS). */
export const renderReceiptText = (model: InvoiceDocumentModel): string => {
  const { clinic, invoice, patient, items, totals } = model;
  const lines = [`*${clinic.name}*`, `RECEIPT ${invoice.number} · ${invoice.date}`, `Patient: ${patient.name}`];
  if (model.soldByName) lines.push(`Sold By: ${model.soldByName}`);
  lines.push('');
  items.forEach((it) => lines.push(`• ${it.name} x${it.quantity}: ₹${money(Math.max(0, it.unitPrice * it.quantity - (it.discountAmount || 0)))}`));
  lines.push('', `Subtotal: ₹${money(totals.subtotal)}`);
  if (totals.discount > 0) lines.push(`Discount: -₹${money(totals.discount)}`);
  lines.push(`*Total: ₹${money(totals.subtotal - totals.discount)}*`, `Paid: ₹${money(totals.paid)}`);
  if (totals.balance > 0.01) lines.push(`Balance Due: ₹${money(totals.balance)}`);
  lines.push('', 'Clinic not registered under GST. No tax charged.');
  return lines.join('\n');
};
