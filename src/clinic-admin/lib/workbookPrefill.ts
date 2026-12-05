/**
 * Pre-fills the onboarding workbook with data that already exists, so a
 * download never comes back blank:
 *
 *  1. Clinic-scoped rows — what the clinic already has, shown for reference.
 *  2. Global master rows (clinic_id NULL) — the platform reference data, with
 *     their reference id, so the officer can point linked tabs at them instead
 *     of re-typing categories/types that already exist platform-wide.
 *
 * Every pre-filled row carries a Notes marker containing "delete this row",
 * which the importer already strips, so re-importing the workbook can never
 * duplicate existing records.
 *
 * Linked (foreign-key) columns are written as the *human* value the importer
 * expects — a doctor email, a category name — never a raw id, because ids are
 * clinic-specific. Every blank linked cell is classified so the download can
 * report "the source row has nothing assigned" separately from "the label could
 * not be resolved", which is the only case that indicates a real defect.
 */
import { supabase } from '@/integrations/supabase/client';
import type { ColumnMapping } from '@/components/bulk-upload';
import type { ChecklistItem } from './onboardingChecklist';

/** Notes column written next to each pre-filled row (importer skips these). */
export const PREFILL_NOTES_COLUMN = 'Notes';
export const EXISTING_ROW_MARKER = 'EXISTING CLINIC DATA - delete this row before import';
export const GLOBAL_ROW_MARKER = 'GLOBAL MASTER (reference only) - delete this row before import';
/** Column holding the database id of a pre-filled row, purely as a guide. */
export const REFERENCE_ID_COLUMN = 'Reference ID';

const MAX_PREFILL_ROWS = 300;

const canon = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Reference key → foreign-key columns and the label table/column to resolve. */
const REFERENCE_FK: Record<string, { columns: string[]; table: string; label: string }> = {
  branch: { columns: ['branch_id'], table: 'clinic_branches', label: 'branch_name' },
  procedure: { columns: ['procedure_id'], table: 'clinic_procedures', label: 'procedure_name' },
  procedure_type: { columns: ['procedure_type_id'], table: 'procedure_types', label: 'type_name' },
  treatment_category: {
    columns: ['treatment_category_id', 'category_id'],
    table: 'treatment_categories',
    label: 'category_name',
  },
  product_category: {
    columns: ['product_category_id', 'category_id'],
    table: 'product_categories',
    label: 'category_name',
  },
  brand: { columns: ['brand_id'], table: 'brands', label: 'brand_name' },
  inventory_item: {
    columns: ['item_id', 'inventory_item_id', 'product_id'],
    table: 'inventory_items',
    label: 'item_name',
  },
  vendor: { columns: ['vendor_id', 'supplier_id'], table: 'vendors', label: 'vendor_name' },
  storage_location: {
    columns: ['location_id', 'storage_location_id'],
    table: 'storage_locations',
    label: 'location_name',
  },
  service_area: {
    columns: ['area_id', 'service_area_id', 'room_id'],
    table: 'service_areas',
    label: 'area_name',
  },
  resource: {
    // `room_id` on appointment_templates points at clinic_resources.
    columns: ['resource_id', 'equipment_id', 'room_id'],
    table: 'clinic_resources',
    label: 'resource_name',
  },
  appointment_type: { columns: ['appointment_type_id'], table: 'appointment_types', label: 'type_name' },
  consent_template: {
    columns: ['consent_template_id', 'template_id'],
    table: 'consent_templates',
    label: 'template_name',
  },
  gst_rate: { columns: ['gst_rate_id'], table: 'gst_rates', label: 'rate_code' },
  tax_rate: { columns: ['tax_rate_id'], table: 'clinic_tax_rates', label: 'tax_name' },
};

/**
 * Doctor columns store either the auth user id (`profiles.id`) or the
 * `doctor_profiles` row id, depending on the table, so the label maps below are
 * keyed by both.
 */
