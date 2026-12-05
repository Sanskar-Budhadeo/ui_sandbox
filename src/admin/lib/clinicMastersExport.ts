/**
 * Super-admin exports used to seed training / template data:
 *
 *  1. `exportLiveClinicsWorkbook` — the list of live (active) clinics, so a
 *     deployment manager can pick a reference clinic to copy from.
 *  2. `exportClinicMastersWorkbook` — every master table of one clinic, one
 *     sheet per master, in the same order as the onboarding checklist. The
 *     result reads like a filled-in onboarding workbook and can be used as the
 *     training template for the next clinic.
 */
import ExcelJS from 'exceljs';
import { supabase } from '@/integrations/supabase/client';
import { ONBOARDING_CHECKLIST } from '@/shared/lib/onboarding/onboardingChecklist';

/** Internal plumbing that must never appear in a training template. */
const HIDDEN_COLUMNS = new Set([
  'id',
  'clinic_id',
  'created_at',
  'updated_at',
  'created_by',
  'updated_by',
  'deleted_at',
  'search_vector',
  'embedding',
  'tenant_id',
  // Raw foreign keys are replaced by readable names below.
  'treatment_category_id',
  'procedure_type_id',
  'doctor_id',
  'procedure_id',
]);

const MAX_ROWS_PER_SHEET = 2000;

/**
 * Readable replacements for the foreign keys hidden above. Without this the
 * export shows raw uuids (or nothing) where the importer expects a name/email,
 * which is why "Procedure Type" looked wrong in earlier downloads. Treatment
 * categories and procedure types are frequently GLOBAL masters (clinic_id is
 * null), so the lookups must not be scoped to the clinic.
 */
async function buildFkLabelMaps() {
  const [cats, types, profiles, procedures] = await Promise.all([
    supabase.from('treatment_categories').select('id, category_name').limit(5000),
    supabase.from('procedure_types').select('id, type_name').limit(5000),
    supabase.from('profiles').select('id, email, full_name').limit(5000),
    supabase.from('clinic_procedures').select('id, procedure_name').limit(5000),
  ]);
  const toMap = (rows: any[] | null, key: string) =>
    new Map<string, string>((rows || []).map((r: any) => [r.id, String(r[key] ?? '')]));
  return {
    treatment_category_id: { column: 'Treatment Category', map: toMap(cats.data, 'category_name') },
    procedure_type_id: { column: 'Procedure Type', map: toMap(types.data, 'type_name') },
    doctor_id: {
      column: 'Doctor Email',
      map: new Map<string, string>(
        (profiles.data || []).map((p: any) => [p.id, String(p.email || p.full_name || '')]),
      ),
    },
    procedure_id: { column: 'Procedure Name', map: toMap(procedures.data, 'procedure_name') },
  } as Record<string, { column: string; map: Map<string, string> }>;
}

/** Adds readable columns for every hidden foreign key present on the row. */
const withFkLabels = (
  rows: Record<string, any>[],
  labels: Record<string, { column: string; map: Map<string, string> }>,
) =>
  rows.map((row) => {
    const extra: Record<string, any> = {};
    Object.entries(labels).forEach(([fk, { column, map }]) => {
      if (fk in row) extra[column] = row[fk] ? map.get(String(row[fk])) ?? '' : '';
    });
    return { ...extra, ...row };
  });


