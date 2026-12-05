import { preprintedPrintCss } from '@/lib/print/preprintedStationery';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';
/**
 * invoiceDocument — THE single source of truth for invoice rendering.
 *
 * Every surface (on-screen preview, browser print, downloaded PDF, email HTML
 * attachment and the WhatsApp text summary) is generated from the same
 * `InvoiceDocumentModel` + the same `renderInvoiceHtml()` markup and the same
 * `INVOICE_DOC_CSS`. That is what guarantees the formats cannot drift apart.
 *
 * IMPORTANT: this module must stay dependency-free (no React, no date-fns, no
 * '@/...' imports) because an identical copy lives in
 * `supabase/functions/_shared/invoiceTemplate.ts` for the Deno edge runtime.
 * If you edit this file, mirror the change there.
 */

export interface InvoiceDocLineItem {
  name: string;
  description?: string | null;
  /** HSN (goods) or SAC (services) code */
  sacCode?: string | null;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxPercent: number;
  taxAmount: number;
  totalAmount: number;
  soldByName?: string | null;
}

export interface InvoiceDocPayment {
  method: string;
  amount: number;
  reference?: string | null;
  paidAt?: string | null;
}

export interface InvoiceDocumentModel {
  clinic: {
    id?: string | null;
    name: string;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    gstin?: string | null;
    state?: string | null;
    logoUrl?: string | null;
  };
  invoice: {
    number: string;
    /** Already-formatted date string, e.g. "22 Jul 2026" */
    date: string;
    /** Date the service was rendered (may differ from invoice date) */
    serviceDate?: string | null;
    status: string;
    notes?: string | null;
    /** Refund / cancellation terms — clinic-configurable */
    terms?: string | null;
    generatedBy?: string | null;
  };
  patient: {
    name: string;
    patientId?: string | null;
    phone?: string | null;
    email?: string | null;
    age?: number | string | null;
    gender?: string | null;
    address?: string | null;
  };
  doctorName?: string | null;
  soldByName?: string | null;
  items: InvoiceDocLineItem[];
  totals: {
    subtotal: number;
    discount: number;
    taxableValue: number;
    isInterstate: boolean;
    /** Weighted GST rate used for the "@ x%" labels */
    gstPercent: number;
    cgst: number;
    sgst: number;
    igst: number;
    total: number;
    paid: number;
    balance: number;
  };
  payments: InvoiceDocPayment[];
  /**
   * Optional derivation trail explaining how the settled total and GST were
   * arrived at (cumulative collections + reverse-GST snap). Rendered as the
   * "Invoice Totals Audit" block on A4 output.
   */
  audit?: InvoiceDocAudit;
}

export interface InvoiceDocAuditCollection {
  label: string;
  method?: string | null;
  date?: string | null;
  amount: number;
  /** Running cumulative total after this collection. */
  cumulative: number;
}

export interface InvoiceDocAudit {
  /** Sum of line-item totals before any negotiated settlement. */
  lineItemsTotal: number;
  /** Total actually persisted on the invoice (post-snap). */
  settledTotal: number;
  /** settledTotal − lineItemsTotal (negative = concession given). */
  settlementDelta: number;
  /** Cumulative collections making up the settled total. */
  collections: InvoiceDocAuditCollection[];
  totalCollected: number;
  /** Reverse-GST derivation of the settled total. */
  taxableValue: number;
  gstPercent: number;
  gstAmount: number;
  isInterstate: boolean;
  cgst: number;
  sgst: number;
  igst: number;
  residual: number;
  toleranceApplied: boolean;
  balance: number;
  note?: string | null;
}


export type InvoiceDocVariant = 'a4' | 'compact';

/* ─────────────────────────── helpers ─────────────────────────── */

