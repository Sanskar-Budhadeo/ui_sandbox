/**
 * ExcelJS-based template writer.
 *
 * SheetJS (used for *reading* uploads) cannot write Excel data validation, so
 * every fill-in template is generated here instead: each column that links to
 * another master gets a real dropdown whose values come from
 *   1. the records that already exist for the clinic, and
 *   2. the rows typed on the sibling tab of the same workbook (formula mirror),
 * so a brand-new clinic can build its masters top-down without typos.
 */
import ExcelJS from 'exceljs';
import type { ColumnMapping } from './BulkUploadDialog';
import { SAMPLE_ROW_MARKER, sampleValue } from './templateBuilder';

/** One data tab of a template workbook. */
export interface TemplateSheetSpec {
  /** Sheet name written into the workbook (must stay importer-matchable). */
  name: string;
  label: string;
  columns: ColumnMapping[];
  /** Reference key this sheet is the source of (e.g. `treatment_category`). */
  providesReference?: string;
  /** Existing rows (clinic + global masters) written under the header as a guide. */
  prefillRows?: Record<string, any>[];
  /** Extra trailing columns used only by the pre-filled rows (id, notes). */
  prefillExtraColumns?: string[];
}

/** Existing database values per reference key, used to seed the dropdowns. */
export type ReferenceLists = Record<string, string[]>;

const LISTS_SHEET = 'Lists';
/** Rows reserved per list column: existing values, then sibling-tab mirror. */
const EXISTING_ROWS = 250;
const MIRROR_ROWS = 200;
/** Rows of each data tab that carry validation. */
const VALIDATED_ROWS = 500;

const canon = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Template column that holds the human key of each parent master. */
const REFERENCE_KEY_COLUMNS: Record<string, string[]> = {
  doctor: ['email', 'doctoremail'],
  branch: ['branchname'],
  procedure: ['procedurename'],
  procedure_type: ['typename', 'proceduretype'],
  treatment_category: ['categoryname'],
  product_category: ['categoryname'],
  brand: ['brandname'],
  inventory_item: ['itemname', 'productname'],
  vendor: ['vendorname'],
  storage_location: ['locationname'],
  service_area: ['areaname', 'roomname'],
  resource: ['resourcename', 'equipmentname'],
  appointment_type: ['typename'],
  consent_template: ['templatename'],
  gst_rate: ['ratecode'],
  hsn_code: ['hsncode', 'hsnsaccode'],
  tax_rate: ['taxname'],
};

const colLetter = (index: number): string => {
  let n = index + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
};

/** Excel-safe sheet name (31 chars, no reserved characters). */
export const safeSheetName = (name: string) =>
  String(name).replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31);

const refLabel = (reference: string) => reference.replace(/_/g, ' ');

const keyColumnIndex = (sheet: TemplateSheetSpec, reference: string): number => {
  const wanted = REFERENCE_KEY_COLUMNS[reference] ?? [];
  const byName = sheet.columns.findIndex((c) => wanted.includes(canon(c.templateColumn)));
  if (byName >= 0) return byName;
  const required = sheet.columns.findIndex((c) => c.required);
  return required >= 0 ? required : 0;
};

/**
 * Builds the workbook: one tab per master, a `Lists` tab holding every dropdown
 * source, and a `Guide` tab documenting each column and where its value lives.
 */
