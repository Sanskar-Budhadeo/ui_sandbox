import { isInternationalPhone } from '@/lib/phone';
import { notifyMissingReferrals } from "@/lib/patients/referralImportNotice";
/**
 * Registry of bulk-import specs for configuration masters (Phase 1 of the bulk
 * import expansion). Each spec declares its template columns, row validation and
 * the insert mapping, so a screen only has to render <MasterBulkImportButton />.
 *
 * Rows arrive from BulkUploadDialog already stamped with `__clinic_id` /
 * `__branch_id`; anything referencing another master by name (e.g. Branch Name)
 * is resolved to an id here and reported as a row failure when unresolvable.
 */
import { supabase } from '@/integrations/supabase/client';
import { readEdgeFunctionError } from '@/lib/edgeFunctionError';
import { clinicFormularyScope } from '@/lib/medicationScope';
import type { ColumnMapping, ValidationResult, EntityType } from './BulkUploadDialog';

export interface MasterImportContext {
  clinicId?: string | null;
  doctorId?: string | null;
  branchId?: string | null;
}

export interface MasterImportSpec {
  entityType: EntityType;
  /** Table the rows are written to (used for error messages only). */
  table: string;
  /** Global masters (no clinic scoping) skip the dialog's tenancy assertion. */
  global?: boolean;
  columns: ColumnMapping[];
  validateRow: (row: Record<string, any>, rowIndex: number) => ValidationResult;
  importData: (
    rows: Record<string, any>[],
    ctx: MasterImportContext
  ) => Promise<{ success: number; failed: number }>;
}

/* ------------------------------------------------------------------ helpers */

/** Header lookup that tolerates casing, spacing, underscores and a trailing "*". */
const canon = (s: string) => s.toLowerCase().replace(/[\s_*]+/g, '');

const pick = (row: Record<string, any>, key: string): any => {
  if (row[key] !== undefined) return row[key];
  const want = canon(key);
  const hit = Object.keys(row).find((k) => canon(k) === want);
  return hit ? row[hit] : undefined;
};

const str = (row: Record<string, any>, key: string): string =>
  String(pick(row, key) ?? '').trim();

const orNull = (v: string): string | null => (v === '' ? null : v);