export const escapeHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const money = (n: number): string =>
  (Number.isFinite(n) ? n : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const pct = (n: number): string => {
  const v = Number.isFinite(n) ? n : 0;
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
};

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const intToWords = (num: number): string => {
  if (num === 0) return 'Zero';
  if (num < 20) return ONES[num];
  if (num < 100) return TENS[Math.floor(num / 10)] + (num % 10 ? ' ' + ONES[num % 10] : '');
  if (num < 1000) return ONES[Math.floor(num / 100)] + ' Hundred' + (num % 100 ? ' ' + intToWords(num % 100) : '');
  if (num < 100000) return intToWords(Math.floor(num / 1000)) + ' Thousand' + (num % 1000 ? ' ' + intToWords(num % 1000) : '');
  if (num < 10000000) return intToWords(Math.floor(num / 100000)) + ' Lakh' + (num % 100000 ? ' ' + intToWords(num % 100000) : '');
  return intToWords(Math.floor(num / 10000000)) + ' Crore' + (num % 10000000 ? ' ' + intToWords(num % 10000000) : '');
};

/** "5307.50" -> "Five Thousand Three Hundred Seven Rupees and Fifty Paise Only" */
export const amountInWords = (amount: number): string => {
  const safe = Number.isFinite(amount) ? Math.abs(amount) : 0;
  const rupees = Math.floor(safe);
  const paise = Math.round((safe - rupees) * 100);
  const base = `${intToWords(rupees)} Rupees`;
  return paise > 0 ? `${base} and ${intToWords(paise)} Paise Only` : `${base} Only`;
};

const titleCase = (s: string): string =>
  String(s || '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());

/* ─────────────────────────── CSS ─────────────────────────── */

/**
 * Shared stylesheet. Deliberately uses fixed print-safe hex values (an invoice
 * is a legal document that must look identical on screen, on paper and in the
 * PDF regardless of app theme / dark mode) — this is the one intentional
 * exception to the design-token rule.
 */
export const INVOICE_DOC_CSS = `
.mk-inv{--ink:#171717;--muted:#6b7280;--line:#e5e5e5;--accent:#059669;
  font-family:Inter,-apple-system,'Segoe UI',sans-serif;color:var(--ink);
  background:#fff;font-size:11px;line-height:1.45;box-sizing:border-box}
.mk-inv *{box-sizing:border-box;margin:0;padding:0}
.mk-inv.mk-a4{width:100%;max-width:190mm;padding:0;margin:0 auto}
.mk-items{table-layout:auto}.mk-items td{word-break:break-word}
@media print{.mk-inv.mk-a4{width:190mm}}
.mk-inv.mk-compact{width:72mm;font-size:9.5px}
.mk-inv table{width:100%;border-collapse:collapse}
.mk-hd{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;
  padding-bottom:8px;border-bottom:2px solid var(--ink)}
.mk-hd-l{display:flex;gap:10px;align-items:flex-start}
.mk-logo{height:44px;width:44px;object-fit:contain;border:1px solid var(--line);border-radius:6px}
.mk-cname{font-size:15px;font-weight:700;line-height:1.2}
.mk-sub{font-size:9.5px;color:var(--muted)}
.mk-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
.mk-title{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.mk-hd-r{text-align:right}
/* Centred both ways so html2canvas/print cannot drift the label inside the pill. */
.mk-badge{display:inline-flex;align-items:center;justify-content:center;
  margin-top:3px;padding:0 8px;min-height:14px;line-height:14px;border-radius:9px;
  font-size:8.5px;font-weight:700;letter-spacing:.05em;text-align:center;
  border:1px solid var(--line);vertical-align:middle}
.mk-badge.paid{background:#ecfdf5;color:#065f46;border-color:#a7f3d0}
.mk-badge.due{background:#fffbeb;color:#92400e;border-color:#fde68a}
.mk-parties{display:flex;gap:10px;margin-top:8px}
.mk-party{flex:1;border:1px solid var(--line);border-radius:6px;padding:6px 8px}
.mk-lbl{font-size:8px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.mk-val{font-weight:600;font-size:11px;margin-top:1px}
.mk-kv{font-size:9.5px;color:var(--muted)}
.mk-meta{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px;font-size:9.5px}
.mk-meta span b{font-weight:600;color:var(--ink)}
.mk-meta span{color:var(--muted)}
.mk-items{margin-top:8px}
.mk-items th{font-size:8.5px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);
  text-align:left;padding:5px 5px;border-bottom:1px solid var(--ink);white-space:nowrap}
.mk-items td{padding:5px 5px;border-bottom:1px solid #f3f4f6;vertical-align:top}
.mk-items .r{text-align:right}
.mk-items .c{text-align:center}
.mk-items tbody tr:last-child td{border-bottom:1px solid var(--line)}
.mk-idesc{font-size:8.5px;color:var(--muted)}
.mk-bottom{display:flex;gap:10px;margin-top:8px;align-items:flex-start}
.mk-bottom-l{flex:1;min-width:0}
.mk-tot{width:74mm;flex:none}
.mk-compact .mk-bottom{display:block}
.mk-compact .mk-tot{width:100%}
.mk-row{display:flex;justify-content:space-between;gap:8px;padding:2.5px 0;font-size:10px}
.mk-row span:first-child{color:var(--muted)}
.mk-row.disc span{color:var(--accent)}
.mk-row.grand{margin-top:4px;padding:5px 0;border-top:1px solid var(--ink);
  border-bottom:2px solid var(--ink);font-size:12px;font-weight:700}
.mk-row.grand span:first-child{color:var(--ink)}
.mk-row.bal span{color:#b91c1c;font-weight:700}
.mk-box{border:1px solid var(--line);border-radius:6px;padding:6px 8px;margin-top:6px}
.mk-words{font-weight:600;font-size:10px;margin-top:1px}
.mk-pay td{padding:2.5px 0;font-size:9.5px}
.mk-pay td.r{text-align:right}
.mk-foot{margin-top:10px;padding-top:6px;border-top:1px solid var(--line);
  display:flex;justify-content:space-between;gap:12px;align-items:flex-end}
.mk-terms{font-size:8.5px;color:var(--muted);max-width:60%;white-space:pre-line}
.mk-sign{text-align:center;font-size:8.5px;color:var(--muted)}
.mk-sign .l{margin-top:26px;border-top:1px solid var(--ink);padding-top:2px;min-width:44mm}
.mk-note{font-size:8.5px;color:var(--muted);text-align:center;margin-top:6px}
.mk-audit{margin-top:8px;border:1px solid var(--line);border-radius:6px;padding:6px 8px}
.mk-audit table{margin-top:3px}
.mk-audit td,.mk-audit th{padding:2.5px 4px;font-size:9px;border-bottom:1px solid #f3f4f6}
.mk-audit th{text-align:left;font-size:8px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.mk-audit td.r,.mk-audit th.r{text-align:right}
.mk-audit tr:last-child td{border-bottom:none}
.mk-audit .tot td{font-weight:700;border-top:1px solid var(--line)}
.mk-audit .mk-audit-note{font-size:8.5px;color:var(--muted);margin-top:4px}
.mk-inv tr,.mk-inv .mk-box,.mk-inv .mk-tot,.mk-inv .mk-audit{page-break-inside:avoid;break-inside:avoid}
/* Keep the signature block and the computer-generated note together on the
   final page so the closing line can never be clipped by a page break. */
.mk-inv .mk-foot,.mk-inv .mk-note{page-break-inside:avoid;break-inside:avoid}
.mk-inv .mk-foot{page-break-after:avoid;break-after:avoid}
.mk-inv .mk-note{padding-bottom:6px}

/* Pre-printed Letterhead Mode (Phase 8): suppresses clinic logo and header block */
.mk-inv.is-letterhead .mk-hd-l {
  display: none !important;
  visibility: hidden !important;
}
.mk-inv.is-letterhead .mk-hd {
  justify-content: flex-end !important;
}
@media print {
  .mk-inv.is-letterhead .mk-hd-l {
    display: none !important;
    visibility: hidden !important;
  }
  .mk-inv.is-letterhead .mk-hd {
    justify-content: flex-end !important;
  }
}
`;

/** Wraps rendered invoice HTML in a standalone printable document. */
export const buildInvoicePrintDocument = (
  innerHtml: string,
  title: string,
  pageSize: string = 'A4',
  margin: string = '10mm',
  extraCss: string = '',
): string => `<!DOCTYPE html><html><head><meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>@page{size:${pageSize};margin:${margin}}
html,body{margin:0;padding:0;background:#fff}
${INVOICE_DOC_CSS}
.mk-inv.mk-a4{width:auto}
${preprintedPrintCss()}
${extraCss}
</style></head><body>${innerHtml}</body></html>`;

export interface RenderInvoiceOptions {
  isLetterhead?: boolean;
  letterheadTopMm?: number;
  watermarkHtml?: string;
}

/* ─────────────────────────── renderer ─────────────────────────── */

export const renderInvoiceHtml = (
  model: InvoiceDocumentModel,
  variant: InvoiceDocVariant = 'a4',
  options?: RenderInvoiceOptions,
): string => {
  const { clinic, invoice, patient, items, totals, payments } = model;
  const isPaid = totals.balance <= 0.01;
  const compact = variant === 'compact';

  const ageGender = [
    patient.age !== null && patient.age !== undefined && patient.age !== '' ? `${patient.age} yrs` : '',
    patient.gender ? titleCase(String(patient.gender)) : '',
  ].filter(Boolean).join(' / ');

  const itemRows = items.length
    ? items.map((it, i) => `<tr>
        <td class="c">${i + 1}</td>
        <td><div>${escapeHtml(it.name)}</div>${
          it.description ? `<div class="mk-idesc">${escapeHtml(it.description)}</div>` : ''
        }${
          it.soldByName ? `<div class="mk-idesc" style="color:#0284c7;font-size:10px">Sold by: ${escapeHtml(it.soldByName)}</div>` : ''
        }</td>
        <td class="c mk-mono">${escapeHtml(it.sacCode || '—')}</td>
        <td class="c">${it.quantity}</td>
        <td class="r">${money(it.unitPrice)}</td>
        <td class="r">${it.discountAmount > 0 ? `-${money(it.discountAmount)}` : '—'}</td>
        <td class="r">${pct(it.taxPercent)}%</td>
        <td class="r">${money(it.taxAmount)}</td>
        <td class="r" style="font-weight:600">${money(it.totalAmount)}</td>
      </tr>`).join('')
    : `<tr><td colspan="9" class="c" style="color:#6b7280;padding:12px 0">No line items on this invoice</td></tr>`;

  const metaBits = [
    invoice.serviceDate ? `<span>Service Date: <b>${escapeHtml(invoice.serviceDate)}</b></span>` : '',
    model.doctorName ? `<span>Doctor: <b>${escapeHtml(model.doctorName)}</b></span>` : '',
    model.soldByName ? `<span>Sold By: <b>${escapeHtml(model.soldByName)}</b></span>` : '',
    invoice.generatedBy ? `<span>Generated By: <b>${escapeHtml(invoice.generatedBy)}</b></span>` : '',
  ].filter(Boolean).join('');

  const taxRows = totals.isInterstate
    ? `<div class="mk-row"><span>IGST @ ${pct(totals.gstPercent)}%</span><span>₹ ${money(totals.igst)}</span></div>`
    : `<div class="mk-row"><span>CGST @ ${pct(totals.gstPercent / 2)}%</span><span>₹ ${money(totals.cgst)}</span></div>
       <div class="mk-row"><span>SGST @ ${pct(totals.gstPercent / 2)}%</span><span>₹ ${money(totals.sgst)}</span></div>`;

  const paymentRows = payments.length
    ? `<div class="mk-box"><div class="mk-lbl">Payment Details</div>
        <table class="mk-pay"><tbody>${payments.map((p) => `<tr>
          <td>${escapeHtml(titleCase(p.method))}${
            p.reference ? ` <span class="mk-kv mk-mono">Ref: ${escapeHtml(p.reference)}</span>` : ''
          }${p.paidAt ? ` <span class="mk-kv">· ${escapeHtml(p.paidAt)}</span>` : ''}</td>
          <td class="r">₹ ${money(p.amount)}</td></tr>`).join('')}
        <tr><td style="font-weight:600;border-top:1px solid #e5e5e5">Total Paid</td>
            <td class="r" style="font-weight:600;border-top:1px solid #e5e5e5">₹ ${money(totals.paid)}</td></tr>
        </tbody></table></div>`
    : '';

  /* ── Invoice Totals Audit ──
     Shows how the settled total + GST were derived from cumulative payments
     and the reverse-GST snap. A4 only (no room on a thermal slip). */
  const a = model.audit;
  const auditBlock = !a || compact
    ? ''
    : `<div class="mk-audit">
      <div class="mk-lbl">Invoice Totals Audit — how this total was derived</div>
      <table><thead><tr>
        <th style="width:44%">Step</th><th>Basis</th><th class="r">Amount (₹)</th>
      </tr></thead><tbody>
        <tr><td>Line items total (pre-settlement)</td><td class="mk-kv">Sum of ${items.length} billed line(s) incl. GST</td><td class="r">${money(a.lineItemsTotal)}</td></tr>
        ${a.collections.map((c, i) => `<tr>
          <td>Collection ${i + 1}${c.label ? ` — ${escapeHtml(c.label)}` : ''}</td>
          <td class="mk-kv">${escapeHtml([c.method ? titleCase(c.method) : '', c.date || ''].filter(Boolean).join(' · ') || 'Recorded payment')} · cumulative ₹ ${money(c.cumulative)}</td>
          <td class="r">${money(c.amount)}</td></tr>`).join('')}
        <tr><td>Total collected (cumulative)</td><td class="mk-kv">Sum of ${a.collections.length} collection(s)</td><td class="r">${money(a.totalCollected)}</td></tr>
        <tr><td>Settlement adjustment</td><td class="mk-kv">${
          Math.abs(a.settlementDelta) < 0.01
            ? 'None — settled total equals line items'
            : `${a.settlementDelta < 0 ? 'Concession applied to' : 'Addition to'} line-item total${a.toleranceApplied ? ' (incl. GST rounding snap)' : ''}`
        }</td><td class="r">${a.settlementDelta < 0 ? '-' : ''}${money(Math.abs(a.settlementDelta))}</td></tr>
        <tr><td>Reverse-GST taxable value</td><td class="mk-kv">Settled total ÷ (1 + ${pct(a.gstPercent)}%)</td><td class="r">${money(a.taxableValue)}</td></tr>
        <tr><td>GST on settled total</td><td class="mk-kv">${
          a.isInterstate
            ? `IGST @ ${pct(a.gstPercent)}% = ₹ ${money(a.igst)}`
            : `CGST @ ${pct(a.gstPercent / 2)}% ₹ ${money(a.cgst)} + SGST @ ${pct(a.gstPercent / 2)}% ₹ ${money(a.sgst)}`
        }</td><td class="r">${money(a.gstAmount)}</td></tr>
        <tr class="tot"><td>Settled invoice total</td><td class="mk-kv">Taxable ₹ ${money(a.taxableValue)} + GST ₹ ${money(a.gstAmount)}</td><td class="r">${money(a.settledTotal)}</td></tr>
        <tr class="tot"><td>Balance after collections</td><td class="mk-kv">${
          a.toleranceApplied
            ? `Residual ₹ ${money(a.residual)} within ₹1 GST rounding tolerance — snapped to nil`
            : 'Settled total less cumulative collections'
        }</td><td class="r" style="color:${a.balance > 0.01 ? '#b91c1c' : '#059669'}">${money(a.balance)}</td></tr>
      </tbody></table>
      ${a.note ? `<div class="mk-audit-note">${escapeHtml(a.note)}</div>` : ''}
    </div>`;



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
        ${clinic.state ? `<div class="mk-sub">${escapeHtml(clinic.state)}</div>` : ''}
        ${[clinic.phone, clinic.email].filter(Boolean).length
          ? `<div class="mk-sub">${escapeHtml([clinic.phone, clinic.email].filter(Boolean).join(' · '))}</div>` : ''}
        ${clinic.gstin ? `<div class="mk-sub mk-mono">GSTIN: ${escapeHtml(clinic.gstin)}</div>` : ''}
      </div>
    </div>
    <div class="mk-hd-r">
      <div class="mk-title">Tax Invoice</div>
      <div class="mk-mono" style="font-weight:600">${escapeHtml(invoice.number)}</div>
      <div class="mk-sub">${escapeHtml(invoice.date)}</div>
      <div class="mk-badge ${isPaid ? 'paid' : 'due'}">${escapeHtml(String(invoice.status || '').toUpperCase())}</div>
    </div>
  </div>

  <div class="mk-parties">
    <div class="mk-party">
      <div class="mk-lbl">Billed To</div>
      <div class="mk-val">${escapeHtml(patient.name)}</div>
      ${patient.patientId ? `<div class="mk-kv">Patient ID: <span class="mk-mono">${escapeHtml(patient.patientId)}</span></div>` : ''}
      ${ageGender ? `<div class="mk-kv">${escapeHtml(ageGender)}</div>` : ''}
      ${patient.phone ? `<div class="mk-kv">${escapeHtml(patient.phone)}</div>` : ''}
      ${patientContactEmail(patient.email) ? `<div class="mk-kv">${escapeHtml(patientContactEmail(patient.email))}</div>` : ''}
      ${patient.address ? `<div class="mk-kv">${escapeHtml(patient.address)}</div>` : ''}
    </div>
    <div class="mk-party">
      <div class="mk-lbl">Supplied By</div>
      <div class="mk-val">${escapeHtml(clinic.name)}</div>
      ${clinic.gstin ? `<div class="mk-kv">GSTIN: <span class="mk-mono">${escapeHtml(clinic.gstin)}</span></div>` : ''}
      ${clinic.state ? `<div class="mk-kv">Place of Supply: ${escapeHtml(clinic.state)}</div>` : ''}
      ${model.doctorName ? `<div class="mk-kv">Attending: ${escapeHtml(model.doctorName)}</div>` : ''}
      ${model.soldByName ? `<div class="mk-kv">Sold By: <b>${escapeHtml(model.soldByName)}</b></div>` : ''}
    </div>
  </div>

  ${metaBits ? `<div class="mk-meta">${metaBits}</div>` : ''}

  <table class="mk-items">
    <thead><tr>
      <th class="c">#</th><th>Description</th><th class="c">HSN/SAC</th><th class="c">Qty</th>
      <th class="r">Rate</th><th class="r">Disc</th><th class="r">GST %</th>
      <th class="r">Tax Amt</th><th class="r">Amount</th>
    </tr></thead>
    <tbody>${itemRows}</tbody>
  </table>

  <div class="mk-bottom">
    <div class="mk-bottom-l">
      <div class="mk-box">
        <div class="mk-lbl">Amount in Words</div>
        <div class="mk-words">${escapeHtml(amountInWords(totals.total))}</div>
      </div>
      ${paymentRows}
      ${invoice.notes ? `<div class="mk-box"><div class="mk-lbl">Notes</div><div style="font-size:9.5px;white-space:pre-line">${escapeHtml(invoice.notes)}</div></div>` : ''}
    </div>
    <div class="mk-tot">
      <div class="mk-row"><span>Subtotal</span><span>₹ ${money(totals.subtotal)}</span></div>
      ${totals.discount > 0 ? `<div class="mk-row disc"><span>Discount</span><span>-₹ ${money(totals.discount)}</span></div>` : ''}
      <div class="mk-row"><span>Taxable Value</span><span>₹ ${money(totals.taxableValue)}</span></div>
      ${taxRows}
      <div class="mk-row grand"><span>Total Payable</span><span>₹ ${money(totals.total)}</span></div>
      <div class="mk-row"><span>Paid</span><span>₹ ${money(totals.paid)}</span></div>
      ${totals.balance > 0.01
        ? `<div class="mk-row bal"><span>Balance Due</span><span>₹ ${money(totals.balance)}</span></div>`
        : `<div class="mk-row"><span>Balance Due</span><span style="color:#059669;font-weight:700">₹ ${money(0)}</span></div>`}
    </div>
  </div>

  ${auditBlock}


  <div class="mk-foot">
    <div class="mk-terms">${escapeHtml(invoice.terms || 'Refunds and cancellations are governed by the clinic policy communicated at the time of booking. Please retain this invoice for any claim.')}</div>
    <div class="mk-sign"><div class="l">Authorised Signatory</div></div>
  </div>
  <div class="mk-note">Digitally generated · Powered by Medikno${invoice.generatedBy ? ` · Generated by ${escapeHtml(invoice.generatedBy)}` : ''}</div>
</div>`;
};

/** Plain-text summary (WhatsApp / SMS) derived from the SAME model. */
export const renderInvoiceText = (model: InvoiceDocumentModel): string => {
  const { clinic, invoice, patient, items, totals, payments } = model;
  const lines: string[] = [];
  lines.push(`*${clinic.name}*`);
  lines.push(`TAX INVOICE ${invoice.number}`);
  lines.push(`Date: ${invoice.date}`);
  lines.push('');
  lines.push(`Patient: ${patient.name}${patient.patientId ? ` (${patient.patientId})` : ''}`);
  if (model.doctorName) lines.push(`Doctor: ${model.doctorName}`);
  lines.push('');
  lines.push('*Items*');
  items.forEach((it, i) => {
    lines.push(`${i + 1}. ${it.name} — ${it.quantity} x ₹${money(it.unitPrice)} (GST ${pct(it.taxPercent)}%) = ₹${money(it.totalAmount)}`);
  });
  lines.push('');
  lines.push(`Subtotal: ₹${money(totals.subtotal)}`);
  if (totals.discount > 0) lines.push(`Discount: -₹${money(totals.discount)}`);
  lines.push(`Taxable Value: ₹${money(totals.taxableValue)}`);
  if (totals.isInterstate) {
    lines.push(`IGST @ ${pct(totals.gstPercent)}%: ₹${money(totals.igst)}`);
  } else {
    lines.push(`CGST @ ${pct(totals.gstPercent / 2)}%: ₹${money(totals.cgst)}`);
    lines.push(`SGST @ ${pct(totals.gstPercent / 2)}%: ₹${money(totals.sgst)}`);
  }
  lines.push(`*Total: ₹${money(totals.total)}*`);
  lines.push(`In words: ${amountInWords(totals.total)}`);
  if (payments.length) {
    lines.push('');
    lines.push('*Payments*');
    payments.forEach((p) => lines.push(`${titleCase(p.method)}: ₹${money(p.amount)}`));
    lines.push(`Paid: ₹${money(totals.paid)}`);
  }
  if (totals.balance > 0.01) lines.push(`Balance Due: ₹${money(totals.balance)}`);
  if (invoice.terms) { lines.push(''); lines.push(invoice.terms); }
  return lines.join('\n');
};

export { money as formatInvoiceMoney, pct as formatInvoicePercent };
