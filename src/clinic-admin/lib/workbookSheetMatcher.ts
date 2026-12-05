/**
 * Shared helpers for importing the multi-tab "Masters Onboarding" workbook.
 *
 * The distributed workbook numbers its tabs ("30 Clinic Branches") and marks
 * mandatory headers with an asterisk ("Branch Name *"), while each master
 * importer expects the bare label ("Branches" / "Branch Name"). These helpers
 * normalise both sides so a deployment officer can upload the workbook as-is.
 */
import { SAMPLE_ROW_MARKER } from '@/components/bulk-upload';
import type { ChecklistItem } from './onboardingChecklist';

/** Lowercase, drop a leading tab number and every non-alphanumeric character. */
export const canonSheet = (s: string) =>
  String(s || '')
    .replace(/^\s*\d+[\s._-]*/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** Extra sheet-name aliases where the workbook wording differs from the checklist. */
const SHEET_ALIASES: Record<string, string[]> = {
  branches: ['clinicbranches'],
  business_hours: ['businesshours', 'branchbusinesshours'],
  holidays: ['branchholidays'],
  rooms: ['serviceareas', 'roomsserviceareas'],
  storage: ['storagelocations'],
  doctors: ['doctorprofiles', 'practitioners'],
  doctor_schedules: ['doctorschedules', 'doctorbranchschedules'],
  doctor_fees: ['doctorfees', 'doctorconsultationfees'],
  treatment_categories: ['treatmentcategories', 'categories'],
  procedure_types: ['proceduretypes'],
  procedures: ['procedures'],
  services: ['services', 'servicesconsultations'],
  product_categories: ['productcategories'],
  brands: ['brands'],
  medicines: ['medicines', 'medicinesformulary'],
  lab_tests: ['labtests', 'labtestcatalog', 'labtestcatalogue', 'laboratorytests'],
  inventory_items: ['inventoryitems', 'productsconsumables', 'products'],
  vendors: ['vendors'],
  opening_stock: ['openingstockbatches', 'openingstock'],
  product_overrides: ['branchproductprices', 'branchproductpriceoverrides'],
  branch_prices: ['branchpriceoverrides'],
  gst_rates: ['gstrates'],
  hsn_codes: ['hsnsaccodes', 'hsncodes'],
  tax_rates: ['clinictaxrates'],
  invoice_series: ['invoiceseries'],
  consents: ['consenttemplates'],
  appointment_types: ['appointmenttypes'],
  appointment_templates: ['appointmenttemplates'],
  visit_defaults: ['visitworkflows', 'visitworkflowdefaults'],
  protocols: ['treatmentprotocols'],
  historical_notes: ['historicalclinicalnotes', 'patientclinicalnote'],
  patients: ['patients', 'patient', 'patientlist', 'patientslist', 'patientrecords'],
  replenishment: ['reorderrules', 'autoreplenishmentrules'],
  cold_chain: ['coldchaindevices'],
  calibration: ['equipmentcalibration'],
  maintenance: ['equipmentmaintenance'],
  expense_categories: ['expensecategories'],
  financial_accounts: ['financialaccounts'],
  coupons: ['coupons'],
  lookups: ['lookupvalues'],
  icd_codes: ['icd10codes', 'icdcodes', 'diagnosiscodes'],
  appointment_statuses: ['appointmentstatuses', 'appointmentstatus'],
  branch_price_overrides: ['branchpriceoverrides', 'branchdoctorprices'],
};

/** True when the workbook sheet belongs to this checklist item. */
export function sheetMatchesItem(sheetName: string, item: ChecklistItem): boolean {
  const sheet = canonSheet(sheetName);
  if (!sheet) return false;
  if (sheet === canonSheet(item.label)) return true;
  if (sheet === canonSheet(item.id)) return true;
  if (item.importKey && sheet === canonSheet(item.importKey)) return true;
  if (item.table && sheet === canonSheet(item.table)) return true;
  return (SHEET_ALIASES[item.id] || []).includes(sheet);
}

/** Finds the checklist item a workbook sheet should be routed to. */
export function findItemForSheet(sheetName: string, items: ChecklistItem[]) {
  return items.find((i) => i.importKey && sheetMatchesItem(sheetName, i));
}

/** Strips the "*" required marker and trims whitespace from every header. */
export function normalizeSheetRow(row: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  Object.entries(row).forEach(([key, value]) => {
    const clean = String(key).replace(/\s*\*+\s*$/, '').trim();
    if (!clean) return;
    out[clean] = typeof value === 'string' ? value.trim() : value;
  });
  return out;
}

/** Example/instruction rows shipped inside the template must never be imported. */
export function isTemplateExampleRow(row: Record<string, any>): boolean {
  const values = Object.values(row).map((v) => String(v ?? '').trim()).filter(Boolean);
  if (!values.length) return true;
  if (values.some((v) => v === SAMPLE_ROW_MARKER)) return true;
  // Pre-filled reference rows (existing clinic data / global masters) carry a
  // "delete this row before import" note so they are never re-imported.
  if (values.some((v) => /delete this row before import/i.test(v))) return true;
  const examples = values.filter((v) => /^example\b/i.test(v)).length;
  return examples >= Math.max(1, Math.ceil(values.length / 2));
}