const DOCTOR_COLUMNS = ['doctor_id', 'user_id', 'doctor_user_id', 'default_doctor_id'];
/** Self-referencing parent pointers, resolved against the same master table. */
const PARENT_COLUMNS = ['parent_id', 'parent_category_id'];
/** Patient pointers, resolved against this clinic's registered patients. */
const PATIENT_COLUMNS = ['patient_id'];
/**
 * Template headings whose wording does not line up with the database column
 * name, keyed by the table they belong to. Scoping them per table is what keeps
 * generic headings ("Description", "Notes", "Category", "Location") from
 * silently picking up an unrelated column on another sheet.
 */
const TABLE_COLUMN_ALIASES: Record<string, Record<string, string[]>> = {
  medications: {
    medicinename: ['name'],
    genericname: ['generic_name'],
    dosageform: ['dosage_forms'],
    defaultdosage: ['default_dosage'],
    defaultfrequency: ['default_frequency'],
    defaultduration: ['default_duration'],
    defaulttiming: ['default_timing'],
    gstpercent: ['gst_percent'],
  },
  cold_chain_devices: {
    devicename: ['device_name'],
    deviceserial: ['device_serial'],
    location: ['location_description'],
    mintemp: ['min_temp'],
    maxtemp: ['max_temp'],
  },
  procedure_services: {
    servicename: ['service_name'],
    description: ['service_description'],
    defaultprice: ['default_price'],
    durationminutes: ['duration_minutes'],
    includedinprocedure: ['is_included'],
    requiresaiscan: ['requires_ai_scan'],
    scantype: ['scan_type'],
    displayorder: ['display_order'],
  },
  consultation_notes: {
    chiefcomplaint: ['chief_complaint'],
    history: ['history_of_present_illness'],
    examination: ['examination_findings'],
    examinationfindings: ['examination_findings'],
    medications: ['treatment_plan'],
    treatmentplan: ['treatment_plan'],
    notes: ['follow_up_instructions'],
    followupinstructions: ['follow_up_instructions'],
    visitdate: ['visit_date'],
    followupdate: ['follow_up_date'],
  },
  inventory_items: {
    productname: ['item_name'],
    itemname: ['item_name'],
    itemcode: ['item_code', 'sku'],
    unit: ['unit_of_measure', 'unit'],
    purchaseprice: ['purchase_price', 'cost_price'],
    sellingprice: ['selling_price', 'mrp'],
    reorderlevel: ['reorder_level', 'min_stock_level'],
    itemtype: ['item_type'],
  },
  inventory_batches: {
    batchnumber: ['batch_number'],
    expirydate: ['expiry_date'],
    quantity: ['quantity_received', 'quantity_available', 'quantity'],
    purchaseprice: ['purchase_price', 'cost_per_unit'],
  },
  invoices: {
    invoicenumber: ['invoice_number'],
    invoicedate: ['invoice_date'],
    amount: ['total_amount'],
    outstanding: ['balance_amount'],
    paid: ['paid_amount'],
  },
  patient_wallets: {
    balance: ['balance', 'wallet_balance'],
  },
  equipment_calibration: {
    calibrationdate: ['calibration_date'],
    certifiedby: ['certified_by'],
    certificationexpires: ['certification_expires'],
  },
  equipment_maintenance: {
    maintenancedate: ['maintenance_date', 'scheduled_date'],
    maintenancetype: ['maintenance_type'],
    performedby: ['performed_by'],
  },
  clinic_patient_relationships: {
    clinicpatientid: ['clinic_patient_id'],
    fullname: ['full_name'],
    phone: ['phone'],
    email: ['email'],
    dateofbirthddmmyyyy: ['birth_date'],
    gender: ['gender'],
    language: ['language_code', 'preferred_language'],
    address: ['address_line1'],
    occupation: ['occupation'],
    reference: ['reference'],
    medicalconditions: ['medical_conditions'],
    allergies: ['allergies'],
  },
};
/** Free-text fallbacks when a category foreign key was never populated. */
const TEXT_FALLBACKS: Record<string, string[]> = {
  product_category: ['item_category', 'product_category', 'category', 'sub_category'],
  treatment_category: ['procedure_category', 'treatment_category', 'category'],
  procedure_type: ['procedure_type', 'type'],
  brand: ['brand', 'brand_name'],
  vendor: ['vendor_name', 'supplier_name'],
  resource: ['resource_name', 'equipment_name', 'machine_name'],
  storage_location: ['location_name', 'storage_location'],
};

