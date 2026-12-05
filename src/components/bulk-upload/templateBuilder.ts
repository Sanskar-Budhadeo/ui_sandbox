/**
 * Builds ready-to-fill master sheet templates (and validation error reports)
 * from a master importer's own column definitions, so every checklist item can
 * hand a deployment officer a workbook that imports without editing headers.
 */
import * as XLSX from 'xlsx';
import type { ColumnMapping, ValidationResult } from './BulkUploadDialog';

/** Marker written into the sample sheet so the importer never ingests examples. */
export const SAMPLE_ROW_MARKER = 'EXAMPLE - delete this row';

const canon = (s: string) => s.toLowerCase().replace(/[\s_*]+/g, '');

const REFERENCE_SAMPLES: Record<string, string> = {
  doctor: 'dr.sharma@clinic.in',
  branch: 'Andheri West',
  procedure: 'HydraFacial',
  procedure_type: 'Facial Treatments',
  treatment_category: 'Skin',
  product_category: 'Consumables',
  brand: 'Cetaphil',
  inventory_item: 'Lidocaine 2% Gel',
  vendor: 'Meditech Distributors',
  storage_location: 'Main Store',
  service_area: 'Procedure Room 1',
  resource: 'Q-Switch Laser',
  appointment_type: 'Consultation',
  consent_template: 'Laser Treatment Consent',
  gst_rate: '18',
  hsn_code: '3004',
  tax_rate: 'GST 18%',
};

const TEXT_SAMPLES: Array<[RegExp, string]> = [
  [/email/, 'name@clinic.in'],
  [/phone|mobile|contact(number)?/, '9876543210'],
  [/gstin/, '27ABCDE1234F1Z5'],
  [/statecode/, '27'],
  [/pincode|postal/, '400053'],
  [/city/, 'Pune'],
  [/address/, '101, Main Road, Pune'],
  [/licen[cs]e/, 'MMC-2011-45678'],
  [/registrationnumber/, 'MH12345'],
  [/code$/, 'ABC01'],
  [/prefix/, 'INV'],
  [/sku|barcode/, 'SKU-00123'],
  [/batch/, 'B2026-114'],
  [/unit(ofmeasure)?$|uom/, 'Piece'],
  [/strength/, '10 mg'],
  [/dosageform|form$/, 'Tablet'],
  [/genericname|composition|salt/, 'Paracetamol'],
  [/frequency/, '1-0-1'],
  [/duration$/, '5 days'],
  [/specialis|specializ/, 'Dermatology'],
  [/qualification|credential|degree/, 'MBBS, MD'],
  [/designation|role/, 'Consultant'],
  [/description|notes|remarks/, 'Optional free-text note'],
  [/reason/, 'Annual maintenance'],
  [/chiefcomplaint/, 'Itchy red patches on both forearms x 3 weeks'],
  [/^history$|historyof/, 'Started after sun exposure, no fever, no prior treatment'],
  [/examinationfindings/, 'Erythematous scaly plaques, 4x3 cm, both forearms'],
  [/diagnosis/, 'Contact dermatitis | Xerosis'],
  [/treatmentplan/, 'Topical steroid twice daily x 2 weeks, emollient'],
  [/medication/, 'Tab Levocetirizine 5mg - 0-0-1 x 7 days | Cream Mometasone - OD x 14 days'],
  [/status/, 'Active'],
  [/currency/, 'INR'],
  [/colour|color/, '#10b981'],
];

const NUMBER_SAMPLES: Array<[RegExp, string]> = [
  [/percent|gst|tax|discount/, '18'],
  [/minutes|duration/, '30'],
  [/days/, '30'],
  [/sessions/, '6'],
  [/quantity|qty|stock|level|capacity/, '10'],
  [/order|sequence|index/, '1'],
  [/fee|price|amount|mrp|cost|rate/, '1500'],
  [/experience/, '8'],
];

const pad = (n: number) => String(n).padStart(2, '0');
const isoOffset = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** A realistic example value for one template column. */
export function sampleValue(column: ColumnMapping, variant = 0): string {
  const key = canon(column.templateColumn);
  const field = column.field;

  if (field?.kind === 'reference') {
    return REFERENCE_SAMPLES[field.reference ?? ''] ?? 'Existing master name';
  }
  if (field?.kind === 'select') {
    const options = field.options ?? [];
    return options.length ? options[variant % options.length] : '';
  }
  if (field?.kind === 'boolean') return variant === 0 ? 'Yes' : 'No';
  if (field?.kind === 'time') return variant === 0 ? '10:00' : '19:00';
  if (field?.kind === 'date') {
    if (/expiry|validuntil|validtill|effectiveuntil/.test(key)) return isoOffset(365);
    return isoOffset(0);
  }
  if (field?.kind === 'number') {
    const hit = NUMBER_SAMPLES.find(([re]) => re.test(key));
    return hit ? hit[1] : '1';
  }

  const textHit = TEXT_SAMPLES.find(([re]) => re.test(key));
  if (textHit) return textHit[1];

  if (/name$/.test(key)) {
    const label = column.templateColumn.replace(/\s*\*/g, '').replace(/\s*Name$/i, '').trim();
    return variant === 0 ? `Sample ${label || 'Record'}` : `Sample ${label || 'Record'} 2`;
  }
  return column.description?.split('.')[0]?.slice(0, 40) || 'Sample value';
}

