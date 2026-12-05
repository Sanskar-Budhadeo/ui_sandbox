/**
 * Single source of truth for the dropdowns used by the onboarding checklist's
 * "Add manually" form. Each entry knows how to load the option list for a
 * clinic and which checklist item the officer must fill first when it is empty.
 */
import { supabase } from '@/integrations/supabase/client';

export interface ReferenceOption {
  /** Value written into the template column (importers resolve by name/email). */
  value: string;
  label: string;
}

export interface ReferenceSource {
  label: string;
  /** Checklist item id to open when this master has no rows yet. */
  dependsOnItemId?: string;
  load: (clinicId: string | null) => Promise<ReferenceOption[]>;
}

/**
 * Global and clinic masters overlap by design, so the same name can arrive
 * twice. One value wins — the first one seen, compared case- and
 * whitespace-insensitively — so dropdowns and import lookups stay unique.
 */
export const dedupeOptions = (options: ReferenceOption[]): ReferenceOption[] => {
  const seen = new Set<string>();
  const out: ReferenceOption[] = [];
  for (const option of options) {
    const value = String(option.value ?? '').replace(/\s+/g, ' ').trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ value, label: String(option.label ?? value).replace(/\s+/g, ' ').trim() || value });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
};

const clinicScoped = (
  table: string,
  valueColumn: string,
  extraColumns: string[] = [],
  labelOf?: (row: any) => string,
  includeGlobal = false
) => async (clinicId: string | null): Promise<ReferenceOption[]> => {
  let query = (supabase.from(table as any) as any).select(
    [valueColumn, ...extraColumns].join(', ')
  );
  if (clinicId) {
    query = includeGlobal
      ? query.or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
      : query.eq('clinic_id', clinicId);
  }
  const { data, error } = await query.limit(500);
  if (error) {
    console.error(`[master-reference] ${table} failed`, error.message);
    return [];
  }
  return dedupeOptions(
    (data || []).map((row: any) => ({
      value: String(row[valueColumn] ?? '').trim(),
      label: labelOf ? labelOf(row) : String(row[valueColumn] ?? '').trim(),
    }))
  );
};