type LabelMaps = Record<string, Map<string, string>>;

/** Loads every lookup table once so foreign keys become readable values. */
async function loadLabelMaps(clinicId: string | null): Promise<LabelMaps> {
  const tables = Array.from(
    new Map(Object.values(REFERENCE_FK).map((r) => [r.table, r])).values()
  );
  const maps: LabelMaps = {};
  maps.doctorEmail = new Map();
  maps.doctorName = new Map();
  maps.patientPhone = new Map();
  maps.patientName = new Map();
  await Promise.all([
    ...tables.map(async ({ table, label }) => {
      const { data } = await (supabase.from(table as any) as any)
        .select(`id, ${label}`)
        .limit(5000);
      maps[table] = new Map<string, string>(
        (data || []).map((r: any) => [String(r.id), String(r[label] ?? '')])
      );
    }),
    (async () => {
      // RLS keeps `profiles` narrow, so go through this clinic's doctors and
      // key the labels by BOTH the auth user id and the doctor_profiles id.
      const docs = await loadClinicDoctors(clinicId);
      docs.forEach((d) => {
        [d.doctorProfileId, d.userId].filter(Boolean).forEach((key) => {
          maps.doctorEmail.set(String(key), d.email);
          maps.doctorName.set(String(key), d.name);
        });
      });
    })(),
    (async () => {
      // Patient-scoped sheets (historical notes, wallets, balances) export the
      // patient by phone, so pre-load this clinic's registered patients.
      if (!clinicId) return;
      const { data: links } = await supabase
        .from('clinic_patient_relationships')
        .select('patient_id')
        .eq('clinic_id', clinicId)
        .is('deleted_at', null)
        .limit(5000);
      const ids = Array.from(new Set((links || []).map((l: any) => String(l.patient_id)).filter(Boolean)));
      for (let i = 0; i < ids.length; i += 200) {
        const { data: people } = await supabase
          .from('profiles')
          .select('id, full_name, phone')
          .in('id', ids.slice(i, i + 200));
        (people || []).forEach((p: any) => {
          maps.patientPhone.set(String(p.id), String(p.phone ?? ''));
          maps.patientName.set(String(p.id), String(p.full_name ?? ''));
        });
      }
    })(),
  ]);
  return maps;
}

interface ClinicDoctor {
  doctorProfileId: string;
  userId: string | null;
  name: string;
  email: string;
}

/**
 * The doctor's name and email live in `public.profiles`, not in
 * `doctor_profiles`, so they must be joined in explicitly — otherwise the
 * doctor tab exports with blank Full Name / Email cells.
 */
async function loadClinicDoctors(clinicId: string | null): Promise<ClinicDoctor[]> {
  if (!clinicId) return [];
  const { data: docs, error } = await supabase
    .from('doctor_profiles')
    .select('id, user_id')
    .eq('clinic_id', clinicId);
  if (error) {
    console.error('[workbook-prefill] doctor_profiles failed', error.message);
    return [];
  }
  const userIds = (docs || []).map((d: any) => d.user_id).filter(Boolean);
  const { data: profiles } = userIds.length
    ? await supabase.from('profiles').select('id, email, full_name').in('id', userIds)
    : { data: [] as any[] };
  const byUser = new Map<string, any>((profiles || []).map((p: any) => [String(p.id), p]));
  return (docs || []).map((d: any) => {
    const p = byUser.get(String(d.user_id));
    return {
      doctorProfileId: String(d.id),
      userId: d.user_id ? String(d.user_id) : null,
      name: String(p?.full_name || p?.email || ''),
      email: String(p?.email || ''),
    };
  });
}