const num = (row: Record<string, any>, key: string): number | null => {
  const raw = str(row, key).replace(/[₹,%\s,]/g, '');
  if (raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

const bool = (row: Record<string, any>, key: string, fallback = true): boolean => {
  const raw = str(row, key).toLowerCase();
  if (raw === '') return fallback;
  return ['yes', 'y', 'true', '1', 'active', 'open'].includes(raw);
};

/** Accepts DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD and Excel date serials. */
/** Parses a raw date cell value (DD-MM-YYYY, YYYY-MM-DD, Excel serial, or Date-parseable). */
export const parseImportDateValue = (value: any): string | null => {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const dmy = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    const [, d, m, y] = dmy;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  if (/^\d{5}$/.test(raw)) {
    // Excel serial (days since 1899-12-30)
    const ms = (Number(raw) - 25569) * 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
};

export const parseImportDate = (row: Record<string, any>, key: string): string | null =>
  parseImportDateValue(str(row, key));

/** Accepts HH:MM, H:MM, HH:MM:SS, and Excel time fractions. */
const parseTime = (row: Record<string, any>, key: string): string | null => {
  const raw = str(row, key);
  if (!raw) return null;
  const hm = raw.match(/^(\d{1,2}):(\d{2})(:\d{2})?$/);
  if (hm) return `${hm[1].padStart(2, '0')}:${hm[2]}:00`;
  const frac = Number(raw);
  if (Number.isFinite(frac) && frac > 0 && frac < 1) {
    const mins = Math.round(frac * 24 * 60);
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}:00`;
  }
  return null;
};

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const parseWeekday = (row: Record<string, any>, key: string): number | null => {
  const raw = str(row, key).toLowerCase();
  if (raw === '') return null;
  if (/^[0-6]$/.test(raw)) return Number(raw);
  const idx = WEEKDAYS.findIndex((d) => d.startsWith(raw.slice(0, 3)));
  return idx >= 0 ? idx : null;
};

const splitList = (row: Record<string, any>, key: string): string[] =>
  str(row, key)
    .split(/[|;]/)
    .map((s) => s.trim())
    .filter(Boolean);

const ok = (row: Record<string, any>, rowIndex: number): ValidationResult => ({
  row: rowIndex,
  status: 'valid',
  data: row,
});

const err = (row: Record<string, any>, rowIndex: number, message: string): ValidationResult => ({
  row: rowIndex,
  status: 'error',
  message,
  data: row,
});

/** Requires the listed template columns to be non-empty. */
const requireFields =
  (fields: string[], extra?: (row: Record<string, any>) => string | null) =>
  (row: Record<string, any>, rowIndex: number): ValidationResult => {
    for (const f of fields) {
      if (!str(row, f)) return err(row, rowIndex, `${f} is required`);
    }
    const message = extra?.(row);
    return message ? err(row, rowIndex, message) : ok(row, rowIndex);
  };

/**
 * `inventory_items.item_category` is the coarse stock TYPE (NOT NULL), which is
 * a different concept from `product_category_id` (the catalogue placement).
 * Operators used to type catalogue names such as "Skin Care" into the type
 * column, which is why those rows ended up with no category link at all.
 */
const ITEM_TYPES = ['consumable', 'medicine', 'cosmetic', 'equipment'] as const;

const ITEM_TYPE_ALIASES: Record<string, (typeof ITEM_TYPES)[number]> = {
  consumable: 'consumable',
  consumables: 'consumable',
  disposable: 'consumable',
  medicine: 'medicine',
  medicines: 'medicine',
  drug: 'medicine',
  pharmacy: 'medicine',
  topical: 'medicine',
  injectable: 'medicine',
  solution: 'medicine',
  supplement: 'medicine',
  cosmetic: 'cosmetic',
  cosmetics: 'cosmetic',
  retail: 'cosmetic',
  skincare: 'cosmetic',
  haircare: 'cosmetic',
  equipment: 'equipment',
  device: 'equipment',
  machine: 'equipment',
  tool: 'equipment',
  instrument: 'equipment',
};

const canonType = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Resolves free text to an allowed stock type, or null when unrecognised. */
const normalizeItemType = (value: string): (typeof ITEM_TYPES)[number] | null =>
  ITEM_TYPE_ALIASES[canonType(value)] ?? null;

/** Template guide/example text such as "medicine/consumable/equipment". */
const looksLikeGuideText = (value: string) => value.split('/').length > 2;

/**
 * Inserts records in chunks. On a chunk failure it retries row-by-row so a
 * single bad row cannot discard the whole file, and returns accurate counts.
 */
const insertRecords = async (
  table: string,
  records: Record<string, any>[],
  failedSoFar = 0
): Promise<{ success: number; failed: number }> => {
  let success = 0;
  let failed = failedSoFar;
  const CHUNK = 200;
  for (let i = 0; i < records.length; i += CHUNK) {
    const chunk = records.slice(i, i + CHUNK);
    const { error } = await (supabase.from(table as any) as any).insert(chunk);
    if (!error) {
      success += chunk.length;
      continue;
    }
    for (const record of chunk) {
      const { error: rowError } = await (supabase.from(table as any) as any).insert(record);
      if (rowError) {
        console.error(`[bulk-import] ${table} row failed`, rowError.message, record);
        failed += 1;
      } else {
        success += 1;
      }
    }
  }
  return { success, failed };
};

/** Map of lowercased branch name AND branch code -> branch id for a clinic. */
const loadBranchMap = async (clinicId?: string | null): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!clinicId) return map;
  const { data } = await supabase
    .from('clinic_branches')
    .select('id, branch_name, branch_code')
    .eq('clinic_id', clinicId);
  (data || []).forEach((b: any) => {
    if (b.branch_name) map.set(String(b.branch_name).trim().toLowerCase(), b.id);
    if (b.branch_code) map.set(String(b.branch_code).trim().toLowerCase(), b.id);
  });
  return map;
};

/**
 * Resolves the branch for a row: explicit "Branch Name"/"Branch Code" column
 * first, then the screen's active branch. Rows whose named branch cannot be
 * matched are counted as failures instead of silently losing their scope.
 */
const resolveBranch = (
  row: Record<string, any>,
  branchMap: Map<string, string>,
  fallback?: string | null
): { branchId: string | null; unresolved: boolean } => {
  const named = str(row, 'Branch Name') || str(row, 'Branch Code') || str(row, 'Branch');
  if (named) {
    const found = branchMap.get(named.toLowerCase());
    return { branchId: found ?? null, unresolved: !found };
  }
  return { branchId: fallback ?? row.__branch_id ?? null, unresolved: false };
};

/** Map of lowercased doctor email AND full name -> doctor_profiles.id. */
const loadDoctorMap = async (clinicId?: string | null): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!clinicId) return map;
  const { data: docs } = await supabase
    .from('doctor_profiles')
    .select('id, user_id')
    .eq('clinic_id', clinicId);
  const userIds = (docs || []).map((d: any) => d.user_id).filter(Boolean);
  if (!userIds.length) return map;
  const { data: profs } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', userIds);
  const byUser = new Map((profs || []).map((p: any) => [p.id, p]));
  (docs || []).forEach((d: any) => {
    const p = byUser.get(d.user_id);
    if (p?.email) map.set(String(p.email).trim().toLowerCase(), d.id);
    if (p?.full_name) map.set(String(p.full_name).trim().toLowerCase(), d.id);
  });
  return map;
};

/**
 * Map doctor email/name to the linked public.profiles id. Most clinical tables
 * reference doctor_profiles.id, but doctor_branch_fees.doctor_id references
 * profiles.id (the doctor's user_id).
 */
const loadDoctorProfileUserMap = async (clinicId?: string | null): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!clinicId) return map;
  const { data: docs, error: doctorError } = await supabase
    .from('doctor_profiles')
    .select('user_id')
    .eq('clinic_id', clinicId);
  if (doctorError) throw doctorError;

  const userIds = (docs || []).map((doctor: any) => doctor.user_id).filter(Boolean);
  if (!userIds.length) return map;
  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', userIds);
  if (profileError) throw profileError;

  (profiles || []).forEach((profile: any) => {
    if (profile.email) map.set(String(profile.email).trim().toLowerCase(), profile.id);
    if (profile.full_name) map.set(String(profile.full_name).trim().toLowerCase(), profile.id);
  });
  return map;
};

/** Map of lowercased procedure name AND code -> clinic_procedures.id. */
const loadProcedureMap = async (clinicId?: string | null): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!clinicId) return map;
  const { data } = await supabase
    .from('clinic_procedures')
    .select('id, procedure_name, procedure_code')
    .eq('clinic_id', clinicId);
  (data || []).forEach((p: any) => {
    if (p.procedure_name) map.set(String(p.procedure_name).trim().toLowerCase(), p.id);
    if (p.procedure_code) map.set(String(p.procedure_code).trim().toLowerCase(), p.id);
  });
  return map;
};

/** Map of lowercased inventory item name AND code -> inventory_items.id. */
const loadInventoryItemMap = async (clinicId?: string | null): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!clinicId) return map;
  const { data } = await supabase
    .from('inventory_items')
    .select('id, item_name, item_code')
    .eq('clinic_id', clinicId);
  (data || []).forEach((i: any) => {
    if (i.item_name) map.set(String(i.item_name).trim().toLowerCase(), i.id);
    if (i.item_code) map.set(String(i.item_code).trim().toLowerCase(), i.id);
  });
  return map;
};

/** Map of lowercased vendor name AND code -> vendors.id. */
const loadVendorMap = async (clinicId?: string | null): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!clinicId) return map;
  const { data } = await supabase
    .from('vendors')
    .select('id, vendor_name, vendor_code')
    .eq('clinic_id', clinicId);
  (data || []).forEach((v: any) => {
    if (v.vendor_name) map.set(String(v.vendor_name).trim().toLowerCase(), v.id);
    if (v.vendor_code) map.set(String(v.vendor_code).trim().toLowerCase(), v.id);
  });
  return map;
};

/** Map of lowercased resource (machine / room) name -> clinic_resources.id. */
const loadResourceMap = async (clinicId?: string | null): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!clinicId) return map;
  const { data } = await supabase
    .from('clinic_resources')
    .select('id, resource_name')
    .eq('clinic_id', clinicId);
  (data || []).forEach((r: any) => {
    if (r.resource_name) map.set(String(r.resource_name).trim().toLowerCase(), r.id);
  });
  return map;
};

/** Last 10 digits of a phone number, used for tolerant patient matching. */
export const phoneKey = (raw?: string | null): string =>
  String(raw ?? '').replace(/\D/g, '').slice(-10);

/**
 * Map of phone key (last 10 digits) AND lowercased "name|dob" -> patient id,
 * limited to patients already linked to this clinic.
 */
export const loadClinicPatientMap = async (
  clinicId?: string | null
): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  if (!clinicId) return map;
  const { data: rels } = await supabase
    .from('clinic_patient_relationships')
    .select('patient_id')
    .eq('clinic_id', clinicId)
    .is('deleted_at', null);
  const ids = Array.from(new Set((rels || []).map((r: any) => r.patient_id).filter(Boolean)));
  for (let i = 0; i < ids.length; i += 500) {
    const { data: profs } = await supabase
      .from('profiles')
      .select('id, full_name, phone, birth_date')
      .in('id', ids.slice(i, i + 500));
    (profs || []).forEach((p: any) => {
      const pk = phoneKey(p.phone);
      if (pk.length === 10) map.set(pk, p.id);
      if (p.full_name && p.birth_date) {
        map.set(`${String(p.full_name).trim().toLowerCase()}|${p.birth_date}`, p.id);
      }
    });
  }
  return map;
};

/** Map of lowercased package name AND code -> treatment_packages row. */
const loadPackageMap = async (
  clinicId?: string | null
): Promise<Map<string, { id: string; total_sessions: number; validity_days: number | null }>> => {
  const map = new Map<string, { id: string; total_sessions: number; validity_days: number | null }>();
  if (!clinicId) return map;
  const { data } = await supabase
    .from('treatment_packages')
    .select('id, package_name, package_code, total_sessions, validity_days')
    .eq('clinic_id', clinicId);
  (data || []).forEach((p: any) => {
    const value = { id: p.id, total_sessions: p.total_sessions, validity_days: p.validity_days };
    if (p.package_name) map.set(String(p.package_name).trim().toLowerCase(), value);
    if (p.package_code) map.set(String(p.package_code).trim().toLowerCase(), value);
  });
  return map;
};

/** Generic "name -> id" map for a clinic-scoped master (optionally + global rows). */
const loadNamedMap = async (
  table: string,
  nameColumn: string,
  clinicId?: string | null,
  includeGlobal = false
): Promise<Map<string, string>> => {
  const map = new Map<string, string>();
  let query = (supabase.from(table as any) as any).select(`id, ${nameColumn}`);
  if (clinicId) {
    query = includeGlobal
      ? query.or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
      : query.eq('clinic_id', clinicId);
  }
  const { data } = await query;
  (data || []).forEach((row: any) => {
    const name = row[nameColumn];
    if (name) map.set(String(name).trim().toLowerCase(), row.id);
  });
  return map;
};

const mapOrNull = (map: Map<string, string>, name: string): string | null =>
  name ? map.get(name.trim().toLowerCase()) ?? null : null;

/** Uses the supplied code, else derives a compact code from the name column. */
const codeFrom = (row: Record<string, any>, codeKey: string, nameKey: string): string => {
  const explicit = str(row, codeKey);
  if (explicit) return explicit.toUpperCase();
  const base = str(row, nameKey)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 8);
  return `${base || 'ITEM'}${Math.floor(Math.random() * 900 + 100)}`;
};


/* ------------------------------------------------------------------- specs */

export const MASTER_IMPORTERS: Record<string, MasterImportSpec> = {
  /* ---------------------------------------------------------- branches */
  clinic_branch: {
    entityType: 'clinic_branch',
    table: 'clinic_branches',
    columns: [
      { templateColumn: 'Branch Name', required: true, description: 'Display name of the branch' },
      { templateColumn: 'Branch Code', required: true, description: 'Short unique code, e.g. ANDH' },
      { templateColumn: 'Address', required: false, description: 'Full postal address' },
      { templateColumn: 'Google Maps URL', required: false, description: 'Google Maps location link' },
      { templateColumn: 'Phone', required: false, description: 'Reception phone number' },
      { templateColumn: 'Email', required: false, description: 'Branch email' },
      { templateColumn: 'State Code', required: false, description: 'GST state code, e.g. 27' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Branch Name', 'Branch Code']),
    importData: async (rows, ctx) => {
      const records = rows.map((r) => {
        const mapsUrl = orNull(str(r, 'Google Maps URL'));
        return {
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_name: str(r, 'Branch Name'),
          branch_code: str(r, 'Branch Code').toUpperCase(),
          address: orNull(str(r, 'Address')),
          google_maps_url: mapsUrl,
          settings: mapsUrl ? { google_maps_url: mapsUrl } : {},
          phone: orNull(str(r, 'Phone')),
          email: orNull(str(r, 'Email')),
          state_code: orNull(str(r, 'State Code')),
          is_active: bool(r, 'Active'),
        };
      });
      return insertRecords('clinic_branches', records);
    },
  },

  branch_business_hours: {
    entityType: 'branch_business_hours',
    table: 'branch_business_hours',
    columns: [
      { templateColumn: 'Branch Name', required: true, description: 'Must match an existing branch name or code' },
      { templateColumn: 'Weekday', required: true, description: 'Monday…Sunday (or 0=Sunday … 6=Saturday)' },
      { templateColumn: 'Open Time', required: false, description: '24h HH:MM, e.g. 09:00' },
      { templateColumn: 'Close Time', required: false, description: '24h HH:MM, e.g. 19:30' },
      { templateColumn: 'Closed', required: false, description: 'Yes if the branch is shut that day' },
    ],
    validateRow: requireFields(['Branch Name', 'Weekday'], (row) => {
      if (parseWeekday(row, 'Weekday') === null) return 'Weekday must be a day name or 0-6';
      const closed = bool(row, 'Closed', false);
      if (closed) return null;
      const open = parseTime(row, 'Open Time');
      const close = parseTime(row, 'Close Time');
      if (!open || !close) return 'Open Time and Close Time are required unless Closed = Yes';
      if (open >= close) return 'Close Time must be after Open Time';
      return null;
    }),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        if (unresolved || !branchId) {
          console.error('[bulk-import] business hours: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        const closed = bool(r, 'Closed', false);
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          weekday: parseWeekday(r, 'Weekday'),
          open_time: closed ? null : parseTime(r, 'Open Time'),
          close_time: closed ? null : parseTime(r, 'Close Time'),
          is_closed: closed,
        });
      });
      // Upsert without deleting first: a failed import must retain saved hours.
      const uniqueRows = new Map<string, Record<string, any>>();
      records.forEach((rec) => {
        uniqueRows.set(`${rec.branch_id}:${rec.weekday}`, rec);
      });
      const values = [...uniqueRows.values()];
      if (!values.length) return { success: 0, failed };
      const { error } = await supabase.from('branch_business_hours').upsert(values as any, { onConflict: 'branch_id,weekday' });
      if (error) throw error;
      return { success: values.length, failed };
    },
  },

  branch_holiday: {
    entityType: 'branch_holiday',
    table: 'branch_holidays',
    columns: [
      { templateColumn: 'Branch Name', required: true, description: 'Must match an existing branch name or code' },
      { templateColumn: 'Holiday Date', required: true, description: 'DD-MM-YYYY' },
      { templateColumn: 'Label', required: true, description: 'Reason, e.g. Diwali' },
    ],
    validateRow: requireFields(['Branch Name', 'Holiday Date', 'Label'], (row) =>
      parseImportDate(row, 'Holiday Date') ? null : 'Holiday Date must be DD-MM-YYYY'
    ),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        if (unresolved || !branchId) {
          console.error('[bulk-import] holiday: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          holiday_date: parseImportDate(r, 'Holiday Date'),
          label: str(r, 'Label'),
        });
      });
      return insertRecords('branch_holidays', records, failed);
    },
  },

  /* ------------------------------------------------- appointments & flow */
  appointment_type: {
    entityType: 'appointment_type',
    table: 'appointment_types',
    columns: [
      { templateColumn: 'Type Name', required: true, description: 'e.g. Consultation, Laser Session' },
      { templateColumn: 'Type Code', required: true, description: 'Short unique code, e.g. CONSULT' },
      { templateColumn: 'Description', required: false, description: 'What this appointment type covers' },
      { templateColumn: 'Default Duration (min)', required: false, description: 'Slot length in minutes (default 30)' },
      { templateColumn: 'Display Order', required: false, description: 'Sort order in dropdowns' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Type Name', 'Type Code']),
    importData: async (rows, ctx) => {
      const records = rows.map((r) => ({
        clinic_id: ctx.clinicId ?? r.__clinic_id,
        type_name: str(r, 'Type Name'),
        type_code: str(r, 'Type Code').toUpperCase().replace(/\s+/g, '_'),
        description: orNull(str(r, 'Description')),
        default_duration_minutes: num(r, 'Default Duration (min)') ?? 30,
        display_order: num(r, 'Display Order') ?? 0,
        is_active: bool(r, 'Active'),
      }));
      return insertRecords('appointment_types', records);
    },
  },

  visit_workflow_default: {
    entityType: 'visit_workflow_default',
    table: 'clinic_visit_workflow_defaults',
    columns: [
      { templateColumn: 'Appointment Type', required: true, description: 'consultation | procedure | follow_up | default' },
      { templateColumn: 'Steps', required: true, description: 'Step keys in order, separated by | e.g. vitals|consent|consultation|billing' },
    ],
    validateRow: requireFields(['Appointment Type', 'Steps'], (row) => {
      const bucket = str(row, 'Appointment Type').toLowerCase().replace(/[\s-]+/g, '_');
      if (!['consultation', 'procedure', 'follow_up', 'default'].includes(bucket)) {
        return 'Appointment Type must be consultation, procedure, follow_up or default';
      }
      return splitList(row, 'Steps').length ? null : 'At least one step is required';
    }),
    importData: async (rows, ctx) => {
      const records = rows.map((r) => ({
        clinic_id: ctx.clinicId ?? r.__clinic_id,
        appointment_type: str(r, 'Appointment Type').toLowerCase().replace(/[\s-]+/g, '_'),
        steps: splitList(r, 'Steps').map((key, i) => ({
          key,
          label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          order: i + 1,
          required: true,
        })),
      }));
      return insertRecords('clinic_visit_workflow_defaults', records);
    },
  },

  /* ------------------------------------------------------------ taxation */
  gst_rate: {
    entityType: 'gst_rate',
    table: 'gst_rates',
    global: true,
    columns: [
      { templateColumn: 'Rate Code', required: true, description: 'Unique code, e.g. GST18' },
      { templateColumn: 'Rate Percent', required: true, description: 'Total GST percent, e.g. 18' },
      { templateColumn: 'Description', required: false, description: 'What this rate applies to' },
      { templateColumn: 'CGST Percent', required: false, description: 'Defaults to half the total rate' },
      { templateColumn: 'SGST Percent', required: false, description: 'Defaults to half the total rate' },
      { templateColumn: 'HSN Code', required: false, description: 'Linked HSN/SAC code' },
      { templateColumn: 'Display Order', required: false, description: 'Sort order' },
    ],
    validateRow: requireFields(['Rate Code', 'Rate Percent'], (row) =>
      num(row, 'Rate Percent') === null ? 'Rate Percent must be a number' : null
    ),
    importData: async (rows) => {
      const records = rows.map((r) => {
        const total = num(r, 'Rate Percent') ?? 0;
        return {
          rate_code: str(r, 'Rate Code').toUpperCase(),
          rate_percent: total,
          description: orNull(str(r, 'Description')),
          cgst_percent: num(r, 'CGST Percent') ?? total / 2,
          sgst_percent: num(r, 'SGST Percent') ?? total / 2,
          hsn_code: orNull(str(r, 'HSN Code')),
          display_order: num(r, 'Display Order') ?? 0,
          is_active: true,
        };
      });
      return insertRecords('gst_rates', records);
    },
  },

  hsn_code: {
    entityType: 'hsn_code',
    table: 'hsn_codes',
    global: true,
    columns: [
      { templateColumn: 'HSN Code', required: true, description: 'HSN or SAC code, e.g. 30049099' },
      { templateColumn: 'Description', required: true, description: 'Goods/service description' },
      { templateColumn: 'GST Rate', required: false, description: 'Applicable GST percent' },
      { templateColumn: 'Category', required: false, description: 'e.g. Medicine, Service, Cosmetic' },
    ],
    validateRow: requireFields(['HSN Code', 'Description']),
    importData: async (rows) => {
      const records = rows.map((r) => ({
        hsn_code: str(r, 'HSN Code'),
        description: str(r, 'Description'),
        gst_rate: num(r, 'GST Rate'),
        category: orNull(str(r, 'Category')),
        is_active: true,
      }));
      return insertRecords('hsn_codes', records);
    },
  },

  clinic_tax_rate: {
    entityType: 'clinic_tax_rate',
    table: 'clinic_tax_rates',
    columns: [
      { templateColumn: 'Tax Name', required: true, description: 'e.g. GST 18% - Services' },
      { templateColumn: 'Tax Percent', required: true, description: 'Total percent, e.g. 18' },
      { templateColumn: 'Applies To', required: false, description: 'services | products | medicines | all' },
      { templateColumn: 'HSN/SAC Code', required: false, description: 'Linked HSN or SAC code' },
      { templateColumn: 'Is Default', required: false, description: 'Yes for the clinic default rate' },
    ],
    validateRow: requireFields(['Tax Name', 'Tax Percent'], (row) =>
      num(row, 'Tax Percent') === null ? 'Tax Percent must be a number' : null
    ),
    importData: async (rows, ctx) => {
      const records = rows.map((r) => ({
        clinic_id: ctx.clinicId ?? r.__clinic_id,
        tax_name: str(r, 'Tax Name'),
        tax_percent: num(r, 'Tax Percent') ?? 0,
        applies_to: orNull(str(r, 'Applies To').toLowerCase()) ?? 'all',
        hsn_sac_code: orNull(str(r, 'HSN/SAC Code')),
        is_default: bool(r, 'Is Default', false),
        is_active: true,
      }));
      return insertRecords('clinic_tax_rates', records);
    },
  },

  invoice_series: {
    entityType: 'invoice_series',
    table: 'invoice_number_series',
    columns: [
      { templateColumn: 'Prefix', required: true, description: 'Invoice prefix, e.g. INV or MED/26-27/' },
      { templateColumn: 'Current Number', required: false, description: 'Last used number (next invoice = this + 1)' },
      { templateColumn: 'Padding', required: false, description: 'Digits to pad to, default 4' },
      { templateColumn: 'Branch Name', required: false, description: 'Leave blank for a clinic-wide series' },
      { templateColumn: 'Is Default', required: false, description: 'Yes for the series used by default' },
    ],
    validateRow: requireFields(['Prefix']),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, null);
        if (unresolved) {
          console.error('[bulk-import] invoice series: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          prefix: str(r, 'Prefix').toUpperCase(),
          current_number: num(r, 'Current Number') ?? 0,
          padding: num(r, 'Padding') ?? 4,
          is_default: bool(r, 'Is Default', false),
          is_active: true,
        });
      });
      return insertRecords('invoice_number_series', records, failed);
    },
  },

  /* ------------------------------------------------------------- consents */
  consent_template: {
    entityType: 'consent_template',
    table: 'consent_templates',
    columns: [
      { templateColumn: 'Template Name', required: true, description: 'e.g. Laser Hair Reduction Consent' },
      { templateColumn: 'Description', required: false, description: 'Short summary shown in the picker' },
      { templateColumn: 'Content', required: true, description: 'Consent body. Use ## Heading to split sections' },
      { templateColumn: 'Patient Signature', required: false, description: 'Yes / No (default Yes)' },
      { templateColumn: 'Doctor Signature', required: false, description: 'Yes / No (default Yes)' },
      { templateColumn: 'Witness Signature', required: false, description: 'Yes / No (default No)' },
    ],
    validateRow: requireFields(['Template Name', 'Content']),
    importData: async (rows, ctx) => {
      const records = rows.map((r) => {
        const content = str(r, 'Content');
        const sections: Array<{ id: string; title: string; content: string; requiresAcknowledgment: boolean }> = [];
        let current: { title: string; body: string[] } | null = null;
        content.split('\n').forEach((line) => {
          const m = line.match(/^##\s+(.+)$/);
          if (m) {
            if (current) {
              sections.push({ id: String(sections.length + 1), title: current.title, content: current.body.join('\n').trim(), requiresAcknowledgment: true });
            }
            current = { title: m[1].trim(), body: [] };
          } else if (current) {
            current.body.push(line);
          }
        });
        if (current) {
          sections.push({ id: String(sections.length + 1), title: (current as { title: string }).title, content: (current as { body: string[] }).body.join('\n').trim(), requiresAcknowledgment: true });
        }
        const witness = bool(r, 'Witness Signature', false);
        return {
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          doctor_id: ctx.doctorId ?? null,
          template_name: str(r, 'Template Name'),
          template_description: orNull(str(r, 'Description')),
          template_content: sections.length
            ? { sections }
            : { sections: [{ id: '1', title: 'Consent', content, requiresAcknowledgment: true }] },
          required_fields: ['patient_name', 'signature'],
          requires_witness: witness,
          signature_requirements: {
            patient: bool(r, 'Patient Signature'),
            doctor: bool(r, 'Doctor Signature'),
            witness,
          },
          is_active: true,
          version: 1,
        };
      });
      return insertRecords('consent_templates', records);
    },
  },

  /* ------------------------------------------------ package_consent_template */
  package_consent_template: {
    entityType: 'package_consent_template',
    table: 'package_consent_templates',
    columns: [
      { templateColumn: 'Template Name', required: true, description: 'e.g. Standard Package Booking Consent' },
      { templateColumn: 'Package Name', required: false, description: 'Treatment package name to link (leave blank for clinic default)' },
      { templateColumn: 'Header Title', required: false, description: 'Default: PACKAGE BOOKING CONSENT FORM' },
      { templateColumn: 'Terms and Conditions', required: true, description: 'List of terms, e.g. "## 1. Package Validity\\nText... ## 2. Session Schedule\\nText..."' },
      { templateColumn: 'Declaration Text', required: false, description: 'Patient declaration text' },
    ],
    validateRow: requireFields(['Template Name', 'Terms and Conditions']),
    importData: async (rows, ctx) => {
      let pkgMap: Record<string, string> = {};
      if (ctx.clinicId) {
        const { data: pkgs } = await (supabase.from('treatment_packages') as any)
          .select('id, package_name')
          .eq('clinic_id', ctx.clinicId);
        (pkgs || []).forEach((p: any) => {
          if (p.package_name) pkgMap[p.package_name.trim().toLowerCase()] = p.id;
        });
      }

      const records = rows.map((r) => {
        const rawTerms = str(r, 'Terms and Conditions');
        const termsArr: Array<{ title: string; text: string }> = [];
        let curTitle = 'Terms & Conditions';
        let curLines: string[] = [];

        rawTerms.split('\n').forEach((line) => {
          const m = line.match(/^##\s+(.+)$/) || line.match(/^(\d+\.\s*[^:]+):\s*(.*)$/);
          if (m) {
            if (curLines.length > 0) {
              termsArr.push({ title: curTitle, text: curLines.join(' ').trim() });
              curLines = [];
            }
            curTitle = m[1].replace(/^\d+\.\s*/, '').trim();
            if (m[2]?.trim()) curLines.push(m[2].trim());
          } else if (line.trim()) {
            curLines.push(line.trim());
          }
        });
        if (curLines.length > 0) {
          termsArr.push({ title: curTitle, text: curLines.join(' ').trim() });
        }
        if (termsArr.length === 0) {
          termsArr.push({ title: 'Terms & Conditions', text: rawTerms });
        }

        const pkgName = str(r, 'Package Name');
        const resolvedPkgId = pkgName ? (pkgMap[pkgName.trim().toLowerCase()] || null) : null;

        return {
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          template_name: str(r, 'Template Name'),
          package_id: resolvedPkgId,
          title: str(r, 'Header Title') || 'PACKAGE BOOKING CONSENT FORM',
          terms_and_conditions: termsArr,
          declaration_text: str(r, 'Declaration Text') || 'I confirm that I have read and understood all the above terms and conditions. I voluntarily agree to the package validity, session schedule, advance payment requirements, and no-refund policy. I accept these terms and conditions and agree to abide by them.',
          is_active: true,
        };
      });
      return insertRecords('package_consent_templates', records);
    },
  },

  /* ---------------------------------------------------------------- kiosk */
  kiosk_device: {
    entityType: 'kiosk_device',
    table: 'doctor_kiosks',
    global: true,
    columns: [
      { templateColumn: 'Kiosk Name', required: true, description: 'Friendly name, e.g. Reception Tablet 1' },
      { templateColumn: 'Kiosk Identifier', required: true, description: 'Unique device identifier / serial' },
      { templateColumn: 'Location', required: false, description: 'Where the device is placed' },
      { templateColumn: 'Status', required: false, description: 'active | inactive (default active)' },
    ],
    validateRow: requireFields(['Kiosk Name', 'Kiosk Identifier']),
    importData: async (rows, ctx) => {
      if (!ctx.doctorId) {
        console.error('[bulk-import] kiosk import requires a doctor context');
        return { success: 0, failed: rows.length };
      }
      const records = rows.map((r) => ({
        doctor_id: ctx.doctorId,
        kiosk_name: str(r, 'Kiosk Name'),
        kiosk_identifier: str(r, 'Kiosk Identifier'),
        location: orNull(str(r, 'Location')),
        status: str(r, 'Status').toLowerCase() || 'active',
      }));
      return insertRecords('doctor_kiosks', records);
    },
  },

  /* ------------------------------------------------------------- feedback */
  feedback_question: {
    entityType: 'feedback_question',
    table: 'feedback_questions',
    columns: [
      { templateColumn: 'Question Text', required: true, description: 'The question shown to the patient' },
      { templateColumn: 'Question Type', required: true, description: 'rating | nps | yes_no | single_choice | multi_choice | text' },
      { templateColumn: 'Options', required: false, description: 'Choices separated by | (choice types only)' },
      { templateColumn: 'Required', required: false, description: 'Yes / No (default Yes)' },
      { templateColumn: 'Sequence', required: false, description: 'Display order' },
      { templateColumn: 'Branch Name', required: false, description: 'Leave blank to apply clinic-wide' },
    ],
    validateRow: requireFields(['Question Text', 'Question Type'], (row) => {
      const type = str(row, 'Question Type').toLowerCase().replace(/[\s-]+/g, '_');
      const allowed = ['rating', 'nps', 'yes_no', 'single_choice', 'multi_choice', 'text'];
      if (!allowed.includes(type)) return `Question Type must be one of: ${allowed.join(', ')}`;
      if (['single_choice', 'multi_choice'].includes(type) && splitList(row, 'Options').length < 2) {
        return 'Choice questions need at least 2 options separated by |';
      }
      return null;
    }),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r, i) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        if (unresolved) {
          console.error('[bulk-import] feedback question: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          question_text: str(r, 'Question Text'),
          question_type: str(r, 'Question Type').toLowerCase().replace(/[\s-]+/g, '_'),
          options: splitList(r, 'Options'),
          is_required: bool(r, 'Required'),
          sequence: num(r, 'Sequence') ?? i + 1,
          is_active: true,
        });
      });
      return insertRecords('feedback_questions', records, failed);
    },
  },

  /* -------------------------------------------------------------- finance */
  expense_category: {
    entityType: 'expense_category',
    table: 'expense_categories',
    columns: [
      { templateColumn: 'Category Name', required: true, description: 'e.g. Rent, Salaries, Consumables' },
      { templateColumn: 'Category Code', required: false, description: 'Short code for reports' },
    ],
    validateRow: requireFields(['Category Name']),
    importData: async (rows, ctx) => {
      const records = rows.map((r) => ({
        clinic_id: ctx.clinicId ?? r.__clinic_id,
        category_name: str(r, 'Category Name'),
        category_code: orNull(str(r, 'Category Code').toUpperCase()),
        is_active: true,
      }));
      return insertRecords('expense_categories', records);
    },
  },

  financial_account: {
    entityType: 'financial_account',
    table: 'financial_accounts',
    columns: [
      { templateColumn: 'Account Name', required: true, description: 'e.g. Front Desk Cash, HDFC Current A/c' },
      { templateColumn: 'Account Type', required: true, description: 'cash | bank | upi | wallet | other' },
      { templateColumn: 'Opening Balance', required: false, description: 'Balance to start from (default 0)' },
      { templateColumn: 'Is Primary', required: false, description: 'Yes for the default account' },
      { templateColumn: 'Branch Name', required: false, description: 'Leave blank for clinic-wide' },
    ],
    validateRow: requireFields(['Account Name', 'Account Type'], (row) => {
      const type = str(row, 'Account Type').toLowerCase();
      const allowed = ['cash', 'bank', 'upi', 'wallet', 'other'];
      return allowed.includes(type) ? null : `Account Type must be one of: ${allowed.join(', ')}`;
    }),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        if (unresolved) {
          console.error('[bulk-import] financial account: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          name: str(r, 'Account Name'),
          account_type: str(r, 'Account Type').toLowerCase(),
          current_balance: num(r, 'Opening Balance') ?? 0,
          is_primary: bool(r, 'Is Primary', false),
          is_active: true,
        });
      });
      return insertRecords('financial_accounts', records, failed);
    },
  },

  coupon: {
    entityType: 'coupon',
    table: 'coupons',
    columns: [
      { templateColumn: 'Code', required: true, description: 'Coupon code customers enter, e.g. DIWALI20' },
      { templateColumn: 'Description', required: false, description: 'Internal description' },
      { templateColumn: 'Discount Type', required: true, description: 'percent | amount' },
      { templateColumn: 'Discount Value', required: true, description: '20 for 20% or ₹20 off' },
      { templateColumn: 'Min Invoice Amount', required: false, description: 'Minimum bill value to allow the coupon' },
      { templateColumn: 'Max Discount Amount', required: false, description: 'Cap on the discount (percent coupons)' },
      { templateColumn: 'Usage Limit', required: false, description: 'Total number of redemptions allowed' },
      { templateColumn: 'Valid From', required: false, description: 'DD-MM-YYYY' },
      { templateColumn: 'Valid Until', required: false, description: 'DD-MM-YYYY' },
      { templateColumn: 'Branch Name', required: false, description: 'Leave blank for all branches' },
    ],
    validateRow: requireFields(['Code', 'Discount Type', 'Discount Value'], (row) => {
      const type = str(row, 'Discount Type').toLowerCase();
      if (!['percent', 'amount', 'percentage', 'flat'].includes(type)) {
        return 'Discount Type must be percent or amount';
      }
      const value = num(row, 'Discount Value');
      if (value === null || value <= 0) return 'Discount Value must be a positive number';
      if (['percent', 'percentage'].includes(type) && value > 100) return 'Percent discount cannot exceed 100';
      return null;
    }),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, null);
        if (unresolved) {
          console.error('[bulk-import] coupon: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        const rawType = str(r, 'Discount Type').toLowerCase();
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          code: str(r, 'Code').toUpperCase(),
          description: orNull(str(r, 'Description')),
          discount_type: ['percent', 'percentage'].includes(rawType) ? 'percent' : 'amount',
          discount_value: num(r, 'Discount Value') ?? 0,
          min_invoice_amount: num(r, 'Min Invoice Amount'),
          max_discount_amount: num(r, 'Max Discount Amount'),
          usage_limit: num(r, 'Usage Limit'),
          valid_from: parseImportDate(r, 'Valid From'),
          valid_until: parseImportDate(r, 'Valid Until'),
          is_active: true,
        });
      });
      return insertRecords('coupons', records, failed);
    },
  },

  /* ============================================================= Phase 2 ===
   * People, pricing matrix and stock. Rows that reference a person, procedure,
   * product or machine by name are resolved to ids here; unresolved references
   * are reported as row failures instead of writing a null scope.
   * ======================================================================== */

  doctor_profile: {
    entityType: 'doctor_profile',
    table: 'doctor_profiles',
    columns: [
      { templateColumn: 'Full Name', required: true, description: 'Doctor name as it should appear on prescriptions' },
      { templateColumn: 'Email', required: true, description: 'Login email. An account is created if it does not exist; credentials are issued later from User Management' },
      { templateColumn: 'Phone', required: false, description: '10-digit mobile number' },
      { templateColumn: 'Medical License Number', required: true, description: 'State medical council registration number' },
      { templateColumn: 'Specialization', required: false, description: 'Pipe separated, e.g. Dermatology | Trichology' },
      { templateColumn: 'Years Of Experience', required: false, description: 'Whole number of years' },
      { templateColumn: 'Qualifications', required: false, description: 'Pipe separated, e.g. MBBS | MD Dermatology' },
      { templateColumn: 'Default Branch Name', required: false, description: 'Must match an existing branch name or code' },
    ],
    validateRow: requireFields(['Full Name', 'Email', 'Medical License Number'], (row) => {
      const email = str(row, 'Email');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return 'Email is not a valid address';
      return null;
    }),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let success = 0;
      let failed = 0;
      for (const r of rows) {
        const { branchId, unresolved } = resolveBranch(r, branchMap, null);
        if (unresolved) {
          console.error('[bulk-import] doctor: unknown branch', str(r, 'Default Branch Name'));
          failed += 1;
          continue;
        }
        try {
          const { data, error } = await supabase.functions.invoke('register-clinic-doctor', {
            body: {
              clinic_id: ctx.clinicId ?? r.__clinic_id,
              email: str(r, 'Email').toLowerCase(),
              full_name: str(r, 'Full Name'),
              phone: orNull(str(r, 'Phone')),
              medical_license_number: str(r, 'Medical License Number'),
              specialization: splitList(r, 'Specialization'),
            },
          });
          if (error || (data as any)?.error) {
            console.error('[bulk-import] doctor row failed', error?.message || (data as any)?.error);
            failed += 1;
            continue;
          }
          const doctorId = (data as any)?.doctor_id || (data as any)?.doctor?.id;
          const extras: Record<string, any> = {};
          const years = num(r, 'Years Of Experience');
          if (years !== null) extras.years_of_experience = years;
          const quals = splitList(r, 'Qualifications');
          if (quals.length) extras.credentials = quals;
          if (branchId) extras.default_branch_id = branchId;
          if (doctorId && Object.keys(extras).length) {
            await (supabase.from('doctor_profiles') as any).update(extras).eq('id', doctorId);
          }
          success += 1;
        } catch (e: any) {
          console.error('[bulk-import] doctor row threw', e?.message);
          failed += 1;
        }
      }
      return { success, failed };
    },
  },

  doctor_branch_schedule: {
    entityType: 'doctor_branch_schedule',
    table: 'doctor_branch_schedules',
    columns: [
      { templateColumn: 'Doctor Email', required: true, description: 'Email of an existing clinic doctor' },
      { templateColumn: 'Branch Name', required: true, description: 'Must match an existing branch name or code' },
      { templateColumn: 'Weekday', required: true, description: 'Monday…Sunday (or 0=Sunday … 6=Saturday)' },
      { templateColumn: 'Start Time', required: true, description: '24h HH:MM, e.g. 10:00' },
      { templateColumn: 'End Time', required: true, description: '24h HH:MM, e.g. 18:30' },
      { templateColumn: 'Effective From', required: false, description: 'DD-MM-YYYY (blank = immediately)' },
      { templateColumn: 'Effective Until', required: false, description: 'DD-MM-YYYY (blank = open ended)' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Doctor Email', 'Branch Name', 'Weekday', 'Start Time', 'End Time'], (row) => {
      if (parseWeekday(row, 'Weekday') === null) return 'Weekday must be a day name or 0-6';
      const start = parseTime(row, 'Start Time');
      const end = parseTime(row, 'End Time');
      if (!start || !end) return 'Start Time and End Time must be HH:MM';
      if (start >= end) return 'End Time must be after Start Time';
      return null;
    }),
    importData: async (rows, ctx) => {
      const [branchMap, doctorMap] = await Promise.all([
        loadBranchMap(ctx.clinicId),
        loadDoctorMap(ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        const doctorId = doctorMap.get(str(r, 'Doctor Email').toLowerCase());
        if (unresolved || !branchId || !doctorId) {
          console.error('[bulk-import] schedule: unresolved doctor/branch', str(r, 'Doctor Email'), str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          doctor_id: doctorId,
          branch_id: branchId,
          day_of_week: parseWeekday(r, 'Weekday'),
          start_time: parseTime(r, 'Start Time'),
          end_time: parseTime(r, 'End Time'),
          effective_from: parseImportDate(r, 'Effective From'),
          effective_until: parseImportDate(r, 'Effective Until'),
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('doctor_branch_schedules', records, failed);
    },
  },

  doctor_branch_fee: {
    entityType: 'doctor_branch_fee',
    table: 'doctor_branch_fees',
    columns: [
      { templateColumn: 'Doctor Email', required: true, description: 'Email of an existing clinic doctor' },
      { templateColumn: 'Branch Name', required: false, description: 'Blank = default fee for every branch' },
      { templateColumn: 'Consultation Fee', required: true, description: 'First consultation fee in ₹' },
      { templateColumn: 'Follow Up Fee', required: false, description: 'Follow-up consultation fee in ₹' },
      { templateColumn: 'Emergency Fee', required: false, description: 'After-hours / emergency fee in ₹' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Doctor Email', 'Consultation Fee'], (row) => {
      const fee = num(row, 'Consultation Fee');
      if (fee === null || fee < 0) return 'Consultation Fee must be a number';
      return null;
    }),
    importData: async (rows, ctx) => {
      const [branchMap, doctorMap] = await Promise.all([
        loadBranchMap(ctx.clinicId),
        loadDoctorProfileUserMap(ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, null);
        const doctorId = doctorMap.get(str(r, 'Doctor Email').toLowerCase());
        if (unresolved || !doctorId) {
          console.error('[bulk-import] fee: unresolved doctor/branch', str(r, 'Doctor Email'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          doctor_id: doctorId,
          branch_id: branchId,
          consultation_fee: num(r, 'Consultation Fee') ?? 0,
          follow_up_fee: num(r, 'Follow Up Fee'),
          emergency_fee: num(r, 'Emergency Fee'),
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('doctor_branch_fees', records, failed);
    },
  },

  branch_price_override: {
    entityType: 'branch_price_override',
    table: 'branch_price_overrides',
    columns: [
      { templateColumn: 'Branch Name', required: true, description: 'Must match an existing branch name or code' },
      { templateColumn: 'Procedure Name', required: true, description: 'Must match a procedure name or code in the clinic catalogue' },
      { templateColumn: 'Override Price', required: true, description: 'Branch selling price in ₹' },
      { templateColumn: 'Reason', required: false, description: 'Why this branch differs, e.g. Metro pricing' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Branch Name', 'Procedure Name', 'Override Price'], (row) => {
      const price = num(row, 'Override Price');
      if (price === null || price < 0) return 'Override Price must be a number';
      return null;
    }),
    importData: async (rows, ctx) => {
      const [branchMap, procedureMap] = await Promise.all([
        loadBranchMap(ctx.clinicId),
        loadProcedureMap(ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        const procedureId = procedureMap.get(str(r, 'Procedure Name').toLowerCase());
        if (unresolved || !branchId || !procedureId) {
          console.error('[bulk-import] price override: unresolved branch/procedure', str(r, 'Branch Name'), str(r, 'Procedure Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          procedure_id: procedureId,
          override_price: num(r, 'Override Price') ?? 0,
          override_reason: orNull(str(r, 'Reason')),
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('branch_price_overrides', records, failed);
    },
  },

  inventory_batch: {
    entityType: 'inventory_batch',
    table: 'inventory_batches',
    columns: [
      { templateColumn: 'Item Name', required: true, description: 'Must match an inventory item name or code' },
      { templateColumn: 'Batch Number', required: true, description: 'Batch / lot number printed on the pack' },
      { templateColumn: 'Branch Name', required: false, description: 'Branch holding the stock (blank = active branch)' },
      { templateColumn: 'Quantity', required: true, description: 'Opening quantity on hand' },
      { templateColumn: 'Expiry Date', required: false, description: 'DD-MM-YYYY' },
      { templateColumn: 'Manufacture Date', required: false, description: 'DD-MM-YYYY' },
      { templateColumn: 'Purchase Price', required: false, description: 'Landed cost per unit in ₹' },
      { templateColumn: 'MRP', required: false, description: 'Printed MRP per unit in ₹' },
      { templateColumn: 'Vendor Name', required: false, description: 'Supplier this batch came from' },
      { templateColumn: 'Notes', required: false, description: 'Free text, e.g. Opening stock migration' },
    ],
    validateRow: requireFields(['Item Name', 'Batch Number', 'Quantity'], (row) => {
      const qty = num(row, 'Quantity');
      if (qty === null || qty < 0) return 'Quantity must be a number';
      if (str(row, 'Expiry Date') && !parseImportDate(row, 'Expiry Date')) return 'Expiry Date must be DD-MM-YYYY';
      return null;
    }),
    importData: async (rows, ctx) => {
      const [branchMap, itemMap, vendorMap] = await Promise.all([
        loadBranchMap(ctx.clinicId),
        loadInventoryItemMap(ctx.clinicId),
        loadVendorMap(ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        const itemId = itemMap.get(str(r, 'Item Name').toLowerCase());
        if (unresolved || !itemId) {
          console.error('[bulk-import] batch: unresolved item/branch', str(r, 'Item Name'), str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        const vendorName = str(r, 'Vendor Name');
        const vendorId = vendorName ? vendorMap.get(vendorName.toLowerCase()) ?? null : null;
        if (vendorName && !vendorId) {
          console.error('[bulk-import] batch: unknown vendor', vendorName);
          failed += 1;
          return;
        }
        const qty = num(r, 'Quantity') ?? 0;
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          inventory_item_id: itemId,
          vendor_id: vendorId,
          batch_number: str(r, 'Batch Number'),
          quantity_received: qty,
          quantity_remaining: qty,
          expiry_date: parseImportDate(r, 'Expiry Date'),
          manufacture_date: parseImportDate(r, 'Manufacture Date'),
          purchase_price: num(r, 'Purchase Price'),
          mrp: num(r, 'MRP'),
          notes: orNull(str(r, 'Notes')),
        });
      });
      return insertRecords('inventory_batches', records, failed);
    },
  },

  equipment_calibration: {
    entityType: 'equipment_calibration',
    table: 'equipment_calibration',
    columns: [
      { templateColumn: 'Resource Name', required: true, description: 'Must match a machine / room in Resources' },
      { templateColumn: 'Calibration Date', required: true, description: 'DD-MM-YYYY' },
      { templateColumn: 'Certificate Expires', required: false, description: 'DD-MM-YYYY' },
      { templateColumn: 'Certified By', required: false, description: 'Engineer or agency name' },
      { templateColumn: 'Passed', required: false, description: 'Yes / No (default Yes)' },
      { templateColumn: 'Failure Reason', required: false, description: 'Required when Passed = No' },
      { templateColumn: 'Notes', required: false, description: 'Observations for the log' },
    ],
    validateRow: requireFields(['Resource Name', 'Calibration Date'], (row) => {
      if (!parseImportDate(row, 'Calibration Date')) return 'Calibration Date must be DD-MM-YYYY';
      if (!bool(row, 'Passed') && !str(row, 'Failure Reason')) return 'Failure Reason is required when Passed = No';
      return null;
    }),
    importData: async (rows, ctx) => {
      const resourceMap = await loadResourceMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const resourceId = resourceMap.get(str(r, 'Resource Name').toLowerCase());
        if (!resourceId) {
          console.error('[bulk-import] calibration: unknown resource', str(r, 'Resource Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          resource_id: resourceId,
          calibration_date: parseImportDate(r, 'Calibration Date'),
          certification_expires: parseImportDate(r, 'Certificate Expires'),
          certified_by: orNull(str(r, 'Certified By')),
          passed: bool(r, 'Passed'),
          failure_reason: orNull(str(r, 'Failure Reason')),
          notes: orNull(str(r, 'Notes')),
        });
      });
      return insertRecords('equipment_calibration', records, failed);
    },
  },

  equipment_maintenance: {
    entityType: 'equipment_maintenance',
    table: 'equipment_maintenance',
    columns: [
      { templateColumn: 'Resource Name', required: true, description: 'Must match a machine / room in Resources' },
      { templateColumn: 'Maintenance Type', required: true, description: 'preventive | corrective | amc | inspection' },
      { templateColumn: 'Branch Name', required: false, description: 'Branch where the machine sits' },
      { templateColumn: 'Scheduled Date', required: false, description: 'DD-MM-YYYY' },
      { templateColumn: 'Next Maintenance Date', required: false, description: 'DD-MM-YYYY' },
      { templateColumn: 'Vendor Name', required: false, description: 'Service vendor (free text)' },
      { templateColumn: 'Vendor Contact', required: false, description: 'Phone or email of the engineer' },
      { templateColumn: 'Cost', required: false, description: 'Service cost in ₹' },
      { templateColumn: 'Description', required: false, description: 'Scope of work' },
      { templateColumn: 'Status', required: false, description: 'scheduled | in_progress | completed (default scheduled)' },
    ],
    validateRow: requireFields(['Resource Name', 'Maintenance Type']),
    importData: async (rows, ctx) => {
      const [resourceMap, branchMap] = await Promise.all([
        loadResourceMap(ctx.clinicId),
        loadBranchMap(ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const resourceId = resourceMap.get(str(r, 'Resource Name').toLowerCase());
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        if (!resourceId || unresolved) {
          console.error('[bulk-import] maintenance: unresolved resource/branch', str(r, 'Resource Name'));
          failed += 1;
          return;
        }
        const status = str(r, 'Status').toLowerCase().replace(/\s+/g, '_');
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          resource_id: resourceId,
          maintenance_type: str(r, 'Maintenance Type').toLowerCase(),
          description: orNull(str(r, 'Description')),
          scheduled_at: parseImportDate(r, 'Scheduled Date'),
          next_maintenance_date: parseImportDate(r, 'Next Maintenance Date'),
          vendor_name: orNull(str(r, 'Vendor Name')),
          vendor_contact: orNull(str(r, 'Vendor Contact')),
          cost: num(r, 'Cost'),
          status: status || 'scheduled',
        });
      });
      return insertRecords('equipment_maintenance', records, failed);
    },
  },

  cold_chain_device: {
    entityType: 'cold_chain_device',
    table: 'cold_chain_devices',
    columns: [
      { templateColumn: 'Device Name', required: true, description: 'e.g. Vaccine Fridge - Store Room' },
      { templateColumn: 'Device Serial', required: false, description: 'Serial number of the logger / fridge' },
      { templateColumn: 'Branch Name', required: false, description: 'Branch the device sits in' },
      { templateColumn: 'Location', required: false, description: 'Room / shelf description' },
      { templateColumn: 'Min Temp', required: false, description: 'Lower alert limit in °C (default 2)' },
      { templateColumn: 'Max Temp', required: false, description: 'Upper alert limit in °C (default 8)' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Device Name'], (row) => {
      const min = num(row, 'Min Temp');
      const max = num(row, 'Max Temp');
      if (min !== null && max !== null && min >= max) return 'Max Temp must be greater than Min Temp';
      return null;
    }),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        if (unresolved) {
          console.error('[bulk-import] cold chain: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          device_name: str(r, 'Device Name'),
          device_serial: orNull(str(r, 'Device Serial')),
          location_description: orNull(str(r, 'Location')),
          min_temp: num(r, 'Min Temp') ?? 2,
          max_temp: num(r, 'Max Temp') ?? 8,
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('cold_chain_devices', records, failed);
    },
  },

  /* -------------------------------------------- patient opening balances */
  /**
   * Migration-only importer: one row per patient carrying the balances they
   * arrive with. Nothing here is treated as a new sale — the invoice is stamped
   * `invoice_type = 'opening_balance'`, the wallet credit and the package row
   * are tagged the same way, so revenue reports can exclude them.
   */
  patient_opening_balance: {
    entityType: 'patient_opening_balance',
    table: 'invoices',
    columns: [
      { templateColumn: 'Patient Phone', required: true, description: '10-digit mobile of an already-registered patient' },
      { templateColumn: 'Patient Name', required: false, description: 'Only used to confirm the match in the log' },
      { templateColumn: 'Outstanding Due', required: false, description: 'Amount the patient still owes, in ₹' },
      { templateColumn: 'Advance Credit', required: false, description: 'Advance / wallet credit held for the patient, in ₹' },
      { templateColumn: 'Package Name', required: false, description: 'Must match a package in Treatment Packages' },
      { templateColumn: 'Doctor Email', required: false, description: 'Required for carried-over package sessions; email of an existing clinic consulting doctor' },
      { templateColumn: 'Sessions Remaining', required: false, description: 'Sessions still owed on that package' },
      { templateColumn: 'Package Valid Until', required: false, description: 'DD-MM-YYYY (defaults to package validity)' },
      { templateColumn: 'As On Date', required: false, description: 'Cut-off date of the balance, DD-MM-YYYY (defaults to today)' },
      { templateColumn: 'Notes', required: false, description: 'Reference from the old system' },
    ],
    validateRow: (row, rowIndex) => {
      if (phoneKey(str(row, 'Patient Phone')).length !== 10) {
        return err(row, rowIndex, 'Patient Phone must contain a 10-digit mobile number');
      }
      const due = num(row, 'Outstanding Due') ?? 0;
      const advance = num(row, 'Advance Credit') ?? 0;
      const pkg = str(row, 'Package Name');
      const sessions = num(row, 'Sessions Remaining') ?? 0;
      if (due < 0 || advance < 0) return err(row, rowIndex, 'Amounts cannot be negative');
      if (pkg && sessions <= 0) return err(row, rowIndex, 'Sessions Remaining is required when a Package Name is given');
      if (!pkg && sessions > 0) return err(row, rowIndex, 'Package Name is required when Sessions Remaining is given');
      if (pkg && !str(row, 'Doctor Email')) return err(row, rowIndex, 'Doctor Email is required for carried-over package sessions');
      if (due === 0 && advance === 0 && !pkg) {
        return err(row, rowIndex, 'Row has nothing to migrate — give a due, an advance or a package');
      }
      return ok(row, rowIndex);
    },
    importData: async (rows, ctx) => {
      const clinicId = ctx.clinicId;
      if (!clinicId) throw new Error('Select a clinic before importing opening balances');
      const [patientMap, packageMap, doctorMap] = await Promise.all([
        loadClinicPatientMap(clinicId),
        loadPackageMap(clinicId),
        rows.some((r) => str(r, 'Package Name')) ? loadDoctorProfileUserMap(clinicId) : Promise.resolve(new Map<string, string>()),
      ]);
      let success = 0;
      let failed = 0;
      const today = new Date().toISOString().slice(0, 10);

      for (const r of rows) {
        const validation = MASTER_IMPORTERS.patient_opening_balance.validateRow(r, 0);
        if (validation.status === 'error') {
          console.error('[bulk-import] opening balance:', validation.message);
          failed += 1;
          continue;
        }
        const patientId = patientMap.get(phoneKey(str(r, 'Patient Phone')));
        if (!patientId) {
          console.error('[bulk-import] opening balance: patient not registered for this clinic', str(r, 'Patient Phone'));
          failed += 1;
          continue;
        }
        const asOn = parseImportDate(r, 'As On Date') || today;
        const note = orNull(str(r, 'Notes')) || 'Migrated opening balance';
        const due = num(r, 'Outstanding Due') ?? 0;
        const advance = num(r, 'Advance Credit') ?? 0;
        const pkgName = str(r, 'Package Name');
        const sessions = num(r, 'Sessions Remaining') ?? 0;
        const pkg = pkgName ? packageMap.get(pkgName.toLowerCase()) : undefined;
        const doctorId = pkgName ? doctorMap.get(str(r, 'Doctor Email').toLowerCase()) : undefined;
        // Resolve package and doctor before any invoice/wallet write so a bad
        // package reference cannot leave an already-imported balance behind.
        if (pkgName && (!pkg || !doctorId)) {
          console.error('[bulk-import] opening balance: unknown package or clinic doctor', pkgName);
          failed += 1;
          continue;
        }
        let rowFailed = false;

        /* 1. Outstanding due -> opening-balance invoice (paid_amount 0) */
        if (due > 0) {
          const { error } = await (supabase.from('invoices') as any).insert({
            clinic_id: clinicId,
            branch_id: ctx.branchId ?? r.__branch_id ?? null,
            patient_id: patientId,
            invoice_date: asOn,
            subtotal: due,
            total_amount: due,
            paid_amount: 0,
            tax_amount: 0,
            status: 'sent',
            invoice_type: 'opening_balance',
            is_backdated: true,
            notes: `Opening balance (data migration). ${note}`,
          });
          if (error) {
            console.error('[bulk-import] opening balance invoice failed', error.message);
            rowFailed = true;
          }
        }

        /* 2. Advance credit -> wallet credit */
        if (!rowFailed && advance > 0) {
          const { data: existing } = await supabase
            .from('patient_wallets')
            .select('id, balance, total_credited')
            .eq('clinic_id', clinicId)
            .eq('patient_id', patientId)
            .maybeSingle();

          let walletId = existing?.id as string | undefined;
          const newBalance = Number(existing?.balance ?? 0) + advance;

          if (walletId) {
            const { error } = await (supabase.from('patient_wallets') as any)
              .update({
                balance: newBalance,
                total_credited: Number(existing?.total_credited ?? 0) + advance,
                is_active: true,
              })
              .eq('id', walletId);
            if (error) {
              console.error('[bulk-import] wallet update failed', error.message);
              rowFailed = true;
            }
          } else {
            const { data: created, error } = await (supabase.from('patient_wallets') as any)
              .insert({
                clinic_id: clinicId,
                patient_id: patientId,
                balance: advance,
                total_credited: advance,
                total_debited: 0,
                is_active: true,
              })
              .select('id')
              .single();
            if (error || !created) {
              console.error('[bulk-import] wallet create failed', error?.message);
              rowFailed = true;
            } else {
              walletId = created.id;
            }
          }

          if (!rowFailed && walletId) {
            const { error } = await (supabase.from('wallet_transactions') as any).insert({
              wallet_id: walletId,
              transaction_type: 'credit',
              amount: advance,
              balance_after: newBalance,
              reference_type: 'opening_balance',
              notes: `Opening balance as on ${asOn}. ${note}`,
            });
            if (error) {
              console.error('[bulk-import] wallet transaction failed', error.message);
              rowFailed = true;
            }
          }
        }

        /* 3. Remaining package sessions -> patient_packages (zero value) */
        if (!rowFailed && pkg && doctorId && sessions > 0) {
            const validUntil =
              parseImportDate(r, 'Package Valid Until') ||
              new Date(Date.now() + (pkg.validity_days ?? 365) * 86400000).toISOString().slice(0, 10);
            const { error } = await (supabase.from('patient_packages') as any).insert({
              clinic_id: clinicId,
              patient_id: patientId,
              doctor_id: doctorId,
              package_id: pkg.id,
              purchase_date: asOn,
              purchase_price: 0,
              total_sessions: sessions,
              sessions_used: 0,
              valid_from: asOn,
              valid_until: validUntil,
              status: 'active',
              notes: `Opening balance (data migration) — ${sessions} session(s) carried over. ${note}`,
            });
            if (error) {
              console.error('[bulk-import] opening package failed', error.message);
              rowFailed = true;
            }
        }

        if (rowFailed) failed += 1;
        else success += 1;
      }

      return { success, failed };
    },
  },

  /** Standard 12-column patient master importer */
  patient: {
    entityType: 'patient',
    table: 'clinic_patient_relationships',
    columns: [
      {
        templateColumn: 'Clinic Patient ID',
        required: false,
        description: 'Clinic custom ID from your old system (optional)',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Full Name',
        required: true,
        description: 'Patient full name (e.g. Asha Verma)',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Phone',
        required: true,
        description: '10-digit primary mobile number',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Email',
        required: false,
        description: 'Patient email address (optional)',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Date of Birth (DD-MM-YYYY)',
        required: false,
        description: 'Date of birth format DD-MM-YYYY',
        field: { kind: 'date' },
      },
      {
        templateColumn: 'Gender',
        required: false,
        description: 'Male, Female, or Other',
        field: { kind: 'select', options: ['Male', 'Female', 'Other'] },
      },
      {
        templateColumn: 'Language',
        required: false,
        description: 'Preferred language (e.g. English, Hindi, Marathi)',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Address',
        required: false,
        description: 'Residential address / city',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Occupation',
        required: false,
        description: 'Patient occupation / profession',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Reference',
        required: false,
        description: 'Referral source or referring doctor/friend',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Referred By Patient',
        required: false,
        description: 'Existing patient name or clinic patient ID who referred them (matched after import)',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Referred By Doctor',
        required: false,
        description: 'Referring doctor name (clinic or outside doctor)',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Medical Conditions',
        required: false,
        description: 'Known medical conditions (comma-separated)',
        field: { kind: 'text' },
      },
      {
        templateColumn: 'Allergies',
        required: false,
        description: 'Known drug or contact allergies (comma-separated)',
        field: { kind: 'text' },
      },
    ],
    validateRow: (row, rowIndex) => {
      const name = str(row, 'Full Name');
      const phone = phoneKey(str(row, 'Phone'));
      if (!name) return err(row, rowIndex, 'Full Name is required');
      if (phone.length !== 10 && !isInternationalPhone(str(row, 'Phone'))) return err(row, rowIndex, 'Phone must be a 10-digit mobile or an overseas number starting with +country code');
      return ok(row, rowIndex);
    },
    importData: async (rows, ctx) => {
      const clinicId = ctx.clinicId ?? rows[0]?.__clinic_id ?? null;
      if (!clinicId) throw new Error('Clinic ID is required to import patients.');

      const mappedRows = rows.map((r) => ({
        clinicPatientId: str(r, 'Clinic Patient ID') || undefined,
        patientName: str(r, 'Full Name'),
        phone: str(r, 'Phone'),
        email: str(r, 'Email') || undefined,
        birthDate: parseImportDate(r, 'Date of Birth (DD-MM-YYYY)') || undefined,
        gender: str(r, 'Gender') || undefined,
        language: str(r, 'Language') || undefined,
        address: str(r, 'Address') || undefined,
        occupation: str(r, 'Occupation') || undefined,
        reference: str(r, 'Reference') || undefined,
        referredByPatient: str(r, 'Referred By Patient') || undefined,
        referredByDoctor: str(r, 'Referred By Doctor') || undefined,
        medicalConditions: str(r, 'Medical Conditions') || undefined,
        allergies: str(r, 'Allergies') || undefined,
      }));

      let success = 0;
      let failed = 0;
      const batchSize = 100;

      for (let i = 0; i < mappedRows.length; i += batchSize) {
        const chunk = mappedRows.slice(i, i + batchSize);
        try {
          const response = await supabase.functions.invoke('bulk-import-patients', {
            body: {
              clinicId,
              clinic_id: clinicId,
              rows: chunk,
              patients: chunk,
              finalChunk: i + batchSize >= mappedRows.length,
            },
          });
          if (response.error) {
            const errDetail = await readEdgeFunctionError(response.error, 'Patient batch import failed');
            console.error('[patient-import-batch-failed]', errDetail);
            failed += chunk.length;
            continue;
          }
          const data = response.data;
          notifyMissingReferrals(data?.referralMatch);
          if (data?.summary) {
            success += (data.summary.created || 0) + (data.summary.linked_existing || 0);
            failed += (data.summary.failed || 0);
          } else if (Array.isArray(data?.results)) {
            data.results.forEach((res: any) => {
              if (res.status === 'error' || res.status === 'failed') failed++;
              else success++;
            });
          } else {
            success += chunk.length;
          }
        } catch (e) {
          console.error('[patient-import-batch-failed]', e);
          failed += chunk.length;
        }
      }

      return { success, failed };
    },
  },

  /* ------------------------------------------------- Phase 4: gap fill */

  /** Retail (product) selling price per branch. */
  branch_product_price_override: {
    entityType: 'branch_product_price_override',
    table: 'branch_product_price_overrides',
    columns: [
      { templateColumn: 'Branch Name', required: true, description: 'Must match an existing branch name or code' },
      { templateColumn: 'Item Name', required: true, description: 'Must match an inventory item name or code' },
      { templateColumn: 'Override Price', required: true, description: 'Branch retail selling price in ₹' },
      { templateColumn: 'Reason', required: false, description: 'Why this branch differs, e.g. Metro pricing' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Branch Name', 'Item Name', 'Override Price'], (row) => {
      const price = num(row, 'Override Price');
      if (price === null || price < 0) return 'Override Price must be a number';
      return null;
    }),
    importData: async (rows, ctx) => {
      const [branchMap, itemMap] = await Promise.all([
        loadBranchMap(ctx.clinicId),
        loadInventoryItemMap(ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        const itemId = itemMap.get(str(r, 'Item Name').toLowerCase());
        if (unresolved || !branchId || !itemId) {
          console.error('[bulk-import] product price override: unresolved branch/item', str(r, 'Branch Name'), str(r, 'Item Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          inventory_item_id: itemId,
          override_price: num(r, 'Override Price') ?? 0,
          override_reason: orNull(str(r, 'Reason')),
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('branch_product_price_overrides', records, failed);
    },
  },

  /** Global ICD-10 code shortlist. */
  icd_code: {
    entityType: 'icd_code',
    table: 'icd_codes',
    global: true,
    columns: [
      { templateColumn: 'ICD Code', required: true, description: 'ICD-10 code, e.g. L70.0' },
      { templateColumn: 'Description', required: true, description: 'Diagnosis description' },
      { templateColumn: 'Category', required: false, description: 'Chapter / group, e.g. Acne' },
      { templateColumn: 'Subcategory', required: false, description: 'Optional finer grouping' },
      { templateColumn: 'Dermatology Specific', required: false, description: 'Yes / No (default Yes)' },
      { templateColumn: 'Display Order', required: false, description: 'Sort order, lower first' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['ICD Code', 'Description']),
    importData: async (rows) => {
      const records = rows.map((r) => ({
        icd_code: str(r, 'ICD Code').toUpperCase(),
        description: str(r, 'Description'),
        category: orNull(str(r, 'Category')),
        subcategory: orNull(str(r, 'Subcategory')),
        is_dermatology_specific: bool(r, 'Dermatology Specific'),
        display_order: num(r, 'Display Order') ?? 0,
        is_active: bool(r, 'Active'),
      }));
      return insertRecords('icd_codes', records);
    },
  },

  /** Standard regimens mapped to an ICD-10 diagnosis. */
  treatment_protocol: {
    entityType: 'treatment_protocol',
    table: 'diagnosis_treatment_protocols',
    global: true,
    columns: [
      { templateColumn: 'Protocol Name', required: true, description: 'e.g. Moderate acne – first line' },
      { templateColumn: 'ICD Code', required: false, description: 'Existing ICD-10 code this protocol treats' },
      { templateColumn: 'Severity Level', required: false, description: 'mild / moderate / severe' },
      { templateColumn: 'Age Group', required: false, description: 'e.g. adult, paediatric' },
      { templateColumn: 'Treatment Line', required: false, description: '1 = first line, 2 = second line…' },
      { templateColumn: 'Medications', required: false, description: 'Pipe separated, e.g. Adapalene 0.1% HS | Doxycycline 100mg OD' },
      { templateColumn: 'Procedures', required: false, description: 'Pipe separated procedure names' },
      { templateColumn: 'Monitoring Notes', required: false, description: 'Follow-up / monitoring guidance' },
      { templateColumn: 'Contraindications', required: false, description: 'Pipe separated' },
      { templateColumn: 'References', required: false, description: 'Pipe separated citations or links' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Protocol Name']),
    importData: async (rows) => {
      const codes = Array.from(
        new Set(rows.map((r) => str(r, 'ICD Code').toUpperCase()).filter(Boolean))
      );
      const icdMap = new Map<string, string>();
      if (codes.length) {
        const { data } = await supabase
          .from('icd_codes')
          .select('id, icd_code')
          .in('icd_code', codes);
        (data || []).forEach((c: any) => icdMap.set(String(c.icd_code).toUpperCase(), c.id));
      }
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const code = str(r, 'ICD Code').toUpperCase();
        if (code && !icdMap.has(code)) {
          console.error('[bulk-import] protocol: unknown ICD code', code);
          failed += 1;
          return;
        }
        records.push({
          protocol_name: str(r, 'Protocol Name'),
          icd_code_id: code ? icdMap.get(code) : null,
          severity_level: orNull(str(r, 'Severity Level').toLowerCase()),
          age_group: orNull(str(r, 'Age Group')),
          treatment_line: num(r, 'Treatment Line') ?? 1,
          medications: splitList(r, 'Medications').map((m) => ({ name: m })),
          procedures: splitList(r, 'Procedures').map((p) => ({ name: p })),
          monitoring_notes: orNull(str(r, 'Monitoring Notes')),
          contraindications: splitList(r, 'Contraindications'),
          clinical_references: splitList(r, 'References'),
          is_system_protocol: false,
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('diagnosis_treatment_protocols', records, failed);
    },
  },

  /** Configurable dropdown lists (lookup_values). */
  lookup_value: {
    entityType: 'lookup_value',
    table: 'lookup_values',
    columns: [
      { templateColumn: 'Lookup Type', required: true, description: 'List key, e.g. referral_source, cancellation_reason' },
      { templateColumn: 'Value Code', required: true, description: 'Stored code, e.g. walk_in' },
      { templateColumn: 'Value Label', required: true, description: 'Label shown in the UI, e.g. Walk In' },
      { templateColumn: 'Display Order', required: false, description: 'Sort order, lower first' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Lookup Type', 'Value Code', 'Value Label']),
    importData: async (rows, ctx) => {
      const records = rows.map((r) => ({
        clinic_id: ctx.clinicId ?? r.__clinic_id,
        lookup_type: str(r, 'Lookup Type').toLowerCase().replace(/\s+/g, '_'),
        value_code: str(r, 'Value Code').toLowerCase().replace(/\s+/g, '_'),
        value_label: str(r, 'Value Label'),
        display_order: num(r, 'Display Order') ?? 0,
        is_active: bool(r, 'Active'),
      }));
      return insertRecords('lookup_values', records);
    },
  },

  /** Appointment status flow (global master). */
  appointment_status: {
    entityType: 'appointment_status',
    table: 'appointment_statuses',
    global: true,
    columns: [
      { templateColumn: 'Status Code', required: true, description: 'Stored code, e.g. scan_done' },
      { templateColumn: 'Status Name', required: true, description: 'Label shown on the calendar' },
      { templateColumn: 'Description', required: false, description: 'When this status applies' },
      { templateColumn: 'Background Colour', required: true, description: 'CSS/HSL or hex value used as chip background' },
      { templateColumn: 'Text Colour', required: false, description: 'Chip text colour' },
      { templateColumn: 'Border Colour', required: false, description: 'Chip border colour' },
      { templateColumn: 'Display Order', required: false, description: 'Sort order, lower first' },
      { templateColumn: 'Terminal', required: false, description: 'Yes if no further transition is allowed' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Status Code', 'Status Name', 'Background Colour']),
    importData: async (rows) => {
      const records = rows.map((r) => ({
        status_code: str(r, 'Status Code').toLowerCase().replace(/\s+/g, '_'),
        status_name: str(r, 'Status Name'),
        description: orNull(str(r, 'Description')),
        color_bg: str(r, 'Background Colour'),
        color_text: orNull(str(r, 'Text Colour')),
        color_border: orNull(str(r, 'Border Colour')),
        display_order: num(r, 'Display Order') ?? 0,
        is_terminal: bool(r, 'Terminal', false),
        is_active: bool(r, 'Active'),
      }));
      return insertRecords('appointment_statuses', records);
    },
  },

  /** Reusable appointment templates (procedure + duration + room). */
  appointment_template: {
    entityType: 'appointment_template',
    table: 'appointment_templates',
    columns: [
      { templateColumn: 'Template Name', required: true, description: 'e.g. Laser follow-up 20 min' },
      { templateColumn: 'Description', required: false, description: 'What this template is for' },
      { templateColumn: 'Procedure Name', required: false, description: 'Must match a procedure name or code' },
      { templateColumn: 'Doctor Name or Email', required: false, description: 'Default provider for this template' },
      { templateColumn: 'Room or Machine', required: false, description: 'Default resource name' },
      { templateColumn: 'Branch Name', required: false, description: 'Branch scope (blank = active branch)' },
      { templateColumn: 'Duration Minutes', required: false, description: 'Default slot length (default 30)' },
      { templateColumn: 'Appointment Type', required: false, description: 'consultation / procedure / follow_up / scan' },
      { templateColumn: 'Colour', required: false, description: 'Calendar chip colour keyword' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Template Name'], (row) => {
      const mins = num(row, 'Duration Minutes');
      if (mins !== null && mins <= 0) return 'Duration Minutes must be greater than 0';
      return null;
    }),
    importData: async (rows, ctx) => {
      const [branchMap, procedureMap, doctorMap, resourceMap] = await Promise.all([
        loadBranchMap(ctx.clinicId),
        loadProcedureMap(ctx.clinicId),
        loadDoctorMap(ctx.clinicId),
        loadResourceMap(ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        const procName = str(r, 'Procedure Name');
        const docName = str(r, 'Doctor Name or Email');
        const roomName = str(r, 'Room or Machine');
        const procedureId = procName ? procedureMap.get(procName.toLowerCase()) ?? null : null;
        const doctorId = docName ? doctorMap.get(docName.toLowerCase()) ?? null : null;
        const roomId = roomName ? resourceMap.get(roomName.toLowerCase()) ?? null : null;
        if (
          unresolved ||
          (procName && !procedureId) ||
          (docName && !doctorId) ||
          (roomName && !roomId)
        ) {
          console.error('[bulk-import] appointment template: unresolved reference', str(r, 'Template Name'), procName, docName, roomName);
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          template_name: str(r, 'Template Name'),
          template_description: orNull(str(r, 'Description')),
          procedure_id: procedureId,
          default_doctor_id: doctorId,
          room_id: roomId,
          duration_minutes: num(r, 'Duration Minutes') ?? 30,
          appointment_type: (orNull(str(r, 'Appointment Type').toLowerCase().replace(/[\s-]+/g, '_')) ?? 'procedure'),
          color: orNull(str(r, 'Colour')) ?? 'blue',
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('appointment_templates', records, failed);
    },
  },

  /** Reorder rules so stock replenishes automatically. */
  auto_replenishment_rule: {
    entityType: 'auto_replenishment_rule',
    table: 'auto_replenishment_rules',
    columns: [
      { templateColumn: 'Item Name', required: true, description: 'Must match an inventory item name or code' },
      { templateColumn: 'Branch Name', required: false, description: 'Branch scope (blank = active branch)' },
      { templateColumn: 'Reorder Point', required: true, description: 'Trigger a PO when stock falls to this level' },
      { templateColumn: 'Reorder Quantity', required: true, description: 'Quantity to order when triggered' },
      { templateColumn: 'Preferred Vendor', required: false, description: 'Vendor name or code used for the PO' },
      { templateColumn: 'Safety Stock', required: false, description: 'Buffer quantity kept on hand' },
      { templateColumn: 'Maximum Stock', required: false, description: 'Upper stock ceiling' },
      { templateColumn: 'ABC Class', required: false, description: 'A / B / C classification' },
      { templateColumn: 'Enabled', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Item Name', 'Reorder Point', 'Reorder Quantity'], (row) => {
      const point = num(row, 'Reorder Point');
      const qty = num(row, 'Reorder Quantity');
      if (point === null || point < 0) return 'Reorder Point must be a number';
      if (qty === null || qty <= 0) return 'Reorder Quantity must be greater than 0';
      return null;
    }),
    importData: async (rows, ctx) => {
      const [branchMap, itemMap, vendorMap] = await Promise.all([
        loadBranchMap(ctx.clinicId),
        loadInventoryItemMap(ctx.clinicId),
        loadVendorMap(ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, ctx.branchId);
        const itemId = itemMap.get(str(r, 'Item Name').toLowerCase());
        const vendorName = str(r, 'Preferred Vendor');
        const vendorId = vendorName ? vendorMap.get(vendorName.toLowerCase()) ?? null : null;
        if (unresolved || !itemId || (vendorName && !vendorId)) {
          console.error('[bulk-import] replenishment rule: unresolved item/vendor', str(r, 'Item Name'), vendorName);
          failed += 1;
          return;
        }
        const abc = str(r, 'ABC Class').toUpperCase();
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          inventory_item_id: itemId,
          preferred_vendor_id: vendorId,
          reorder_point: num(r, 'Reorder Point') ?? 0,
          reorder_quantity: num(r, 'Reorder Quantity') ?? 0,
          safety_stock: num(r, 'Safety Stock'),
          maximum_stock: num(r, 'Maximum Stock'),
          abc_class: ['A', 'B', 'C'].includes(abc) ? abc : null,
          is_enabled: bool(r, 'Enabled'),
        });
      });
      return insertRecords('auto_replenishment_rules', records, failed);
    },
  },

  /* --------------------------------- catalogue & inventory masters */
  product_category: {
    entityType: 'product_category',
    table: 'product_categories',
    columns: [
      { templateColumn: 'Category Name', required: true, description: 'e.g. Consumables, Retail skincare' },
      { templateColumn: 'Category Code', required: false, description: 'Short code (auto-generated when blank)' },
      { templateColumn: 'Parent Category', required: false, description: 'Existing category this sits under' },
      { templateColumn: 'Description', required: false },
      { templateColumn: 'Display Order', required: false, description: 'Whole number' },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Category Name']),
    importData: async (rows, ctx) => {
      const parentMap = await loadNamedMap('product_categories', 'category_name', ctx.clinicId, true);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const parentName = str(r, 'Parent Category');
        const parentId = parentName ? parentMap.get(parentName.toLowerCase()) ?? null : null;
        if (parentName && !parentId) {
          console.error('[bulk-import] product category: unknown parent', parentName);
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          category_name: str(r, 'Category Name'),
          category_code: codeFrom(r, 'Category Code', 'Category Name'),
          parent_id: parentId,
          level: parentId ? 2 : 1,
          description: orNull(str(r, 'Description')),
          display_order: num(r, 'Display Order') ?? 0,
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('product_categories', records, failed);
    },
  },

  brand: {
    entityType: 'brand',
    table: 'brands',
    columns: [
      { templateColumn: 'Brand Name', required: true, description: 'e.g. Cetaphil' },
      { templateColumn: 'Brand Code', required: false, description: 'Short code (auto-generated when blank)' },
      { templateColumn: 'Manufacturer Name', required: false },
      { templateColumn: 'Country Of Origin', required: false },
      { templateColumn: 'Website', required: false },
      { templateColumn: 'Description', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Brand Name']),
    importData: async (rows, ctx) =>
      insertRecords(
        'brands',
        rows.map((r) => ({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          brand_name: str(r, 'Brand Name'),
          brand_code: codeFrom(r, 'Brand Code', 'Brand Name'),
          manufacturer_name: orNull(str(r, 'Manufacturer Name')),
          country_of_origin: orNull(str(r, 'Country Of Origin')),
          website: orNull(str(r, 'Website')),
          description: orNull(str(r, 'Description')),
          is_active: bool(r, 'Active'),
        }))
      ),
  },

  medicine: {
    entityType: 'medicine',
    table: 'medications',
    columns: [
      { templateColumn: 'Medicine Name', required: true, description: 'Brand name as prescribed' },
      { templateColumn: 'Generic Name', required: false, description: 'Molecule / composition' },
      { templateColumn: 'Dosage Form', required: false, description: 'Tablet, Cream, Syrup…' },
      { templateColumn: 'Default Dosage', required: false, description: 'e.g. 1 tablet' },
      { templateColumn: 'Default Frequency', required: false, description: 'e.g. Twice daily' },
      { templateColumn: 'Default Duration', required: false, description: 'e.g. 7 days' },
      { templateColumn: 'Default Timing', required: false, description: 'After food / Before food' },
      { templateColumn: 'Route', required: false, description: 'Oral, Topical…' },
      { templateColumn: 'Category', required: false },
      { templateColumn: 'Instructions', required: false },
      { templateColumn: 'MRP', required: false, description: 'Rupees' },
      { templateColumn: 'GST Percent', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Medicine Name']),
    importData: async (rows, ctx) =>
      insertRecords(
        'medications',
        rows.map((r) => ({
          ...clinicFormularyScope(ctx.clinicId ?? r.__clinic_id, ctx.branchId ?? r.__branch_id),
          name: str(r, 'Medicine Name'),
          generic_name: orNull(str(r, 'Generic Name')),
          dosage_forms: splitList(r, 'Dosage Form'),
          default_dosage: orNull(str(r, 'Default Dosage')),
          default_frequency: orNull(str(r, 'Default Frequency')),
          default_duration: orNull(str(r, 'Default Duration')),
          default_timing: orNull(str(r, 'Default Timing')),
          route: orNull(str(r, 'Route')),
          category: orNull(str(r, 'Category')),
          instructions: orNull(str(r, 'Instructions')),
          mrp: num(r, 'MRP'),
          gst_percent: num(r, 'GST Percent'),
          is_active: bool(r, 'Active'),
        }))
      ),
  },

  lab_test: {
    entityType: 'lab_test',
    table: 'lab_test_catalog',
    columns: [
      { templateColumn: 'Test Name', required: true },
      { templateColumn: 'Test Code', required: false },
      { templateColumn: 'Category', required: false },
      { templateColumn: 'Sample Type', required: false },
      { templateColumn: 'Turnaround (hours)', required: false, field: { kind: 'number' } },
      { templateColumn: 'TAT (Hours)', required: false, field: { kind: 'number' } },
      { templateColumn: 'Price', required: false },
      { templateColumn: 'Discount Type', required: false, field: { kind: 'select', options: ['none', 'percent', 'amount'] } },
      { templateColumn: 'Discount Value', required: false, field: { kind: 'number' } },
      { templateColumn: 'GST %', required: false, field: { kind: 'number' } },
      { templateColumn: 'HSN Code', required: false, field: { kind: 'text' } },
      { templateColumn: 'Description', required: false },
      { templateColumn: 'Normal Range', required: false },
    ],
    validateRow: requireFields(['Test Name']),
    importData: async (rows, ctx) => {
      if (!ctx.clinicId && rows.some(r => !r.__clinic_id)) throw new Error('Select a clinic before importing lab tests.');
      return insertRecords('lab_test_catalog', rows.map(r => ({
        clinic_id: ctx.clinicId ?? r.__clinic_id,
        branch_id: ctx.branchId ?? r.__branch_id ?? null,
        test_name: str(r, 'Test Name'),
        test_code: orNull(str(r, 'Test Code')),
        // category is NOT NULL; blank template cells must not become null.
        category: str(r, 'Category') || 'pathology',
        sample_type: orNull(str(r, 'Sample Type')),
        turnaround_hours: num(r, 'Turnaround (hours)') ?? num(r, 'TAT (Hours)'),
        price: num(r, 'Price'),
        discount_type: ['percent', 'amount'].includes(str(r, 'Discount Type').toLowerCase()) ? str(r, 'Discount Type').toLowerCase() : null,
        discount_value: num(r, 'Discount Value'),
        gst_percent: num(r, 'GST %') ?? 18,
        hsn_code: str(r, 'HSN Code') || '9993',
        description: orNull(str(r, 'Description')),
        normal_range_text: orNull(str(r, 'Normal Range')),
        is_active: true,
      })));
    },
  },

  inventory_item: {
    entityType: 'inventory',
    table: 'inventory_items',
    columns: [
      { templateColumn: 'Item Name', required: true, description: 'Product / consumable name' },
      { templateColumn: 'Item Code', required: false, description: 'SKU (auto-generated when blank)' },
      {
        templateColumn: 'Item Category',
        required: true,
        description: `Stock TYPE only - one of: ${ITEM_TYPES.join(', ')}. Catalogue names like "Skin Care" belong in Product Category.`,
      },
      {
        templateColumn: 'Product Category',
        required: false,
        description: 'Existing product category (catalogue placement, e.g. Skin Care)',
      },
      { templateColumn: 'Brand', required: false, description: 'Existing brand' },
      { templateColumn: 'Storage Location', required: false, description: 'Existing storage location' },
      { templateColumn: 'Branch Name', required: false, description: 'Blank = available at every branch' },
      { templateColumn: 'Unit Of Measure', required: false, description: 'piece, ml, box…' },
      { templateColumn: 'Pack Size', required: false },
      { templateColumn: 'MRP', required: true, description: 'Rupees' },
      { templateColumn: 'Purchase Price', required: false },
      { templateColumn: 'Selling Price', required: false },
      { templateColumn: 'HSN Code', required: false, description: 'Existing HSN / SAC code' },
      { templateColumn: 'GST Percent', required: false },
      { templateColumn: 'Minimum Stock', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Item Name', 'Item Category', 'MRP'], (row) => {
      if (num(row, 'MRP') === null) return 'MRP must be a number';
      const raw = str(row, 'Item Category');
      if (looksLikeGuideText(raw)) {
        return `Item Category still holds the template example text ("${raw}"). Pick one value: ${ITEM_TYPES.join(', ')}.`;
      }
      if (!normalizeItemType(raw)) {
        return `Item Category "${raw}" is not a stock type. Use one of ${ITEM_TYPES.join(', ')} and put catalogue names like "${raw}" in the Product Category column.`;
      }
      return null;
    }),
    importData: async (rows, ctx) => {
      const [branchMap, categoryMap, brandMap, storageMap] = await Promise.all([
        loadBranchMap(ctx.clinicId),
        loadNamedMap('product_categories', 'category_name', ctx.clinicId, true),
        loadNamedMap('brands', 'brand_name', ctx.clinicId, true),
        loadNamedMap('storage_locations', 'location_name', ctx.clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, null);
        if (unresolved) {
          console.error('[bulk-import] inventory item: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          item_name: str(r, 'Item Name'),
          item_code: codeFrom(r, 'Item Code', 'Item Name'),
          item_category: normalizeItemType(str(r, 'Item Category')) ?? 'consumable',
          // Fall back to the type column's text when it actually named a
          // catalogue category, so the link is never silently dropped.
          product_category_id:
            mapOrNull(categoryMap, str(r, 'Product Category')) ??
            mapOrNull(categoryMap, str(r, 'Item Category')),
          brand_id: mapOrNull(brandMap, str(r, 'Brand')),
          storage_location_id: mapOrNull(storageMap, str(r, 'Storage Location')),
          unit_of_measure: orNull(str(r, 'Unit Of Measure')) ?? 'piece',
          pack_size: orNull(str(r, 'Pack Size')),
          mrp: num(r, 'MRP') ?? 0,
          purchase_price: num(r, 'Purchase Price'),
          selling_price: num(r, 'Selling Price'),
          hsn_code: orNull(str(r, 'HSN Code')),
          gst_percent: num(r, 'GST Percent'),
          minimum_stock: num(r, 'Minimum Stock'),
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('inventory_items', records, failed);
    },
  },

  vendor: {
    entityType: 'vendor',
    table: 'vendors',
    columns: [
      { templateColumn: 'Vendor Name', required: true },
      { templateColumn: 'Vendor Code', required: false, description: 'Auto-generated when blank' },
      { templateColumn: 'Contact Person', required: false },
      { templateColumn: 'Phone', required: false },
      { templateColumn: 'Email', required: false },
      { templateColumn: 'Address', required: false },
      { templateColumn: 'City', required: false },
      { templateColumn: 'State', required: false },
      { templateColumn: 'Pincode', required: false },
      { templateColumn: 'GST Number', required: false },
      { templateColumn: 'Drug License Number', required: false },
      { templateColumn: 'Credit Days', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Vendor Name']),
    importData: async (rows, ctx) =>
      insertRecords(
        'vendors',
        rows.map((r) => ({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          vendor_name: str(r, 'Vendor Name'),
          vendor_code: codeFrom(r, 'Vendor Code', 'Vendor Name'),
          contact_person: orNull(str(r, 'Contact Person')),
          phone: orNull(str(r, 'Phone')),
          email: orNull(str(r, 'Email')),
          address: orNull(str(r, 'Address')),
          city: orNull(str(r, 'City')),
          state: orNull(str(r, 'State')),
          pincode: orNull(str(r, 'Pincode')),
          gst_number: orNull(str(r, 'GST Number')),
          drug_license_number: orNull(str(r, 'Drug License Number')),
          credit_days: num(r, 'Credit Days'),
          is_active: bool(r, 'Active'),
        }))
      ),
  },

  treatment_category: {
    entityType: 'treatment_category',
    table: 'treatment_categories',
    columns: [
      { templateColumn: 'Category Name', required: true, description: 'e.g. Laser, Injectables' },
      { templateColumn: 'Category Code', required: false, description: 'Auto-generated when blank' },
      { templateColumn: 'Parent Category', required: false, description: 'Existing category (creates a subcategory)' },
      { templateColumn: 'Description', required: false },
      { templateColumn: 'Base Price', required: false },
      { templateColumn: 'Duration Minutes', required: false },
      { templateColumn: 'Display Order', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Category Name']),
    importData: async (rows, ctx) => {
      const parentMap = await loadNamedMap('treatment_categories', 'category_name', ctx.clinicId, true);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const parentName = str(r, 'Parent Category');
        const parentId = parentName ? parentMap.get(parentName.toLowerCase()) ?? null : null;
        if (parentName && !parentId) {
          console.error('[bulk-import] treatment category: unknown parent', parentName);
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          category_name: str(r, 'Category Name'),
          category_code: codeFrom(r, 'Category Code', 'Category Name'),
          parent_id: parentId,
          level: parentId ? 2 : 1,
          description: orNull(str(r, 'Description')),
          base_price: num(r, 'Base Price'),
          duration_minutes: num(r, 'Duration Minutes'),
          display_order: num(r, 'Display Order') ?? 0,
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('treatment_categories', records, failed);
    },
  },

  procedure_type: {
    entityType: 'procedure_type',
    table: 'procedure_types',
    columns: [
      { templateColumn: 'Type Name', required: true, description: 'e.g. Q-switch laser, PRP' },
      { templateColumn: 'Type Code', required: false, description: 'Auto-generated when blank' },
      { templateColumn: 'Analysis Category', required: true, description: 'skin, hair, cosmetic or general' },
      { templateColumn: 'Description', required: false },
      { templateColumn: 'Display Order', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Type Name', 'Analysis Category']),
    importData: async (rows, ctx) =>
      insertRecords(
        'procedure_types',
        rows.map((r) => ({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          type_name: str(r, 'Type Name'),
          type_code: codeFrom(r, 'Type Code', 'Type Name'),
          analysis_category: str(r, 'Analysis Category').toLowerCase(),
          description: orNull(str(r, 'Description')),
          display_order: num(r, 'Display Order') ?? 0,
          is_active: bool(r, 'Active'),
        }))
      ),
  },

  procedure: {
    entityType: 'procedure',
    table: 'clinic_procedures',
    columns: [
      { templateColumn: 'Procedure Name', required: true, description: 'Name shown when booking and billing' },
      { templateColumn: 'Doctor Email', required: true, description: 'Owning doctor for this procedure' },
      { templateColumn: 'Treatment Category', required: false, description: 'Existing treatment category' },
      { templateColumn: 'Procedure Type', required: false, description: 'Existing procedure type' },
      { templateColumn: 'Procedure Category', required: true, description: 'Free text grouping, e.g. Laser' },
      { templateColumn: 'Base Price', required: false, description: 'Rupees' },
      { templateColumn: 'Duration Minutes', required: false, description: 'Default 30' },
      { templateColumn: 'Max Sessions', required: false },
      { templateColumn: 'Gap Between Sessions', required: false, description: 'Days between sessions' },
      { templateColumn: 'Requires Doctor', required: false, description: 'Yes / No (default Yes)' },
      { templateColumn: 'Description', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Procedure Name', 'Doctor Email', 'Procedure Category']),
    importData: async (rows, ctx) => {
      // clinic_procedures.doctor_id stores the doctor's auth user id
      // (doctor_profiles.user_id) — that is what the catalog/booking screens
      // filter on. Categories and types may be global (clinic_id is null).
      const [doctorMap, categoryMap, typeMap] = await Promise.all([
        loadDoctorProfileUserMap(ctx.clinicId),
        loadNamedMap('treatment_categories', 'category_name', ctx.clinicId, true),
        loadNamedMap('procedure_types', 'type_name', ctx.clinicId, true),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const doctorId = doctorMap.get(str(r, 'Doctor Email').toLowerCase());
        if (!doctorId) {
          console.error('[bulk-import] procedure: unknown doctor', str(r, 'Doctor Email'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          doctor_id: doctorId,
          procedure_name: str(r, 'Procedure Name'),
          procedure_category: str(r, 'Procedure Category'),
          treatment_category_id: mapOrNull(categoryMap, str(r, 'Treatment Category')),
          procedure_type_id: mapOrNull(typeMap, str(r, 'Procedure Type')),
          base_price: num(r, 'Base Price') ?? 0,
          duration_minutes: num(r, 'Duration Minutes') ?? 30,
          max_sessions: num(r, 'Max Sessions'),
          gap_between_sessions: num(r, 'Gap Between Sessions'),
          requires_doctor: bool(r, 'Requires Doctor'),
          procedure_description: orNull(str(r, 'Description')),
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('clinic_procedures', records, failed);
    },
  },

  procedure_service: {
    entityType: 'service',
    table: 'procedure_services',
    columns: [
      { templateColumn: 'Procedure Name', required: true, description: 'Existing procedure this service belongs to' },
      { templateColumn: 'Service Name', required: true, description: 'e.g. First consultation, Session 1' },
      { templateColumn: 'Default Price', required: false, description: 'Rupees' },
      { templateColumn: 'Duration Minutes', required: false },
      { templateColumn: 'Included In Procedure', required: false, description: 'Yes / No — included in the procedure price' },
      { templateColumn: 'Requires AI Scan', required: false, description: 'Yes / No (default No)' },
      { templateColumn: 'Display Order', required: false },
      { templateColumn: 'Description', required: false },
    ],
    validateRow: requireFields(['Procedure Name', 'Service Name']),
    importData: async (rows, ctx) => {
      const procedureMap = await loadProcedureMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const procedureId = procedureMap.get(str(r, 'Procedure Name').toLowerCase());
        if (!procedureId) {
          console.error('[bulk-import] service: unknown procedure', str(r, 'Procedure Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          procedure_id: procedureId,
          service_name: str(r, 'Service Name'),
          service_description: orNull(str(r, 'Description')),
          default_price: num(r, 'Default Price'),
          duration_minutes: num(r, 'Duration Minutes'),
          is_included: bool(r, 'Included In Procedure', false),
          requires_ai_scan: bool(r, 'Requires AI Scan', false),
          display_order: num(r, 'Display Order') ?? 0,
        });
      });
      return insertRecords('procedure_services', records, failed);
    },
  },

  service_area: {
    entityType: 'service_area',
    table: 'service_areas',
    columns: [
      { templateColumn: 'Area Name', required: true, description: 'Room or treatable area name' },
      { templateColumn: 'Area Code', required: false, description: 'Auto-generated when blank' },
      { templateColumn: 'Body Region', required: true, description: 'face, scalp, body…' },
      { templateColumn: 'Price Multiplier', required: false, description: 'e.g. 1.5' },
      { templateColumn: 'Description', required: false },
      { templateColumn: 'Display Order', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Area Name', 'Body Region']),
    importData: async (rows, ctx) =>
      insertRecords(
        'service_areas',
        rows.map((r) => ({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          area_name: str(r, 'Area Name'),
          area_code: codeFrom(r, 'Area Code', 'Area Name'),
          body_region: str(r, 'Body Region').toLowerCase(),
          price_multiplier: num(r, 'Price Multiplier') ?? 1,
          description: orNull(str(r, 'Description')),
          display_order: num(r, 'Display Order') ?? 0,
          is_active: bool(r, 'Active'),
        }))
      ),
  },

  storage_location: {
    entityType: 'storage_location',
    table: 'storage_locations',
    columns: [
      { templateColumn: 'Location Name', required: true, description: 'e.g. Main pharmacy store' },
      { templateColumn: 'Location Code', required: false, description: 'Auto-generated when blank' },
      { templateColumn: 'Branch Name', required: false, description: 'Blank = clinic-wide store' },
      { templateColumn: 'Location Type', required: false, description: 'store, fridge, cabinet…' },
      { templateColumn: 'Temperature Controlled', required: false, description: 'Yes / No (default No)' },
      { templateColumn: 'Zone', required: false },
      { templateColumn: 'Rack', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Location Name']),
    importData: async (rows, ctx) => {
      const branchMap = await loadBranchMap(ctx.clinicId);
      let failed = 0;
      const records: Record<string, any>[] = [];
      rows.forEach((r) => {
        const { branchId, unresolved } = resolveBranch(r, branchMap, null);
        if (unresolved) {
          console.error('[bulk-import] storage location: unknown branch', str(r, 'Branch Name'));
          failed += 1;
          return;
        }
        records.push({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          branch_id: branchId,
          location_name: str(r, 'Location Name'),
          location_code: codeFrom(r, 'Location Code', 'Location Name'),
          location_type: orNull(str(r, 'Location Type')) ?? 'store',
          temperature_controlled: bool(r, 'Temperature Controlled', false),
          zone: orNull(str(r, 'Zone')),
          rack: orNull(str(r, 'Rack')),
          is_active: bool(r, 'Active'),
        });
      });
      return insertRecords('storage_locations', records, failed);
    },
  },

  department: {
    entityType: 'department',
    table: 'departments',
    columns: [
      { templateColumn: 'Department Name', required: true, description: 'e.g. Dermatology, Front desk' },
      { templateColumn: 'Department Code', required: false, description: 'Auto-generated when blank' },
      { templateColumn: 'Head Of Department', required: false, description: 'Doctor or staff name' },
      { templateColumn: 'Description', required: false },
      { templateColumn: 'Display Order', required: false },
      { templateColumn: 'Active', required: false, description: 'Yes / No (default Yes)' },
    ],
    validateRow: requireFields(['Department Name']),
    importData: async (rows, ctx) =>
      insertRecords(
        'departments',
        rows.map((r) => ({
          clinic_id: ctx.clinicId ?? r.__clinic_id,
          department_name: str(r, 'Department Name'),
          department_code: codeFrom(r, 'Department Code', 'Department Name'),
          head_of_department: orNull(str(r, 'Head Of Department')),
          description: orNull(str(r, 'Description')),
          display_order: num(r, 'Display Order') ?? 0,
          is_active: bool(r, 'Active'),
        }))
      ),
  },

  /**
   * Historical clinical notes — one row per visit date, sections as columns.
   * Back-dates `visit_date` (and `created_at`) so the patient timeline shows the
   * real chronology, and flags every row as a migrated record.
   */
  patient_clinical_note: {
    entityType: 'patient_clinical_note',
    table: 'consultation_notes',
    columns: [
      { templateColumn: 'Patient Phone', required: true, description: '10-digit mobile of an already-registered patient' },
      { templateColumn: 'Visit Date', required: true, description: 'Date of that visit, DD-MM-YYYY' },
      { templateColumn: 'Doctor Email', required: true, description: 'Doctor who saw the patient (must exist in this clinic)' },
      { templateColumn: 'Chief Complaint', required: false, description: 'Why the patient came' },
      { templateColumn: 'History', required: false, description: 'History of present illness / past history' },
      { templateColumn: 'Examination Findings', required: false },
      { templateColumn: 'Diagnosis', required: false, description: 'Multiple diagnoses separated by | ' },
      { templateColumn: 'Treatment Plan', required: false },
      { templateColumn: 'Medications', required: false, description: 'Free text, e.g. Tab Levocet 5mg - 1-0-1 x 7 days | Cream Mometasone OD' },
      { templateColumn: 'Follow Up Date', required: false, description: 'DD-MM-YYYY' },
      { templateColumn: 'Follow Up Instructions', required: false },
      { templateColumn: 'Notes', required: false, description: 'Anything from the old record that does not fit above' },
    ],
    validateRow: (row, rowIndex) => {
      if (phoneKey(str(row, 'Patient Phone')).length !== 10) {
        return err(row, rowIndex, 'Patient Phone must contain a 10-digit mobile number');
      }
      const visitDate = parseImportDate(row, 'Visit Date');
      if (!visitDate) return err(row, rowIndex, 'Visit Date is required (DD-MM-YYYY)');
      if (visitDate > new Date().toISOString().slice(0, 10)) {
        return err(row, rowIndex, 'Visit Date cannot be in the future');
      }
      if (!str(row, 'Doctor Email')) return err(row, rowIndex, 'Doctor Email is required');
      const hasContent = ['Chief Complaint', 'History', 'Examination Findings', 'Diagnosis', 'Treatment Plan', 'Medications', 'Notes']
        .some((c) => str(row, c) !== '');
      if (!hasContent) return err(row, rowIndex, 'Row has no clinical content to migrate');
      return ok(row, rowIndex);
    },
    importData: async (rows, ctx) => {
      const clinicId = ctx.clinicId;
      const [patientMap, doctorMap] = await Promise.all([
        loadClinicPatientMap(clinicId),
        loadDoctorProfileUserMap(clinicId),
      ]);
      let failed = 0;
      const records: Record<string, any>[] = [];

      rows.forEach((r) => {
        const patientId = patientMap.get(phoneKey(str(r, 'Patient Phone')));
        const doctorId = doctorMap.get(str(r, 'Doctor Email').toLowerCase());
        const visitDate = parseImportDate(r, 'Visit Date');
        if (!patientId || !doctorId || !visitDate) {
          console.error('[bulk-import] clinical note: unresolved patient/doctor/date', str(r, 'Patient Phone'), str(r, 'Doctor Email'));
          failed += 1;
          return;
        }
        const meds = str(r, 'Medications');
        const plan = [str(r, 'Treatment Plan'), meds ? `Medications: ${meds}` : '', str(r, 'Notes')]
          .filter(Boolean)
          .join('\n');
        records.push({
          clinic_id: clinicId ?? r.__clinic_id,
          patient_id: patientId,
          doctor_id: doctorId,
          visit_date: visitDate,
          created_at: `${visitDate}T00:00:00Z`,
          chief_complaint: orNull(str(r, 'Chief Complaint')),
          history_of_present_illness: orNull(str(r, 'History')),
          examination_findings: orNull(str(r, 'Examination Findings')),
          diagnosis: splitList(r, 'Diagnosis'),
          treatment_plan: orNull(plan),
          follow_up_instructions: orNull(str(r, 'Follow Up Instructions')),
          follow_up_date: parseImportDate(r, 'Follow Up Date'),
          status: 'signed',
          signed_at: `${visitDate}T00:00:00Z`,
          source: 'historical_import',
        });
      });

      return insertRecords('consultation_notes', records, failed);
    },
  },
};


/* ------------------------------------------------- manual-entry field types */

/**
 * Reference columns keyed by canonical template-column name. Used only by the
 * onboarding checklist's manual-add form so a value is picked from the existing
 * master instead of typed; bulk import ignores this metadata entirely.
 */
const REFERENCE_COLUMNS: Record<string, { reference: string; blankLabel?: string }> = {
  doctoremail: { reference: 'doctor' },
  doctorname: { reference: 'doctor' },
  // Multi-word linked headers must be registered explicitly, otherwise they are
  // treated as free text and never resolve to (or from) an id.
  doctornameoremail: { reference: 'doctor', blankLabel: 'No default doctor' },
  roomormachine: { reference: 'resource', blankLabel: 'No default room' },
  branchname: { reference: 'branch', blankLabel: 'All branches' },
  branchcode: { reference: 'branch', blankLabel: 'All branches' },
  branch: { reference: 'branch', blankLabel: 'All branches' },
  defaultbranchname: { reference: 'branch', blankLabel: 'No default branch' },
  procedurename: { reference: 'procedure' },
  proceduretype: { reference: 'procedure_type' },
  treatmentcategory: { reference: 'treatment_category' },
  productcategory: { reference: 'product_category' },
  parentcategory: { reference: 'treatment_category', blankLabel: 'Top level (no parent)' },
  brand: { reference: 'brand' },
  itemname: { reference: 'inventory_item' },
  productname: { reference: 'inventory_item' },
  vendorname: { reference: 'vendor' },
  preferredvendor: { reference: 'vendor', blankLabel: 'No preferred vendor' },
  storagelocation: { reference: 'storage_location' },
  equipmentname: { reference: 'resource' },
  devicename: { reference: 'resource' },
  resourcename: { reference: 'resource' },
  appointmenttype: { reference: 'appointment_type' },
  consenttemplate: { reference: 'consent_template' },
  hsncode: { reference: 'hsn_code' },
  hsnsaccode: { reference: 'hsn_code' },
  taxname: { reference: 'tax_rate' },
  departmentname: { reference: 'department', blankLabel: 'No department' },
  department: { reference: 'department', blankLabel: 'No department' },
  areaname: { reference: 'service_area' },
  roomname: { reference: 'service_area' },
  medicinename: { reference: 'medicine' },
  genericname: { reference: 'medicine', blankLabel: 'No generic recorded' },
  icdcode: { reference: 'icd_code' },
  packagename: { reference: 'package', blankLabel: 'No package' },
};

/** Table each reference reads from — a spec never points a column at its own table. */
const REFERENCE_TABLES: Record<string, string> = {
  doctor: 'doctor_profiles',
  branch: 'clinic_branches',
  procedure: 'clinic_procedures',
  procedure_type: 'procedure_types',
  treatment_category: 'treatment_categories',
  product_category: 'product_categories',
  brand: 'brands',
  inventory_item: 'inventory_items',
  vendor: 'vendors',
  storage_location: 'storage_locations',
  service_area: 'service_areas',
  resource: 'clinic_resources',
  appointment_type: 'appointment_types',
  consent_template: 'consent_templates',
  package_consent_template: 'package_consent_templates',
  gst_rate: 'gst_rates',
  hsn_code: 'hsn_codes',
  tax_rate: 'clinic_tax_rates',
  department: 'departments',
  medicine: 'medications',
  icd_code: 'icd_codes',
  package: 'treatment_packages',
};

const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/**
 * Fixed-choice columns whose allowed values are not spelled out in the column
 * description. Everything else picks its options up from the description
 * (see `optionsFromDescription`), so a spec stays the single source of truth.
 */
const ENUM_COLUMNS: Record<string, string[]> = {
  itemcategory: [...ITEM_TYPES],
  severitylevel: ['mild', 'moderate', 'severe'],
  abcclass: ['A', 'B', 'C'],
  gender: ['Male', 'Female', 'Other'],
  unitofmeasure: [
    'piece', 'strip', 'box', 'bottle', 'tube', 'vial', 'sachet',
    'ml', 'gm', 'kg', 'litre', 'pack', 'session',
  ],
  route: [
    'Oral', 'Topical', 'Intravenous', 'Intramuscular', 'Subcutaneous',
    'Intralesional', 'Inhalation', 'Ophthalmic', 'Nasal', 'Rectal',
  ],
  dosageform: [
    'Tablet', 'Capsule', 'Syrup', 'Cream', 'Ointment', 'Gel', 'Lotion',
    'Solution', 'Injection', 'Serum', 'Shampoo', 'Soap', 'Powder',
    'Drops', 'Spray', 'Patch',
  ],
  language: [
    'English', 'Hindi', 'Marathi', 'Gujarati', 'Tamil', 'Telugu',
    'Kannada', 'Malayalam', 'Bengali', 'Punjabi', 'Odia', 'Urdu',
  ],
};

/**
 * Reads the allowed values out of a column description written as
 * `a | b | c (default a)`. Anything looser (prose, examples, pipe-separated
 * free text such as "Pipe separated, e.g. Dermatology | Trichology") is left
 * as free text so a wrong dropdown can never block a valid value.
 */
const optionsFromDescription = (description?: string): string[] | null => {
  if (!description || !description.includes('|')) return null;
  const cleaned = description.replace(/\((?:default|defaults)[^)]*\)/i, '').trim();
  const parts = cleaned.split('|').map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const valid = parts.every((p) => /^[a-z][a-z0-9_]*$/.test(p));
  return valid ? parts : null;
};

const NUMBER_HINTS = [
  'fee', 'price', 'amount', 'percent', 'quantity', 'qty', 'minutes', 'days', 'order',
  'stock', 'level', 'multiplier', 'sessions', 'count', 'capacity', 'balance', 'points',
  'limit', 'experience', 'version', 'shots',
];
const DATE_HINTS = ['date', 'expiry', 'effectivefrom', 'effectiveuntil', 'validfrom', 'validuntil', 'validtill'];
const BOOLEAN_HINTS = ['active', 'enabled', 'required', 'controlled', 'included', 'witness', 'isdefault'];

/** Infers how a template column should be rendered in the manual-add form. */
const inferField = (column: ColumnMapping, specTable: string): ColumnMapping => {
  if (column.field) return column;
  const key = canon(column.templateColumn);

  let ref = REFERENCE_COLUMNS[key];
  // A parent pointer always references the master being edited.
  if (key === 'parentcategory' && specTable === 'product_categories') {
    ref = { reference: 'product_category', blankLabel: 'Top level (no parent)' };
  }
  // Skip when the column names the record being created (e.g. "Branch Name"
  // inside the branches importer) — except a deliberate self-reference.
  const selfNaming =
    ref && REFERENCE_TABLES[ref.reference] === specTable && !key.startsWith('parent');
  if (ref && !selfNaming) {
    return {
      ...column,
      field: {
        kind: 'reference',
        reference: ref.reference,
        allowBlank: !column.required,
        blankLabel: ref.blankLabel,
      },
    };
  }
  if (key === 'weekday' || key === 'dayofweek') {
    return { ...column, field: { kind: 'select', options: WEEKDAY_NAMES } };
  }
  const fixedOptions = ENUM_COLUMNS[key] ?? optionsFromDescription(column.description);
  if (fixedOptions?.length) {
    return { ...column, field: { kind: 'select', options: fixedOptions } };
  }
  if (key.includes('time') && !key.includes('timing')) {
    return { ...column, field: { kind: 'time' } };
  }
  if (DATE_HINTS.some((h) => key.includes(h))) {
    return { ...column, field: { kind: 'date' } };
  }
  if (BOOLEAN_HINTS.some((h) => key === h || key.endsWith(h))) {
    return { ...column, field: { kind: 'boolean' } };
  }
  if (NUMBER_HINTS.some((h) => key.endsWith(h))) {
    return { ...column, field: { kind: 'number' } };
  }
  if (['description', 'notes', 'instructions', 'templatecontent', 'address'].some((h) => key.includes(h))) {
    return { ...column, field: { kind: 'textarea' } };
  }
  return { ...column, field: { kind: 'text' } };
};

// Annotate every spec once, so both existing and new importers get typed
// manual-entry fields without touching each column definition.
Object.values(MASTER_IMPORTERS).forEach((spec) => {
  spec.columns = spec.columns.map((column) => inferField(column, spec.table));
});


export type MasterImportKey = keyof typeof MASTER_IMPORTERS;

