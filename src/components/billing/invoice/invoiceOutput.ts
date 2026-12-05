/**
 * invoiceOutput — print + PDF helpers shared by every invoice surface.
 * Both take the SAME model, so the printed page and the PDF are identical to
 * the on-screen preview. Also guards against html2pdf emitting a trailing
 * blank page.
 */
import {
  renderInvoiceHtml,
  buildInvoicePrintDocument,
  type InvoiceDocumentModel,
  type InvoiceDocVariant,
} from './invoiceDocument';
import { generateFilename } from '@/utils/pdfGenerator';
import { getDocLanguage, translateHtml, translateElement } from '@/lib/translation/documentTranslate';
import { buildWatermarkHtml, getWatermarkCss } from '@/lib/print/watermark';
import { getLetterheadInvoiceCss } from '@/lib/print/invoicePrintSettings';

export type InvoicePageSize = 'a4' | 'a5' | 'thermal_80mm';

export interface InvoiceOutputOptions {
  isLetterhead?: boolean;
  letterheadTopMm?: number;
  watermarkSettings?: any;
}

const PAGE_SETUP: Record<InvoicePageSize, { size: string; margin: string; variant: InvoiceDocVariant; jsPdfFormat: any }> = {
  a4: { size: 'A4', margin: '10mm', variant: 'a4', jsPdfFormat: 'a4' },
  a5: { size: 'A5', margin: '7mm', variant: 'a4', jsPdfFormat: 'a5' },
  thermal_80mm: { size: '80mm auto', margin: '4mm', variant: 'compact', jsPdfFormat: [80, 297] },
};

export const printInvoice = async (
  model: InvoiceDocumentModel,
  pageSize: InvoicePageSize = 'a4',
  language: string = getDocLanguage(),
  options?: InvoiceOutputOptions,
) => {
  const setup = PAGE_SETUP[pageSize] || PAGE_SETUP.a4;
  // Open synchronously so the browser doesn't block the popup while translating.
  const w = window.open('', '', 'width=900,height=700');
  if (!w) return;
  w.document.write('<p style="font-family:sans-serif;padding:24px">Preparing invoice…</p>');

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
      console.warn('Invoice print watermark lookup skipped:', e);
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
    renderInvoiceHtml(model, setup.variant, {
      isLetterhead: options?.isLetterhead,
      letterheadTopMm: options?.letterheadTopMm,
      watermarkHtml,
    }),
    `Invoice ${model.invoice.number}`,
    setup.size,
    setup.margin,
    extraCss,
  );
  try { html = await translateHtml(html, language); } catch (e) { console.warn('Invoice translation failed', e); }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  // Give images/fonts a tick to settle, otherwise the logo prints blank.
  setTimeout(() => {
    w.print();
    w.close();
  }, 300);
};

/**
 * Renders the invoice off-screen and exports it as a PDF with NO trailing
 * blank page (html2pdf pads the last page whenever content height lands a
 * fraction over a page boundary — we delete pages that carry no content).
 */
export const downloadInvoicePdf = async (
  model: InvoiceDocumentModel,
  pageSize: InvoicePageSize = 'a4',
  language: string = getDocLanguage(),
  options?: InvoiceOutputOptions,
) => {
  const html2pdf = (await import('html2pdf.js')).default;
  const setup = PAGE_SETUP[pageSize] || PAGE_SETUP.a4;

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
      console.warn('Invoice PDF watermark lookup skipped:', e);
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
  holder.style.position = 'fixed';
  holder.style.left = '-10000px';
  holder.style.top = '0';
  holder.style.background = '#fff';
  holder.innerHTML = buildInvoicePrintDocument(
    renderInvoiceHtml(model, setup.variant, {
      isLetterhead: options?.isLetterhead,
      letterheadTopMm: options?.letterheadTopMm,
      watermarkHtml,
    }),
    `Invoice ${model.invoice.number}`,
    setup.size,
    setup.margin,
    extraCss,
  ).replace(/^[\s\S]*<body>/, '').replace(/<\/body>[\s\S]*$/, '');

  const styleEl = document.createElement('style');
  styleEl.textContent = (await import('./invoiceDocument')).INVOICE_DOC_CSS + '\n' + extraCss;
  holder.appendChild(styleEl);
  document.body.appendChild(holder);
  try { await translateElement(holder, language); } catch (e) { console.warn('Invoice translation failed', e); }

  try {
    const worker = html2pdf()
      .set({
        margin: pageSize === 'thermal_80mm' ? 4 : 10,
        filename: generateFilename(
          model.patient?.name || 'Patient',
          `Invoice_${model.invoice.number}`,
        ),
        image: { type: 'jpeg' as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm', format: setup.jsPdfFormat, orientation: 'portrait' as const },
        pagebreak: { mode: ['css', 'legacy'] },
      } as any)
      .from(holder.firstElementChild as HTMLElement);

    await worker.toPdf().get('pdf').then((pdf: any) => {
      // Only drop a trailing page that is genuinely padding: the content must
      // overflow the previous pages by well under a millimetre. The earlier
      // "needed pages" estimate was aggressive and clipped real content (the
      // computer-generated-invoice footer) off the last page.
      const pageCount = pdf.internal.getNumberOfPages();
      if (pageCount < 2) return;
      const pageHeight = pdf.internal.pageSize.getHeight();
      const pageWidth = pdf.internal.pageSize.getWidth();
      const el = holder.firstElementChild as HTMLElement;
      const contentHeightPx = el.scrollHeight;
      const contentWidthPx = el.scrollWidth || 1;
      const margin = pageSize === 'thermal_80mm' ? 4 : 10;
      const usable = pageHeight - margin * 2;
      const scale = (pageWidth - margin * 2) / contentWidthPx;
      const contentHeightMm = contentHeightPx * scale;
      const overflowOnLastPage = contentHeightMm - (pageCount - 1) * usable;
      if (overflowOnLastPage <= 0.75) pdf.deletePage(pageCount);
    });


    await worker.save();
  } finally {
    document.body.removeChild(holder);
  }
};