const typeLabel = (column: ColumnMapping): string => {
  switch (column.field?.kind) {
    case 'reference':
      return `Must match an existing ${(column.field.reference ?? 'master').replace(/_/g, ' ')}`;
    case 'boolean':
      return 'Yes / No';
    case 'number':
      return 'Number';
    case 'date':
      // Column headers that already state the format take precedence
      if (/DD[\s._-]*MM[\s._-]*YYYY/i.test(column.templateColumn)) return 'Date (DD-MM-YYYY)';
      return 'Date (YYYY-MM-DD)';
    case 'time':
      return 'Time (HH:MM, 24h)';
    case 'select':
      return `One of: ${(column.field.options ?? []).join(', ')}`;
    default:
      return 'Text';
  }
};

/**
 * Workbook with three sheets:
 *  - `Data`   headers only — fill this one and upload it
 *  - `Sample` the same headers with two filled example rows (never imported)
 *  - `Guide`  per-column rules: required, type, dependency, example
 */
export function buildMasterTemplateWorkbook(
  columns: ColumnMapping[],
  label: string
): XLSX.WorkBook {
  const headers = columns.map((c) => c.templateColumn);
  const wb = XLSX.utils.book_new();

  const dataSheet = XLSX.utils.aoa_to_sheet([headers]);
  dataSheet['!cols'] = headers.map((h) => ({ wch: Math.max(14, Math.min(34, h.length + 6)) }));
  XLSX.utils.book_append_sheet(wb, dataSheet, 'Data');

  const sampleRows = [0, 1].map((variant) => [
    ...columns.map((c) => sampleValue(c, variant)),
    SAMPLE_ROW_MARKER,
  ]);
  const sampleSheet = XLSX.utils.aoa_to_sheet([[...headers, 'Notes'], ...sampleRows]);
  sampleSheet['!cols'] = [...headers, 'Notes'].map((h) => ({
    wch: Math.max(14, Math.min(34, h.length + 6)),
  }));
  XLSX.utils.book_append_sheet(wb, sampleSheet, 'Sample');

  const guide = [
    ['Column', 'Required', 'Expected value', 'Example', 'Notes'],
    ...columns.map((c) => [
      c.templateColumn,
      c.required ? 'Yes' : 'Optional',
      typeLabel(c),
      sampleValue(c),
      c.description ?? '',
    ]),
    [],
    [`How to use this ${label} template`],
    ['1. Fill your rows in the "Data" sheet — keep the header row exactly as-is.'],
    ['2. The "Sample" sheet shows filled examples; it is ignored by the importer.'],
    ['3. Columns marked Required must have a value in every row.'],
    ['4. Columns that reference another master must match a record that already exists.'],
    ['5. Upload the file back into the same checklist item and review the validation preview.'],
  ];
  const guideSheet = XLSX.utils.aoa_to_sheet(guide);
  guideSheet['!cols'] = [{ wch: 30 }, { wch: 12 }, { wch: 42 }, { wch: 26 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, guideSheet, 'Guide');

  return wb;
}

const safeName = (label: string) =>
  label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Downloads the fill-in template for one master. */
export function downloadMasterTemplate(columns: ColumnMapping[], label: string) {
  const wb = buildMasterTemplateWorkbook(columns, label);
  XLSX.writeFile(wb, `medikno_${safeName(label)}_template.xlsx`);
}

/**
 * Downloads a row-level error report: one row per rejected/flagged sheet row
 * with its status, the reason, and the original values so it can be corrected
 * and re-uploaded directly.
 */
export function downloadValidationErrorReport(
  results: ValidationResult[],
  columns: ColumnMapping[],
  label: string,
  extra?: { missingHeaders?: string[] }
) {
  const flagged = results.filter((r) => r.status !== 'valid');
  const headers = ['Sheet Row', 'Status', 'Problem', ...columns.map((c) => c.templateColumn)];
  const rows = flagged.map((r) => [
    r.row,
    r.status === 'error' ? 'Error — not imported' : 'Warning — imported',
    r.message ?? '',
    ...columns.map((c) => String(r.data?.[c.templateColumn] ?? '')),
  ]);

  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  sheet['!cols'] = headers.map((h, i) => ({ wch: i === 2 ? 52 : Math.max(14, h.length + 6) }));
  XLSX.utils.book_append_sheet(wb, sheet, 'Errors');

  const summary: any[][] = [
    ['Master', label],
    ['Generated at', new Date().toLocaleString()],
    ['Rows checked', results.length],
    ['Errors', results.filter((r) => r.status === 'error').length],
    ['Warnings', results.filter((r) => r.status === 'warning').length],
  ];
  if (extra?.missingHeaders?.length) {
    summary.push([], ['Missing required columns'], ...extra.missingHeaders.map((h) => [h]));
  }
  const summarySheet = XLSX.utils.aoa_to_sheet(summary);
  summarySheet['!cols'] = [{ wch: 26 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  XLSX.writeFile(wb, `medikno_${safeName(label)}_import_errors.xlsx`);
}