export function buildTemplateWorkbook(
  sheets: TemplateSheetSpec[],
  lists: ReferenceLists,
  options: { title: string; includeSample?: boolean } = { title: 'Masters' }
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Medikno';
  wb.created = new Date();

  // Which references can be mirrored from a tab inside this workbook.
  const providers = new Map<string, TemplateSheetSpec>();
  sheets.forEach((s) => {
    if (s.providesReference) providers.set(s.providesReference, s);
  });

  // Every reference used anywhere in the workbook gets a Lists column.
  const usedReferences: string[] = [];
  sheets.forEach((s) =>
    s.columns.forEach((c) => {
      const ref = c.field?.kind === 'reference' ? c.field.reference : undefined;
      if (ref && !usedReferences.includes(ref)) usedReferences.push(ref);
    })
  );

  const listsSheet = wb.addWorksheet(LISTS_SHEET);
  const listRange = new Map<string, string>();

  usedReferences.forEach((reference, index) => {
    const letter = colLetter(index);
    const header = listsSheet.getCell(`${letter}1`);
    header.value = refLabel(reference);
    header.font = { bold: true };
    listsSheet.getColumn(index + 1).width = 30;

    (lists[reference] ?? []).slice(0, EXISTING_ROWS).forEach((value, i) => {
      listsSheet.getCell(`${letter}${2 + i}`).value = value;
    });

    // Mirror the sibling tab so values typed in this workbook are selectable.
    const provider = providers.get(reference);
    if (provider) {
      const providerLetter = colLetter(keyColumnIndex(provider, reference));
      const quoted = `'${provider.name.replace(/'/g, "''")}'`;
      for (let i = 0; i < MIRROR_ROWS; i += 1) {
        const target = `${providerLetter}${2 + i}`;
        listsSheet.getCell(`${letter}${2 + EXISTING_ROWS + i}`).value = {
          formula: `IFERROR(IF(${quoted}!${target}="","",${quoted}!${target}),"")`,
        } as ExcelJS.CellFormulaValue;
      }
    }

    listRange.set(
      reference,
      `${LISTS_SHEET}!$${letter}$2:$${letter}$${1 + EXISTING_ROWS + (provider ? MIRROR_ROWS : 0)}`
    );
  });

  const guideRows: Array<[string, string, string, string, string, string]> = [];

  sheets.forEach((spec) => {
    const ws = wb.addWorksheet(spec.name);
    const prefill = spec.prefillRows ?? [];
    const extraColumns = prefill.length ? spec.prefillExtraColumns ?? [] : [];
    ws.columns = [
      ...spec.columns.map((c) => c.templateColumn),
      ...extraColumns,
    ].map((header) => ({
      header,
      width: Math.max(16, Math.min(36, header.length + 6)),
    }));
    ws.getRow(1).font = { bold: true };
    ws.getRow(1).alignment = { vertical: 'middle', wrapText: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];

    // Rows that already exist (clinic + global masters) are written first as a
    // read-only guide; their marker column keeps the importer from re-adding them.
    prefill.forEach((row) => {
      ws.addRow([
        ...spec.columns.map((c) => row[c.templateColumn] ?? ''),
        ...extraColumns.map((c) => row[c] ?? ''),
      ]);
    });
    const firstBlankRow = 2 + prefill.length;
    if (prefill.length) {
      for (let row = 2; row < firstBlankRow; row += 1) {
        ws.getRow(row).font = { italic: true, color: { argb: 'FF6B7280' } };
      }
    }

    spec.columns.forEach((column, colIndex) => {
      const letter = colLetter(colIndex);
      const field = column.field;
      let expected = 'Text';
      let comesFrom = 'Typed in this tab';

      if (field?.kind === 'reference' && field.reference) {
        const range = listRange.get(field.reference);
        const provider = providers.get(field.reference);
        comesFrom = provider
          ? `"${provider.label}" tab (or an existing ${refLabel(field.reference)})`
          : `Existing ${refLabel(field.reference)} in Medikno`;
        expected = `Pick from the ${refLabel(field.reference)} list`;
        if (range) {
          for (let row = firstBlankRow; row <= firstBlankRow + VALIDATED_ROWS; row += 1) {
            ws.getCell(`${letter}${row}`).dataValidation = {
              type: 'list',
              allowBlank: true,
              formulae: [range],
              showInputMessage: true,
              promptTitle: refLabel(field.reference),
              prompt: comesFrom,
              // Warn instead of blocking so bulk pastes are never rejected.
              showErrorMessage: true,
              errorStyle: 'warning',
              errorTitle: 'Not in the list yet',
              error: `This value must exist as a ${refLabel(field.reference)} before import.`,
            };
          }
        }
      } else if (field?.kind === 'select' && (field.options ?? []).length) {
        const options = (field.options ?? []).map((o) => String(o));
        expected = `One of: ${options.join(', ')}`;
        for (let row = firstBlankRow; row <= firstBlankRow + VALIDATED_ROWS; row += 1) {
          ws.getCell(`${letter}${row}`).dataValidation = {
            type: 'list',
            allowBlank: !column.required,
            formulae: [`"${options.join(',').slice(0, 250)}"`],
          };
        }
      } else if (field?.kind === 'boolean') {
        expected = 'Yes / No';
        for (let row = firstBlankRow; row <= firstBlankRow + VALIDATED_ROWS; row += 1) {
          ws.getCell(`${letter}${row}`).dataValidation = {
            type: 'list',
            allowBlank: !column.required,
            formulae: ['"Yes,No"'],
          };
        }
      } else if (field?.kind === 'date') {
        expected = 'Date (YYYY-MM-DD)';
      } else if (field?.kind === 'time') {
        expected = 'Time (HH:MM, 24h)';
      } else if (field?.kind === 'number') {
        expected = 'Number';
      }

      guideRows.push([
        spec.label,
        column.templateColumn,
        column.required ? 'Yes' : 'Optional',
        expected,
        comesFrom,
        column.description ?? '',
      ]);
    });

    if (options.includeSample !== false) {
      const sample = wb.addWorksheet(safeSheetName(`Sample ${spec.label}`));
      sample.columns = [...spec.columns, { templateColumn: 'Notes' } as ColumnMapping].map((c) => ({
        header: c.templateColumn,
        width: Math.max(16, Math.min(36, c.templateColumn.length + 6)),
      }));
      sample.getRow(1).font = { bold: true };
      [0, 1].forEach((variant) => {
        sample.addRow([
          ...spec.columns.map((c) => sampleValue(c, variant)),
          SAMPLE_ROW_MARKER,
        ]);
      });
    }
  });

  const guide = wb.addWorksheet('Guide');
  guide.columns = [
    { header: 'Tab', width: 26 },
    { header: 'Column', width: 30 },
    { header: 'Required', width: 12 },
    { header: 'Expected value', width: 40 },
    { header: 'Comes from', width: 44 },
    { header: 'Notes', width: 56 },
  ];
  guide.getRow(1).font = { bold: true };
  guideRows.forEach((r) => guide.addRow(r));
  guide.addRow([]);
  guide.addRow([`How to fill the ${options.title} workbook`]);
  [
    'Grey italic rows at the top of a tab already exist: global masters first, then this clinic\u2019s own rows.',
    'Those rows show the "Reference ID" (database id) and a Notes marker — the importer skips any row whose Notes say "delete this row before import", so they can never be duplicated.',
    'Copy a global master value into a linked column instead of re-typing it; delete the grey rows before uploading if you prefer a clean sheet.',
    'Add your new records in the first empty row below the grey block.',
    'Fill the tabs top to bottom — a tab can only link to values that exist above it.',
    'Linked columns have a dropdown: pick a value instead of typing it.',
    'The dropdown shows records already in Medikno plus the rows you type on the source tab.',
    'Keep header rows exactly as-is; "Sample …" tabs are ignored by the importer.',
    'Inventory: "Item Category" is the stock TYPE (consumable, medicine, cosmetic, equipment) and is different from "Product Category", which is the catalogue placement (e.g. Skin Care > Cleansers). Never type a catalogue name into Item Category.',
    'Upload the workbook back into the onboarding checklist and review the link check before importing.',
  ].forEach((line, i) => guide.addRow([`${i + 1}. ${line}`]));

  return wb;
}

const safeName = (label: string) =>
  label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Writes the workbook to the user's downloads folder. */
export async function downloadTemplateWorkbook(
  sheets: TemplateSheetSpec[],
  lists: ReferenceLists,
  fileLabel: string,
  options?: { includeSample?: boolean }
) {
  const wb = buildTemplateWorkbook(sheets, lists, {
    title: fileLabel,
    includeSample: options?.includeSample,
  });
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `medikno_${safeName(fileLabel)}_template.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
