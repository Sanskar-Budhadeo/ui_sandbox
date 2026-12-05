export interface PdfOptions {
  filename: string;
  patientName?: string;
  reportType?: string;
}

export interface SafePrintOptions {
  documentTitle?: string;
  onBeforePrint?: () => void;
  onAfterPrint?: () => void;
  onError?: (error: Error) => void;
  waitForImages?: boolean;
  maxImageLoadTime?: number;
}

export interface PrintWindowOptions {
  title?: string;
  autoPrint?: boolean;
  closeAfterPrint?: boolean;
}
