import html2pdf from 'html2pdf.js';
import { buildDocumentFilename } from '@/lib/reports/documentNaming';
import { normalizeElementForA4, waitForContainerImages } from './documentRenderer';
import type { PdfOptions } from './types';

// A4 @ 96dpi is 794px wide. Scale 3 + lossless PNG gives crisp text rendering.
const defaultPdfOptions = {
  margin: [8, 8, 8, 8] as [number, number, number, number],
  image: { type: 'png' as const, quality: 1 },
  html2canvas: {
    scale: Math.min(3, Math.max(2, window.devicePixelRatio || 1) + 1),
    useCORS: true,
    allowTaint: false,
    imageTimeout: 15000,
    backgroundColor: '#ffffff',
    logging: false,
    letterRendering: true,
    windowWidth: 794,
    width: 794,
    scrollX: 0,
    scrollY: 0,
    onclone: (_doc: Document, element: HTMLElement) => {
      normalizeElementForA4(element);
    },
  },
  jsPDF: {
    unit: 'mm',
    format: 'a4',
    orientation: 'portrait' as const,
    compress: true,
  },
  pagebreak: {
    mode: ['css', 'legacy'],
    avoid: ['tr', 'img', 'table', '[data-rx-footer]', '[data-rx-disclaimer]'],
  },
};

/**
 * Render a DOM element to a PDF and trigger save/download.
 * Uses Capacitor native Filesystem when running inside mobile apps.
 */
export const generatePdfFromElement = async (
  element: HTMLElement,
  options: PdfOptions,
): Promise<void> => {
  const { filename } = options;

  await waitForContainerImages(element);
  const blob = await generatePdfBlob(element, filename);
  if (!blob) throw new Error('Failed to generate PDF');

  const { savePdfBlob } = await import('@/lib/reports/savePdfFile');
  const result = await savePdfBlob(blob, filename);
  if (result.ok === false) throw new Error(result.error);
};

/**
 * Generate a PDF Blob from a DOM element without auto-downloading.
 */
export const generatePdfBlob = async (
  element: HTMLElement,
  filename: string,
  margins?: [number, number, number, number],
): Promise<Blob | null> => {
  const pdfOptions = {
    ...defaultPdfOptions,
    ...(margins ? { margin: margins } : {}),
    filename,
  };

  try {
    const pdf = await html2pdf().set(pdfOptions).from(element).outputPdf('blob');
    return pdf as Blob;
  } catch (error) {
    console.error('Error generating PDF blob:', error);
    return null;
  }
};

/**
 * Single filename standard for every Medikno document (reports, receipts, invoices).
 */
export const generateFilename = (
  patientName: string,
  documentType: string,
): string => {
  const raw = (documentType || 'Document').trim();
  const match = raw.match(/^([A-Za-z]+)[_\s-](.*\d.*)$/);
  return buildDocumentFilename({
    documentType: match ? match[1] : raw,
    reference: match ? match[2] : undefined,
    patientName: (patientName || '').replace(/[_\s-]*patient$/i, ''),
  });
};
