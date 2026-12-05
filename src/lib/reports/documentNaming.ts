/**
 * Single naming standard for every Medikno PDF (reports, receipts, invoices).
 *
 * Format (hyphen separated, no spaces / underscores):
 *   DocumentType-CLINICCODE-PatientName-Reference-YYYY-MM-DD.pdf
 *
 * `Reference` is the invoice / receipt number or the analysis type when present.
 * When a reference is supplied the trailing date is omitted so the number stays
 * the last identifying token (Receipt-MK-RaviKumar-INV2026001.pdf).
 */

const CLINIC_CODE_STORAGE_KEY = 'medikno.activeClinicCode';

let activeClinicCode: string | null = null;

/** Called once the clinic bootstrap resolves so every PDF picks up the code. */
export const setActiveClinicCode = (code?: string | null) => {
  const clean = sanitize(code || '');
  activeClinicCode = clean || null;
  try {
    if (clean) localStorage.setItem(CLINIC_CODE_STORAGE_KEY, clean);
    else localStorage.removeItem(CLINIC_CODE_STORAGE_KEY);
  } catch {
    /* storage may be unavailable (private mode) — in-memory value still works */
  }
};

export const getActiveClinicCode = (): string | null => {
  if (activeClinicCode) return activeClinicCode;
  try {
    activeClinicCode = localStorage.getItem(CLINIC_CODE_STORAGE_KEY) || null;
  } catch {
    activeClinicCode = null;
  }
  return activeClinicCode;
};

/** PascalCase-ish token: strips punctuation and spaces, keeps alphanumerics. */
const sanitize = (value: string): string =>
  (value || '')
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((part) => (part.length ? part[0].toUpperCase() + part.slice(1) : ''))
    .join('');

const localDate = (date?: Date | string | null): string => {
  const d = date ? new Date(date) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  return [
    safe.getFullYear(),
    String(safe.getMonth() + 1).padStart(2, '0'),
    String(safe.getDate()).padStart(2, '0'),
  ].join('-');
};

export interface DocumentNameParts {
  documentType: string;
  patientName?: string | null;
  /** Invoice / receipt number, analysis type, or any unique reference. */
  reference?: string | null;
  clinicCode?: string | null;
  /** Defaults to today (local calendar date). */
  date?: Date | string | null;
}

/** Extract 2-4 letter clinic code from clinic name or initials if not explicitly set */
export const deriveClinicCode = (clinicName?: string | null, fallbackCode?: string | null): string => {
  const explicit = (fallbackCode || getActiveClinicCode() || '').trim();
  if (explicit) return explicit.toUpperCase();
  if (!clinicName) return 'MC';
  const clean = clinicName.replace(/^Dr\.?\s*/i, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return clean.slice(0, 3).toUpperCase() || 'MC';
};

export interface ReportFilenameParts {
  reportType: string; // e.g. 'Patient Report' or 'Doctor Report'
  clinicCode?: string | null;
  clinicName?: string | null;
  patientName?: string | null;
  analysisType?: string | null; // e.g. 'Targeted-Skin' or 'Facial-Skin'
  date?: Date | string | null;
}

/**
 * Standard Report Filename (Sr. 76):
 * [Report Type]-[Clinic Code]-[Patient Name]-[Analysis Type]-[Date].pdf
 * Example: Patient Report-PU-Dnyaneshwar Fuse-Targeted-Skin-2026-08-05.pdf
 */
export const buildReportFilename = ({
  reportType,
  clinicCode,
  clinicName,
  patientName,
  analysisType,
  date,
}: ReportFilenameParts): string => {
  const code = sanitize(clinicCode || deriveClinicCode(clinicName));
  const typeClean = (reportType || 'Patient Report').trim().replace(/[-_]+/g, ' ');
  const pName = (patientName || 'Patient').trim().replace(/[-_]+/g, ' ');
  const aType = (analysisType || 'Analysis').trim().replace(/[-_]+/g, ' ');
  const dateStr = localDate(date);

  const cleanSegment = (s: string) => s.replace(/[/\\?%*:|"<>]/g, '').trim();

  return `${cleanSegment(typeClean)}-${cleanSegment(code)}-${cleanSegment(pName)}-${cleanSegment(aType).replace(/\s+/g, '-')}-${dateStr}.pdf`;
};

export interface ReceiptFilenameParts {
  isReceipt?: boolean;
  clinicCode?: string | null;
  clinicName?: string | null;
  patientName?: string | null;
  invoiceNumber?: string | null;
}

/**
 * Standard Receipt / Invoice Filename (Sr. 75):
 * Receipt-[Clinic Code]-[Patient Name]-[Invoice Number].pdf
 * Example: Receipt-PC-DnyaneshwarFuse-INV-26-000117.pdf
 */
export const buildReceiptFilename = ({
  isReceipt = true,
  clinicCode,
  clinicName,
  patientName,
  invoiceNumber,
}: ReceiptFilenameParts): string => {
  const label = isReceipt ? 'Receipt' : 'Invoice';
  const code = deriveClinicCode(clinicName, clinicCode);
  const pName = sanitize(patientName || 'Patient') || 'Patient';
  // Keep the invoice number readable but hyphen separated (INV/26/000117 -> INV-26-000117)
  const invNum = (invoiceNumber || '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const parts = [label, code, pName, invNum].filter(Boolean);
  return `${parts.join('-')}.pdf`;
};


export const buildDocumentFilename = ({
  documentType,
  patientName,
  reference,
  clinicCode,
  date,
}: DocumentNameParts): string => {
  const code = sanitize(clinicCode || getActiveClinicCode() || '');
  const isReceiptOrInvoice = /receipt|invoice/i.test(documentType);

  if (isReceiptOrInvoice) {
    return buildReceiptFilename({
      isReceipt: /receipt/i.test(documentType),
      clinicCode: code,
      patientName,
      invoiceNumber: reference,
    });
  }

  return buildReportFilename({
    reportType: documentType,
    clinicCode: code,
    patientName,
    analysisType: reference,
    date,
  });
};