export const MASTER_REFERENCE_SOURCES: Record<string, ReferenceSource> = {
  doctor: {
    label: 'Doctors',
    dependsOnItemId: 'doctors',
    load: async (clinicId) => {
      if (!clinicId) return [];
      const { data: docs } = await supabase
        .from('doctor_profiles')
        .select('id, user_id')
        .eq('clinic_id', clinicId);
      const userIds = (docs || []).map((d: any) => d.user_id).filter(Boolean);
      if (!userIds.length) return [];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', userIds);
      return dedupeOptions(
        (profiles || [])
          .filter((p: any) => p.email)
          .map((p: any) => ({
            value: String(p.email).trim(),
            label: p.full_name ? `${p.full_name} — ${p.email}` : String(p.email),
          }))
      );
    },
  },
  branch: {
    label: 'Branches',
    dependsOnItemId: 'branches',
    load: clinicScoped('clinic_branches', 'branch_name', ['branch_code'], (r) =>
      r.branch_code ? `${r.branch_name} (${r.branch_code})` : r.branch_name
    ),
  },
  procedure: {
    label: 'Procedures',
    dependsOnItemId: 'procedures',
    load: clinicScoped('clinic_procedures', 'procedure_name', ['procedure_category'], (r) =>
      r.procedure_category ? `${r.procedure_name} — ${r.procedure_category}` : r.procedure_name
    ),
  },
  procedure_type: {
    label: 'Procedure types',
    dependsOnItemId: 'procedure_types',
    load: clinicScoped('procedure_types', 'type_name', [], undefined, true),
  },
  treatment_category: {
    label: 'Treatment categories',
    dependsOnItemId: 'treatment_categories',
    load: clinicScoped('treatment_categories', 'category_name', [], undefined, true),
  },
  product_category: {
    label: 'Product categories',
    dependsOnItemId: 'product_categories',
    load: clinicScoped('product_categories', 'category_name', [], undefined, true),
  },
  brand: {
    label: 'Brands',
    dependsOnItemId: 'brands',
    load: clinicScoped('brands', 'brand_name', [], undefined, true),
  },
  inventory_item: {
    label: 'Products & consumables',
    dependsOnItemId: 'inventory_items',
    load: clinicScoped('inventory_items', 'item_name', ['item_code'], (r) =>
      r.item_code ? `${r.item_name} (${r.item_code})` : r.item_name
    ),
  },
  vendor: {
    label: 'Vendors',
    dependsOnItemId: 'vendors',
    load: clinicScoped('vendors', 'vendor_name', [], undefined, true),
  },
  storage_location: {
    label: 'Storage locations',
    dependsOnItemId: 'storage',
    load: clinicScoped('storage_locations', 'location_name', [], undefined, true),
  },
  service_area: {
    label: 'Rooms & service areas',
    dependsOnItemId: 'rooms',
    load: clinicScoped('service_areas', 'area_name', [], undefined, true),
  },
  resource: {
    label: 'Equipment & devices',
    dependsOnItemId: 'equipment',
    load: clinicScoped('clinic_resources', 'resource_name', [], undefined, true),
  },
  department: {
    label: 'Departments',
    dependsOnItemId: 'departments',
    load: clinicScoped('departments', 'department_name', [], undefined, true),
  },
  medicine: {
    label: 'Medicines',
    dependsOnItemId: 'medications',
    load: clinicScoped('medications', 'name', ['generic_name'], (r) =>
      r.generic_name ? `${r.name} — ${r.generic_name}` : r.name
    , true),
  },
  icd_code: {
    label: 'ICD-10 codes',
    dependsOnItemId: 'icd_codes',
    load: async () => {
      const { data } = await supabase
        .from('icd_codes')
        .select('icd_code, description')
        .limit(500);
      return dedupeOptions(
        (data || []).map((r: any) => ({
          value: String(r.icd_code ?? '').trim(),
          label: r.description ? `${r.icd_code} — ${r.description}` : String(r.icd_code),
        }))
      );
    },
  },
  package: {
    label: 'Treatment packages',
    dependsOnItemId: 'packages',
    load: clinicScoped('treatment_packages', 'package_name', [], undefined, true),
  },
  appointment_type: {
    label: 'Appointment types',
    dependsOnItemId: 'appointment_types',
    load: clinicScoped('appointment_types', 'type_name', [], undefined, true),
  },
  consent_template: {
    label: 'Consent templates',
    dependsOnItemId: 'consents',
    load: clinicScoped('consent_templates', 'template_name'),
  },
  gst_rate: {
    label: 'GST rates',
    dependsOnItemId: 'gst_rates',
    load: async () => {
      const { data } = await supabase
        .from('gst_rates')
        .select('rate_code, rate_percent')
        .order('rate_percent');
      return (data || []).map((r: any) => ({
        value: String(r.rate_code),
        label: `${r.rate_code} — ${r.rate_percent}%`,
      }));
    },
  },
  hsn_code: {
    label: 'HSN / SAC codes',
    dependsOnItemId: 'hsn_codes',
    load: async () => {
      const { data } = await supabase
        .from('hsn_codes')
        .select('hsn_code, description')
        .limit(500);
      return (data || []).map((r: any) => ({
        value: String(r.hsn_code),
        label: r.description ? `${r.hsn_code} — ${r.description}` : String(r.hsn_code),
      }));
    },
  },
  tax_rate: {
    label: 'Clinic tax rates',
    dependsOnItemId: 'tax_rates',
    load: clinicScoped('clinic_tax_rates', 'tax_name', ['tax_percent'], (r) =>
      `${r.tax_name} — ${r.tax_percent}%`
    ),
  },
};

export const WEEKDAY_OPTIONS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];
