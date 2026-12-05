/**
 * Adapter module: Re-exports unified PDF generator from @/shared/lib/pdf
 */
export {
  generatePdfFromElement,
  generatePdfBlob,
  generateFilename,
} from '@/shared/lib/pdf';

export type { PdfOptions } from '@/shared/lib/pdf';