/** Keys tried, in order, when turning one object inside a JSON array into text. */
const OBJECT_LABEL_KEYS = ['name', 'label', 'title', 'medicine_name', 'drug_name', 'procedure_name', 'service_name', 'step', 'text', 'question', 'role', 'url', 'file_name'];
/** Extra keys appended after the label, e.g. medication dosage lines. */
const OBJECT_DETAIL_KEYS = ['dosage', 'strength', 'frequency', 'duration', 'timing', 'route', 'instructions', 'quantity', 'price', 'sessions', 'day', 'days'];

/** Renders one object from a JSON column as readable text, never "[object Object]". */
const objectToText = (obj: Record<string, any>): string => {
  const labelKey = OBJECT_LABEL_KEYS.find((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '');
  if (labelKey) {
    const details = OBJECT_DETAIL_KEYS
      .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== '')
      .map((k) => String(obj[k]));
    return [String(obj[labelKey]), ...details].join(' – ');
  }
  // No recognisable label — fall back to compact "key: value" pairs.
  return Object.entries(obj)
    .filter(([, v]) => v !== null && v !== undefined && v !== '' && typeof v !== 'object')
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${v}`)
    .join('; ');
};

const cellValue = (value: any): any => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    // Arrays of objects (JSONB medication/instruction lists) must be rendered,
    // not joined — joining them produces "[object Object], [object Object]".
    return value
      .map((v) => {
        if (v === null || v === undefined) return '';
        if (typeof v === 'object') return Array.isArray(v) ? v.join(', ') : objectToText(v);
        return String(v);
      })
      .filter(Boolean)
      .join(value.some((v) => v && typeof v === 'object') ? '\n' : ', ');
  }
  if (typeof value === 'object') return objectToText(value);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return value.slice(0, 10);
  return value;
};

/** Why a linked cell came back empty. */
type BlankReason = 'unassigned' | 'unresolved';

interface ResolvedCell {
  value: any;
  /** Only set when the cell is a linked column and ended up empty. */
  blank?: BlankReason;
}

/** Resolves one template column against a database row. */
function valueForColumn(
  column: ColumnMapping,
  row: Record<string, any>,
  maps: LabelMaps,
  table: string
): ResolvedCell {
  const reference = column.field?.kind === 'reference' ? column.field.reference : undefined;
  const wanted = canon(column.templateColumn);

  if (reference === 'doctor') {
    const key = DOCTOR_COLUMNS.find((c) => row[c]);
    if (!key) return { value: '', blank: 'unassigned' };
    // "Doctor Name", "Doctor Name or Email" → name; "Doctor Email" → email.
    const map = wanted.includes('name') ? maps.doctorName : maps.doctorEmail;
    const label = map?.get(String(row[key])) ?? '';
    return label ? { value: label } : { value: '', blank: 'unresolved' };
  }

  // "Patient Phone" / "Patient Name" — resolved even without a reference field,
  // because most patient sheets declare these as plain text columns.
  if (
    (wanted === 'patientphone' || wanted === 'patientname' || wanted === 'patientmobile') &&
    PATIENT_COLUMNS.some((c) => row[c])
  ) {
    const key = PATIENT_COLUMNS.find((c) => row[c])!;
    const map = wanted.includes('name') ? maps.patientName : maps.patientPhone;
    const known = map?.has(String(row[key]));
    const label = map?.get(String(row[key])) ?? '';
    if (label) return { value: label };
    // The patient is known but has no phone / name on file — that is missing
    // source data, not a broken lookup.
    return { value: '', blank: known ? 'unassigned' : 'unresolved' };
  }

  if (reference && REFERENCE_FK[reference]) {
    const { columns, table } = REFERENCE_FK[reference];
    // "Parent Category" points at the same master through parent_id.
    const isParent = wanted.startsWith('parent');
    const pool = isParent ? PARENT_COLUMNS : columns;
    const key = pool.find((c) => row[c]);
    if (key) {
      const label = maps[table]?.get(String(row[key])) ?? '';
      return label ? { value: label } : { value: '', blank: 'unresolved' };
    }
    // Foreign key empty — fall back to any free-text column holding the label.
    const textKey = (TEXT_FALLBACKS[reference] || []).find((c) => row[c]);
    if (textKey) return { value: cellValue(row[textKey]) };
    return { value: '', blank: 'unassigned' };
  }

  // Direct column match by canonical name (importers mirror db column names).
  const direct = Object.keys(row).find((k) => canon(k) === wanted);
  if (direct) return { value: cellValue(row[direct]) };

  // Wording that differs from the column name, scoped to this sheet's table
  // ("Medicine Name" → name, "Location" → location_description, …).
  const aliases = TABLE_COLUMN_ALIASES[table]?.[wanted] || [];
  const aliased = aliases.find((c) => row[c] !== undefined && row[c] !== null);
  if (aliased) return { value: cellValue(row[aliased]) };

  // Narrow, safe tolerance only: "Active" → is_active, "Notes" → has_notes.
  const loose = Object.keys(row).find(
    (k) => canon(k) === `is${wanted}` || canon(k) === `${wanted}s`
  );
  if (loose) return { value: cellValue(row[loose]) };

  // Nothing on this row maps to the heading — surface it in the report instead
  // of shipping a silent blank cell.
  return { value: '', blank: 'unresolved' };
}

export interface PrefilledSheetRows {
  /** Rows keyed by template column, ready to be written under the header. */
  rows: Record<string, any>[];
  clinicRows: number;
  globalRows: number;
  /** Linked cells left blank because the source record has nothing assigned. */
  unassignedCells: number;
  /** Linked cells whose id could not be turned into a label (a real defect). */
  unresolvedCells: number;
  /** Columns with at least one unresolved label, for the download report. */
  unresolvedColumns: string[];
}

/** Branch-scoped masters (no clinic_id column of their own). */
const BRANCH_SCOPED = new Set([
  'branch_business_hours',
  'branch_holidays',
  'branch_booking_settings',
  'branch_service_prices',
  'branch_price_overrides',
  'branch_product_price_overrides',
  'doctor_branch_schedules',
  'doctor_branch_fees',
]);


/** Fetches the rows behind one checklist item, clinic + global aware. */
async function fetchRows(
  item: ChecklistItem,
  clinicId: string | null,
  branchIds: string[]
): Promise<{ clinic: any[]; global: any[] }> {
  const base = () => (supabase.from(item.table as any) as any).select('*').limit(MAX_PREFILL_ROWS);
  try {
    if (item.global) {
      const { data } = await base();
      return { clinic: [], global: data || [] };
    }
    if (BRANCH_SCOPED.has(item.table)) {
      if (!branchIds.length) return { clinic: [], global: [] };
      const { data } = await base().in('branch_id', branchIds);
      return { clinic: data || [], global: [] };
    }
    if (!clinicId) return { clinic: [], global: [] };
    if (item.globalCapable) {
      const [{ data: mine }, { data: globals }] = await Promise.all([
        base().eq('clinic_id', clinicId),
        base().is('clinic_id', null),
      ]);
      return { clinic: mine || [], global: globals || [] };
    }
    const { data } = await base().eq('clinic_id', clinicId);
    return { clinic: data || [], global: [] };
  } catch (err) {
    console.warn(`[workbook-prefill] ${item.table} skipped`, err);
    return { clinic: [], global: [] };
  }
}

/**
 * Builds the pre-filled rows for each checklist item, keyed by sheet name.
 */
export async function loadPrefillRows(
  items: Array<{ item: ChecklistItem; sheetName: string; columns: ColumnMapping[] }>,
  clinicId: string | null
): Promise<Record<string, PrefilledSheetRows>> {
  const [maps, doctors, branches] = await Promise.all([
    loadLabelMaps(clinicId),
    loadClinicDoctors(clinicId),
    clinicId
      ? supabase.from('clinic_branches').select('id').eq('clinic_id', clinicId)
      : Promise.resolve({ data: [] as any[] } as any),
  ]);
  const branchIds = ((branches as any)?.data || []).map((b: any) => b.id);
  const doctorById = new Map(doctors.map((d) => [d.doctorProfileId, d]));

  const patientById = new Map<string, any>();
  if (clinicId && items.some((i) => i.item.table === 'clinic_patient_relationships')) {
    const { data: rels } = await supabase
      .from('clinic_patient_relationships')
      .select('patient_id, clinic_patient_id')
      .eq('clinic_id', clinicId)
      .is('deleted_at', null)
      .limit(MAX_PREFILL_ROWS);
    const pids = Array.from(new Set((rels || []).map((r: any) => r.patient_id).filter(Boolean)));
    for (let i = 0; i < pids.length; i += 200) {
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, full_name, phone, email, birth_date, gender, language_code, preferred_language, address_line1, occupation, reference, medical_conditions, allergies')
        .in('id', pids.slice(i, i + 200));
      (profs || []).forEach((p: any) => patientById.set(String(p.id), p));
    }
  }

  /**
   * Merge related profile columns for tables that store demographics on profiles.
   */
  const enrich = (item: ChecklistItem, row: any) => {
    if (item.table === 'doctor_profiles') {
      const doctor = doctorById.get(String(row.id));
      return {
        ...row,
        full_name: row.full_name ?? doctor?.name ?? '',
        email: row.email ?? doctor?.email ?? '',
      };
    }
    if (item.table === 'clinic_patient_relationships') {
      const patient = patientById.get(String(row.patient_id));
      return {
        ...row,
        clinic_patient_id: row.clinic_patient_id ?? '',
        full_name: patient?.full_name ?? '',
        phone: patient?.phone ?? '',
        email: patient?.email ?? '',
        birth_date: patient?.birth_date ?? '',
        gender: patient?.gender ?? '',
        language_code: patient?.language_code ?? patient?.preferred_language ?? '',
        address_line1: patient?.address_line1 ?? '',
        occupation: patient?.occupation ?? '',
        reference: patient?.reference ?? '',
        medical_conditions: Array.isArray(patient?.medical_conditions)
          ? patient.medical_conditions.join(', ')
          : patient?.medical_conditions ?? '',
        allergies: Array.isArray(patient?.allergies)
          ? patient.allergies.join(', ')
          : patient?.allergies ?? '',
      };
    }
    return row;
  };

  const result: Record<string, PrefilledSheetRows> = {};
  await Promise.all(
    items.map(async ({ item, sheetName, columns }) => {
      const { clinic, global } = await fetchRows(item, clinicId, branchIds);
      let unassignedCells = 0;
      let unresolvedCells = 0;
      const unresolvedColumns = new Set<string>();

      const build = (dbRows: any[], marker: string) =>
        dbRows.map((raw) => {
          const dbRow = enrich(item, raw);
          const out: Record<string, any> = {};
          columns.forEach((c) => {
            const { value, blank } = valueForColumn(c, dbRow, maps, item.table);
            out[c.templateColumn] = value;
            if (blank === 'unassigned') unassignedCells += 1;
            if (blank === 'unresolved') {
              unresolvedCells += 1;
              unresolvedColumns.add(c.templateColumn);
            }
          });
          out[REFERENCE_ID_COLUMN] = dbRow.id ?? '';
          out[PREFILL_NOTES_COLUMN] = marker;
          return out;
        });

      const rows = [...build(global, GLOBAL_ROW_MARKER), ...build(clinic, EXISTING_ROW_MARKER)];
      result[sheetName] = {
        rows,
        clinicRows: clinic.length,
        globalRows: global.length,
        unassignedCells,
        unresolvedCells,
        unresolvedColumns: Array.from(unresolvedColumns),
      };
    })
  );
  return result;
}
