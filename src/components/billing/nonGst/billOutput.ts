/**
 * Print / PDF entry point that picks the right document:
 *  - GST clinic  -> existing tax-invoice functions (unchanged)
 *  - No-GST clinic -> Receipt (renderReceiptHtml)
 */
import { printInvoice, downloadInvoicePdf, type InvoicePageSize, type InvoiceOutputOptions } from '../invoice/invoiceOutput';
import { buildInvoicePrintDocument, INVOICE_DOC_CSS, type InvoiceDocumentModel } from '../invoice/invoiceDocument';
import { renderReceiptHtml } from './receiptDocument';
import { generateFilename } from '@/utils/pdfGenerator';
import { translateHtml, translateElement } from '@/lib/translation/documentTranslate';
import { buildWatermarkHtml, getWatermarkCss } from '@/lib/print/watermark';
import { getLetterheadInvoiceCss } from '@/lib/print/invoicePrintSettings';

const SETUP: Record<InvoicePageSize, { size: string; margin: string; compact: boolean; fmt: any }> = {
  a4: { size: 'A4', margin: '10mm', compact: false, fmt: 'a4' },
  a5: { size: 'A5', margin: '7mm', compact: false, fmt: 'a5' },
  thermal_80mm: { size: '80mm auto', margin: '4mm', compact: true, fmt: [80, 297] },
};

export const printReceipt = async (model: InvoiceDocumentModel, pageSize: InvoicePageSize = 'a4', language = 'en', options?: InvoiceOutputOptions) => {
  const s = SETUP[pageSize] || SETUP.a4;
  const w = window.open('', '', 'width=900,height=700');
  if (!w) return;
  w.document.write('<p style="font-family:sans-serif;padding:24px">Preparing receipt…</p>');

  let wmSettings = options?.watermarkSettings;
  let wmLogo = model.clinic.logoUrl;
  let wmName = model.clinic.name;
  if (!wmSettings) {
    try {
      const { fetchClinicWatermarkSettings } = await import('@/hooks/useClinicWatermarkSettings');
      const wmRes = await fetchClinicWatermarkSettings(model.clinic?.id);
      wmSettings = wmRes.settings;
      if (!wmLogo) wmLogo = wmRes.clinicLogoUrl;
      if (!wmName) wmName = wmRes.clinicName;
    } catch (e) {
      console.warn('Receipt print watermark lookup skipped:', e);
    }
  }

  const watermarkHtml = buildWatermarkHtml(wmSettings, 'invoices', {
    clinicLogoUrl: wmLogo,
    clinicName: wmName,
  });
  const watermarkCss = getWatermarkCss(wmSettings, 'invoices', {
    clinicLogoUrl: wmLogo,
    clinicName: wmName,
  });
  const letterheadCss = getLetterheadInvoiceCss(options?.isLetterhead ? 'letterhead' : 'standard', options?.letterheadTopMm);
  const extraCss = `${watermarkCss}\n${letterheadCss}`;

  let html = buildInvoicePrintDocument(
    renderReceiptHtml(model, s.compact ? 'compact' : 'a4', {
      isLetterhead: options?.isLetterhead,
      letterheadTopMm: options?.letterheadTopMm,
      watermarkHtml,
    }),
    `Receipt ${model.invoice.number}`,
    s.size,
    s.margin,
    extraCss,
  );
  try { html = await translateHtml(html, language); } catch (e) { console.warn('Receipt translation failed', e); }
  w.document.open(); w.document.write(html); w.document.close(); w.focus();
  setTimeout(() => { w.print(); w.close(); }, 300);
};

export const downloadReceiptPdf = async (model: InvoiceDocumentModel, pageSize: InvoicePageSize = 'a4', language = 'en', options?: InvoiceOutputOptions) => {
  const html2pdf = (await import('html2pdf.js')).default;
  const s = SETUP[pageSize] || SETUP.a4;

  let wmSettings = options?.watermarkSettings;
  let wmLogo = model.clinic.logoUrl;
  let wmName = model.clinic.name;
  if (!wmSettings) {
    try {
      const { fetchClinicWatermarkSettings } = await import('@/hooks/useClinicWatermarkSettings');
      const wmRes = await fetchClinicWatermarkSettings(model.clinic?.id);
      wmSettings = wmRes.settings;
      if (!wmLogo) wmLogo = wmRes.clinicLogoUrl;
      if (!wmName) wmName = wmRes.clinicName;
    } catch (e) {
      console.warn('Receipt PDF watermark lookup skipped:', e);
    }
  }

  const watermarkHtml = buildWatermarkHtml(wmSettings, 'invoices', {
    clinicLogoUrl: wmLogo,
    clinicName: wmName,
  });
  const watermarkCss = getWatermarkCss(wmSettings, 'invoices', {
    clinicLogoUrl: wmLogo,
    clinicName: wmName,
  });
  const letterheadCss = getLetterheadInvoiceCss(options?.isLetterhead ? 'letterhead' : 'standard', options?.letterheadTopMm);
  const extraCss = `${watermarkCss}\n${letterheadCss}`;

  const holder = document.createElement('div');
  Object.assign(holder.style, { position: 'fixed', left: '-10000px', top: '0', background: '#fff' });
  holder.innerHTML = buildInvoicePrintDocument(
    renderReceiptHtml(model, s.compact ? 'compact' : 'a4', {
      isLetterhead: options?.isLetterhead,
      letterheadTopMm: options?.letterheadTopMm,
      watermarkHtml,
    }),
    `Receipt ${model.invoice.number}`,
    s.size,
    s.margin,
    extraCss,
  );
  const styleEl = document.createElement('style');
  styleEl.textContent = INVOICE_DOC_CSS;
  holder.appendChild(styleEl);
  document.body.appendChild(holder);
  try { await translateElement(holder, language); } catch (e) { console.warn('Receipt translation failed', e); }
  try {
    await html2pdf().set({
      margin: s.compact ? 4 : 10,
      filename: generateFilename(model.patient?.name || 'Patient', `Receipt_${model.invoice.number}`),
      image: { type: 'jpeg' as const, quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: s.fmt, orientation: 'portrait' as const },
    } as any).from(holder.firstElementChild as HTMLElement).save();
  } finally {
    document.body.removeChild(holder);
  }
};

export const printBill = (model: InvoiceDocumentModel, isNoGst: boolean, pageSize: InvoicePageSize = 'a4', language = 'en', options?: InvoiceOutputOptions) =>
  isNoGst ? printReceipt(model, pageSize, language, options) : printInvoice(model, pageSize, language, options);

export const downloadBillPdf = (model: InvoiceDocumentModel, isNoGst: boolean, pageSize: InvoicePageSize = 'a4', language = 'en', options?: InvoiceOutputOptions) =>
  isNoGst ? downloadReceiptPdf(model, pageSize, language, options) : downloadInvoicePdf(model, pageSize, language, options);