const sanitizeSheetName = (name: string, used: Set<string>) => {
  let base = name.replace(/[\\/*?:[\]]/g, ' ').trim().slice(0, 28) || 'Sheet';
  let candidate = base;
  let i = 2;
  while (used.has(candidate.toLowerCase())) {
    candidate = `${base.slice(0, 25)} ${i++}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
};

const cellValue = (value: any) => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return value;
};

const download = async (workbook: ExcelJS.Workbook, filename: string) => {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const styleHeader = (sheet: ExcelJS.Worksheet) => {
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF10B981' } };
  header.alignment = { vertical: 'middle' };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.columns.forEach((column) => {
    let width = 14;
    column.eachCell?.({ includeEmpty: false }, (cell) => {
      width = Math.min(48, Math.max(width, String(cell.value ?? '').length + 2));
    });
    column.width = width;
  });
};

const writeSheet = (
  workbook: ExcelJS.Workbook,
  used: Set<string>,
  name: string,
  rows: Record<string, any>[],
  note?: string,
) => {
  const sheet = workbook.addWorksheet(sanitizeSheetName(name, used));
  const columns = Object.keys(rows[0] ?? {}).filter((c) => !HIDDEN_COLUMNS.has(c));
  if (!columns.length) {
    sheet.addRow([note || 'No data configured for this clinic']);
    return sheet;
  }
  sheet.addRow(columns);
  rows.slice(0, MAX_ROWS_PER_SHEET).forEach((row) => {
    sheet.addRow(columns.map((c) => cellValue(row[c])));
  });
  styleHeader(sheet);
  return sheet;
};

// ---------------------------------------------------------------------------
// 1. Live clinics list
// ---------------------------------------------------------------------------

export async function exportLiveClinicsWorkbook(options?: { includeInactive?: boolean }) {
  let query = supabase
    .from('clinics')
    .select('clinic_name, clinic_code, address, phone, email, gstin, branch_mode, is_active, created_at')
    .order('clinic_name');
  if (!options?.includeInactive) query = query.eq('is_active', true);

  const { data, error } = await query;
  if (error) throw error;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Medikno';
  const used = new Set<string>();
  const rows = (data || []).map((c: any) => ({
    'Clinic name': c.clinic_name,
    'Clinic code': c.clinic_code,
    Address: c.address,
    Phone: c.phone,
    Email: c.email,
    GSTIN: c.gstin,
    'Branch mode': c.branch_mode,
    Status: c.is_active ? 'Live' : 'Inactive',
    'Onboarded on': c.created_at ? String(c.created_at).slice(0, 10) : '',
  }));

  writeSheet(workbook, used, 'Live clinics', rows.length ? rows : [{ 'Clinic name': '' }]);
  await download(
    workbook,
    `medikno-live-clinics-${new Date().toISOString().slice(0, 10)}.xlsx`,
  );
  return rows.length;
}

// ---------------------------------------------------------------------------
// 2. All masters of one clinic
// ---------------------------------------------------------------------------

/** Tables scoped by branch instead of clinic. */
const BRANCH_SCOPED = new Set([
  'branch_business_hours',
  'branch_holidays',
  'branch_booking_settings',
  'branch_service_prices',
]);

export interface ClinicMastersExportResult {
  sheets: number;
  totalRows: number;
  skipped: string[];
}

export async function exportClinicMastersWorkbook(
  clinicId: string,
  clinicName: string,
  onProgress?: (label: string) => void,
): Promise<ClinicMastersExportResult> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Medikno';
  const used = new Set<string>();

  // Cover sheet
  const cover = workbook.addWorksheet(sanitizeSheetName('Guide', used));
  cover.addRow(['Medikno — clinic master export']);
  cover.addRow(['Clinic', clinicName]);
  cover.addRow(['Exported', new Date().toLocaleString('en-IN')]);
  cover.addRow([]);
  cover.addRow([
    'Use this workbook as a filled-in reference while onboarding or training on a new clinic.',
  ]);
  cover.addRow([
    'Each sheet is one onboarding-checklist master. Internal ids, timestamps and clinic ids are removed,',
  ]);
  cover.addRow([
    'so values stay human readable — the same form the onboarding import template expects.',
  ]);
  cover.getRow(1).font = { bold: true, size: 14 };
  cover.getColumn(1).width = 100;
  cover.getColumn(2).width = 40;

  // Branch ids for branch-scoped masters
  const { data: branches } = await supabase
    .from('clinic_branches')
    .select('id, branch_name')
    .eq('clinic_id', clinicId);
  const branchIds = (branches || []).map((b: any) => b.id);
  const branchNames = new Map<string, string>((branches || []).map((b: any) => [b.id, b.branch_name]));

  const fkLabels = await buildFkLabelMaps();
  const skipped: string[] = [];
  let totalRows = 0;
  let sheets = 0;
  const seenTables = new Set<string>();

  for (const group of ONBOARDING_CHECKLIST) {
    for (const item of group.items) {
      if (seenTables.has(item.table)) continue;
      seenTables.add(item.table);
      onProgress?.(item.label);

      try {
        let rows: any[] = [];
        if (BRANCH_SCOPED.has(item.table)) {
          if (!branchIds.length) {
            skipped.push(`${item.label} (no branches)`);
            continue;
          }
          const { data, error } = await (supabase.from(item.table as any) as any)
            .select('*')
            .in('branch_id', branchIds)
            .limit(MAX_ROWS_PER_SHEET);
          if (error) throw error;
          rows = (data || []).map((r: any) => ({
            branch: branchNames.get(r.branch_id) || r.branch_id,
            ...r,
          }));
        } else if (item.global) {
          const { data, error } = await (supabase.from(item.table as any) as any)
            .select('*')
            .limit(MAX_ROWS_PER_SHEET);
          if (error) throw error;
          rows = data || [];
        } else {
          const builder = (supabase.from(item.table as any) as any).select('*');
          const { data, error } = item.globalCapable
            ? await builder.or(`clinic_id.eq.${clinicId},clinic_id.is.null`).limit(MAX_ROWS_PER_SHEET)
            : await builder.eq('clinic_id', clinicId).limit(MAX_ROWS_PER_SHEET);
          if (error) throw error;
          rows = data || [];
        }

        if (!rows.length) {
          skipped.push(item.label);
          continue;
        }
        writeSheet(workbook, used, item.label, withFkLabels(rows, fkLabels));
        sheets += 1;
        totalRows += rows.length;
      } catch (e: any) {
        console.warn(`[clinic masters export] skipped ${item.table}:`, e?.message || e);
        skipped.push(`${item.label} (not accessible)`);
      }
    }
  }

  if (skipped.length) {
    const sheet = workbook.addWorksheet(sanitizeSheetName('Empty masters', used));
    sheet.addRow(['Masters with no data for this clinic']);
    sheet.getRow(1).font = { bold: true };
    skipped.forEach((label) => sheet.addRow([label]));
    sheet.getColumn(1).width = 60;
  }

  const slug = (clinicName || 'clinic').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  await download(workbook, `medikno-masters-${slug}-${new Date().toISOString().slice(0, 10)}.xlsx`);
  return { sheets, totalRows, skipped };
}
