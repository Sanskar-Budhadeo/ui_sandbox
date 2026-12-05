import { BulkProgressDialog } from '@/components/shared/BulkProgressDialog';
import { useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Upload, Download, FileSpreadsheet, CheckCircle2, XCircle, AlertTriangle, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { ExcelColumnMapper } from './ExcelColumnMapper';
import { SmartCategoryMappingStep, CategoryTableName, CategoryColumns } from './SmartCategoryMappingStep';
import { downloadMasterTemplate, downloadValidationErrorReport, SAMPLE_ROW_MARKER } from './templateBuilder';
import { useClinic } from '@/hooks/useClinic';
import { importOutcome, type ImportResult } from '@/lib/bulkImportResult';


export type EntityType = 'inventory' | 'vendor' | 'package' | 'service' | 'procedure_type' | 'procedure' | 'medicine' | 'lab_test' | 'brand' | 'device' | 'storage_location' | 'service_area' | 'department' | 'pricing_tier' | 'insurance_provider' | 'promo_code' | 'membership_program' | 'resource' | 'assessment_type' | 'practitioner' | 'commission_rule' | 'staff' | 'product' | 'treatment_category' | 'product_category' | 'rx_template' | 'drug_master' | 'drug_brand' | 'drug_interaction'
  // Configuration masters (bulk import expansion — Phase 1)
  | 'clinic_branch' | 'branch_business_hours' | 'branch_holiday' | 'appointment_type' | 'visit_workflow_default'
  | 'gst_rate' | 'hsn_code' | 'clinic_tax_rate' | 'invoice_series' | 'consent_template' | 'package_consent_template' | 'kiosk_device'
  | 'feedback_question' | 'expense_category' | 'financial_account' | 'coupon'
  // People, pricing matrix and stock (bulk import expansion — Phase 2)
  | 'doctor_profile' | 'doctor_branch_schedule' | 'doctor_branch_fee' | 'branch_price_override'
  | 'inventory_batch' | 'equipment_calibration' | 'equipment_maintenance' | 'cold_chain_device'
  // Patients and opening balances (bulk import expansion — Phase 3)
  | 'patient_opening_balance' | 'patient'
  // Gap fill (bulk import expansion — Phase 4)
  | 'branch_product_price_override' | 'icd_code' | 'treatment_protocol' | 'lookup_value'
  | 'appointment_status' | 'appointment_template' | 'auto_replenishment_rule'
  | 'patient_clinical_note';

/**
 * How a template column should be rendered when a single record is entered by
 * hand (onboarding checklist "Add manually"). Bulk import ignores this.
 */
export interface ColumnFieldSpec {
  kind: 'text' | 'textarea' | 'number' | 'date' | 'time' | 'boolean' | 'select' | 'reference';
  /** Fixed option list for kind === 'select'. */
  options?: string[];
  /** Master this column points at, for kind === 'reference'. */
  reference?: string;
  /** Blank is allowed even for a reference column (e.g. "all branches"). */
  allowBlank?: boolean;
  /** Label shown for the blank option of an optional reference. */
  blankLabel?: string;
}

export interface ColumnMapping {
  templateColumn: string;
  required: boolean;
  description?: string;
  field?: ColumnFieldSpec;
}


export interface ValidationResult {
  row: number;
  status: 'valid' | 'warning' | 'error';
  message?: string;
  data: Record<string, any>;
}

export interface DuplicateMatch {
  extractedValue: string;
  matchedId: string;
  matchedName: string;
  matchScore: number;
  matchField: string;
}

interface BulkUploadDialogProps {
  open: boolean;
  onClose: () => void;
  entityType: EntityType;
  clinicId?: string;
  /** Optional branch scope. Injected as __branch_id on every row when provided. */
  branchId?: string | null;
  /**
   * When true (default), the dialog asserts that `clinicId` matches the active session's clinic
   * before invoking `importData`, and refuses to import if `clinicId` is missing.
   */
  enforceTenancy?: boolean;
  onComplete: () => void;
  templateColumns: ColumnMapping[];
  validateRow: (row: Record<string, any>, rowIndex: number) => ValidationResult;
  checkDuplicates?: (rows: Record<string, any>[]) => Promise<DuplicateMatch[]>;
  importData: (validRows: Record<string, any>[]) => Promise<ImportResult>;
  /** Enable AI-powered category/subcategory mapping step between Preview and Import */
  enableSmartCategoryMapping?: boolean;
  /** Which categories table to map against (required when enableSmartCategoryMapping=true) */
  categoryTableName?: CategoryTableName;
  /** Names of the Excel columns holding category/subcategory values */
  categoryColumns?: CategoryColumns;
  /** Called with the chosen file so callers can archive it (e.g. clinic setup history) */
  onFileSelected?: (file: File) => void;
}

const ENTITY_LABELS: Record<EntityType, string> = {
  inventory: 'Inventory Items',
  vendor: 'Vendors',
  package: 'Packages',
  service: 'Services',
  procedure_type: 'Procedure Types',
  procedure: 'Procedures',
  medicine: 'Medicines',
  lab_test: 'Lab Tests',
  brand: 'Brands',
  device: 'Devices',
  storage_location: 'Storage Locations',
  service_area: 'Service Areas',
  department: 'Departments',
  pricing_tier: 'Pricing Tiers',
  insurance_provider: 'Insurance Providers',
  promo_code: 'Promo Codes',
  membership_program: 'Membership Programs',
  resource: 'Resources',
  assessment_type: 'Assessment Types',
  practitioner: 'Practitioners',
  commission_rule: 'Commission Rules',
  staff: 'Staff Members',
  product: 'Products',
  treatment_category: 'Treatment Categories',
  product_category: 'Product Categories',
  rx_template: 'Prescription Templates',
  drug_master: 'Generic Drugs',
  drug_brand: 'Drug Brands',
  drug_interaction: 'Drug Interactions',
  clinic_branch: 'Clinic Branches',
  branch_business_hours: 'Business Hours',
  branch_holiday: 'Branch Holidays',
  appointment_type: 'Appointment Types',
  visit_workflow_default: 'Visit Workflow Defaults',
  gst_rate: 'GST Rates',
  hsn_code: 'HSN / SAC Codes',
  clinic_tax_rate: 'Clinic Tax Rates',
  invoice_series: 'Invoice Number Series',
  consent_template: 'Consent Templates',
  package_consent_template: 'Package Consent Templates',
  kiosk_device: 'Kiosk Devices',
  feedback_question: 'Feedback Questions',
  expense_category: 'Expense Categories',
  financial_account: 'Financial Accounts',
  coupon: 'Coupons',
  doctor_profile: 'Doctor Profiles',
  doctor_branch_schedule: 'Doctor Schedules',
  doctor_branch_fee: 'Doctor Consultation Fees',
  branch_price_override: 'Branch Price Overrides',
  inventory_batch: 'Inventory Opening Stock',
  equipment_calibration: 'Equipment Calibration',
  equipment_maintenance: 'Equipment Maintenance',
  cold_chain_device: 'Cold Chain Devices',
  patient_opening_balance: 'Patient Opening Balances',
  branch_product_price_override: 'Branch Product Price Overrides',
  icd_code: 'ICD-10 Codes',
  treatment_protocol: 'Diagnosis Treatment Protocols',
  lookup_value: 'Lookup Values',
  appointment_status: 'Appointment Statuses',
  appointment_template: 'Appointment Templates',
  auto_replenishment_rule: 'Auto Replenishment Rules',
  patient_clinical_note: 'Historical Clinical Notes',
  patient: 'Patients',
};

/**
 * Distinctive required column headers per entity, used to detect when a user
 * uploads a spreadsheet meant for a different master. Sourced from each consumer
 * page's BULK_COLUMNS definitions. Headers are compared case- and
 * whitespace-insensitively.
 */
const ENTITY_FINGERPRINTS: Partial<Record<EntityType, string[]>> = {
  vendor: ['Vendor Name', 'Vendor Code'],
  brand: ['Brand Name', 'Brand Code'],
  device: ['Device Name', 'Device Code'],
  procedure_type: ['Type Name', 'Type Code'],
  procedure: ['Procedure Name', 'Procedure Code'],
  product: ['Product Name'],
  product_category: ['Category Name'],
  treatment_category: ['Category Name'],
  pricing_tier: ['Tier Name', 'Tier Type'],
  rx_template: ['Template Name'],
  membership_program: ['Program Name'],
  storage_location: ['Location Name'],
  service_area: ['Area Name'],
  resource: ['Resource Name'],
  staff: ['Full Name', 'Email'],
  commission_rule: ['Rule Name'],
  assessment_type: ['Assessment Name'],
  practitioner: ['Full Name'],
  promo_code: ['Code', 'Discount'],
  insurance_provider: ['Provider Name'],
  department: ['Department Name'],
  package: ['Package Name'],
  service: ['Service Name'],
  medicine: ['Medicine Name'],
  lab_test: ['Test Name'],
  drug_master: ['Generic Name'],
  drug_brand: ['Brand Name', 'Generic Name'],
  drug_interaction: ['Drug A', 'Drug B'],
  inventory: ['item_name', 'item_code'],
  clinic_branch: ['Branch Name', 'Branch Code'],
  branch_business_hours: ['Branch Name', 'Weekday'],
  branch_holiday: ['Holiday Date', 'Label'],
  appointment_type: ['Type Name', 'Type Code'],
  visit_workflow_default: ['Appointment Type', 'Steps'],
  gst_rate: ['Rate Code', 'Rate Percent'],
  hsn_code: ['HSN Code', 'Description'],
  clinic_tax_rate: ['Tax Name', 'Tax Percent'],
  invoice_series: ['Prefix'],
  consent_template: ['Template Name', 'Content'],
  package_consent_template: ['Template Name', 'Terms and Conditions'],
  kiosk_device: ['Kiosk Name', 'Kiosk Identifier'],
  feedback_question: ['Question Text', 'Question Type'],
  expense_category: ['Category Name'],
  financial_account: ['Account Name', 'Account Type'],
  coupon: ['Code', 'Discount Type'],
  doctor_profile: ['Full Name', 'Medical License Number'],
  doctor_branch_schedule: ['Doctor Email', 'Weekday'],
  doctor_branch_fee: ['Doctor Email', 'Consultation Fee'],
  branch_price_override: ['Procedure Name', 'Override Price'],
  inventory_batch: ['Item Name', 'Batch Number'],
  equipment_calibration: ['Resource Name', 'Calibration Date'],
  equipment_maintenance: ['Resource Name', 'Maintenance Type'],
  cold_chain_device: ['Device Name'],
  patient_opening_balance: ['Patient Phone', 'Outstanding Due'],
  branch_product_price_override: ['Item Name', 'Override Price'],
  icd_code: ['ICD Code', 'Description'],
  treatment_protocol: ['Protocol Name'],
  lookup_value: ['Lookup Type', 'Value Code'],
  appointment_status: ['Status Code', 'Status Name'],
  appointment_template: ['Template Name', 'Duration Minutes'],
  auto_replenishment_rule: ['Item Name', 'Reorder Point'],
  patient_clinical_note: ['Patient Phone', 'Visit Date', 'Doctor Email'],
};

const normalizeHeader = (h: string) => h.trim().toLowerCase();

interface FingerprintCheck {
  ok: boolean;
  message?: string;
  bestFit?: EntityType;
}

function checkHeaderFingerprint(
  fileHeaders: string[],
  entityType: EntityType
): FingerprintCheck {
  const normalizedFile = new Set(fileHeaders.map(normalizeHeader));
  const currentFingerprint = ENTITY_FINGERPRINTS[entityType];

  // Score helper
  const scoreFor = (fp: string[]) => {
    if (!fp.length) return 0;
    const hits = fp.filter(c => normalizedFile.has(normalizeHeader(c))).length;
    return hits / fp.length;
  };

  // Compute best-fit across all known entities
  let bestFit: EntityType | undefined;
  let bestScore = 0;
  (Object.keys(ENTITY_FINGERPRINTS) as EntityType[]).forEach(et => {
    const score = scoreFor(ENTITY_FINGERPRINTS[et]!);
    if (score > bestScore) {
      bestScore = score;
      bestFit = et;
    }
  });

  // No fingerprint registered for current entity → only enforce the floor
  // against current entity if one exists (fallback: allow).
  if (!currentFingerprint) {
    if (bestFit && bestScore >= 0.7 && bestFit !== entityType) {
      return {
        ok: false,
        bestFit,
        message: `This file looks like a ${ENTITY_LABELS[bestFit]} template, not ${ENTITY_LABELS[entityType]}. Open Bulk Upload ${ENTITY_LABELS[bestFit]} instead, or download the correct template.`,
      };
    }
    return { ok: true };
  }

  const currentScore = scoreFor(currentFingerprint);

  // Healthy match for current entity
  if (currentScore >= 0.7) return { ok: true };

  // Different known entity matches better
  if (bestFit && bestFit !== entityType && bestScore >= 0.7 && bestScore > currentScore) {
    return {
      ok: false,
      bestFit,
      message: `This file looks like a ${ENTITY_LABELS[bestFit]} template, not ${ENTITY_LABELS[entityType]}. Open Bulk Upload ${ENTITY_LABELS[bestFit]} instead, or download the correct template.`,
    };
  }

  // Below the floor and nothing else matches — unrecognized
  if (currentScore < 0.5) {
    const expected = currentFingerprint.join(', ');
    const found = fileHeaders.slice(0, 5).join(', ') || '(no headers)';
    return {
      ok: false,
      message: `Unrecognized columns. Expected for ${ENTITY_LABELS[entityType]}: ${expected}. Found: ${found}. Download the template to see the correct format.`,
    };
  }

  // Borderline (>=50% but <70%) — allow with no fingerprint error; row-level
  // validation will catch missing required fields.
  return { ok: true };
}

import { loadReferenceLists, mergeFieldIssues, validateRowFields } from './fieldValidation';

export function BulkUploadDialog({
  open,
  onClose,
  entityType,
  clinicId,
  branchId = null,
  enforceTenancy = true,
  onComplete,
  templateColumns,
  validateRow,
  checkDuplicates,
  importData,
  enableSmartCategoryMapping,
  categoryTableName,
  categoryColumns,
  onFileSelected,
}: BulkUploadDialogProps) {
  const { clinic: activeClinic } = useClinic();
  const [step, setStep] = useState<'upload' | 'column_mapping' | 'preview' | 'mapping' | 'importing' | 'complete'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<Record<string, any>[]>([]);
  const [rawUploadedData, setRawUploadedData] = useState<Record<string, any>[]>([]);
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [validationResults, setValidationResults] = useState<ValidationResult[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [importProgress, setImportProgress] = useState(0);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fingerprintError, setFingerprintError] = useState<FingerprintCheck | null>(null);
  const [missingHeaders, setMissingHeaders] = useState<string[]>([]);
  const [unknownHeaders, setUnknownHeaders] = useState<string[]>([]);

  const resetState = () => {
    setStep('upload');
    setFile(null);
    setParsedData([]);
    setRawUploadedData([]);
    setRawHeaders([]);
    setColumnMapping({});
    setValidationResults([]);
    setDuplicates([]);
    setImportProgress(0);
    setImportResult(null);
    setFingerprintError(null);
    setMissingHeaders([]);
    setUnknownHeaders([]);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const entityLabel = ENTITY_LABELS[entityType];

  const downloadTemplate = () => {
    downloadMasterTemplate(templateColumns, entityLabel);
    toast.success('Template downloaded — fill the "Data" sheet and upload it back');
  };

  const downloadErrors = () => {
    downloadValidationErrorReport(validationResults, templateColumns, entityLabel, {
      missingHeaders,
    });
    toast.success('Error report downloaded');
  };

  const applyColumnMappingAndValidate = async (
    activeMapping: Record<string, string>,
    sourceRows: Record<string, any>[] = rawUploadedData
  ) => {
    try {
      const hasCustomMapping = Object.keys(activeMapping).length > 0;
      const mapped = sourceRows.map((r) => {
        const rowObj: Record<string, any> = {};
        for (const col of templateColumns) {
          const mappedHeader = activeMapping[col.templateColumn];
          if (mappedHeader) {
            rowObj[col.templateColumn] = r[mappedHeader] ?? '';
          } else {
            rowObj[col.templateColumn] = r[col.templateColumn] ?? '';
          }
        }
        return rowObj;
      });

      setParsedData(mapped);

      // Generic column checks (required, number/date/time/select, reference
      // values that must already exist) run first so the message names the cell.
      const referenceLists = await loadReferenceLists(
        templateColumns,
        clinicId ?? activeClinic?.id ?? null
      );

      // Validate each row with the master's own rules…
      let results = mapped.map((row, index) =>
        mergeFieldIssues(
          validateRow(row as Record<string, any>, index + 1),
          validateRowFields(row as Record<string, any>, templateColumns, referenceLists)
        )
      );

      // Flag duplicate key values inside the same sheet
      const keyColumn = templateColumns.find((c) => c.required)?.templateColumn;
      if (keyColumn) {
        const seen = new Map<string, number>();
        results = results.map((result, index) => {
          const raw = String(
            (mapped[index] as Record<string, any>)[keyColumn] ??
              result.data?.[keyColumn] ??
              ''
          )
            .trim()
            .toLowerCase();
          if (!raw) return result;
          const firstRow = seen.get(raw);
          if (firstRow === undefined) {
            seen.set(raw, result.row);
            return result;
          }
          return {
            ...result,
            status: 'error' as const,
            message: `Duplicate "${keyColumn}" — same value as row ${firstRow} in this sheet.`,
          };
        });
      }

      setValidationResults(results);

      // Check for duplicates if handler provided
      if (checkDuplicates) {
        const foundDuplicates = await checkDuplicates(mapped as Record<string, any>[]);
        setDuplicates(foundDuplicates);
      }

      setStep('preview');
    } catch (error) {
      console.error('Error applying column mapping:', error);
      toast.error('Failed to validate rows with column mapping.');
    }
  };

  const parseFile = async (uploadedFile: File) => {
    try {
      setFingerprintError(null);

      const data = await uploadedFile.arrayBuffer();
      const workbook = XLSX.read(data);

      const expected = templateColumns.map((c) => normalizeHeader(c.templateColumn));
      const requiredExpected = templateColumns
        .filter((c) => c.required)
        .map((c) => normalizeHeader(c.templateColumn));

      const scoreSheet = (rows: Record<string, any>[]) => {
        if (!rows.length) return -1;
        const headers = new Set(Object.keys(rows[0]).map(normalizeHeader));
        const reqHits = requiredExpected.filter((h) => headers.has(h)).length;
        const allHits = expected.filter((h) => headers.has(h)).length;
        const reqRatio = requiredExpected.length ? reqHits / requiredExpected.length : 1;
        return reqRatio * 100 + (expected.length ? (allHits / expected.length) * 10 : 0);
      };

      let jsonData: Record<string, any>[] = [];
      let pickedSheet = '';
      let bestScore = -1;
      for (const name of workbook.SheetNames) {
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[name], { defval: '' }) as Record<string, any>[];
        const score = scoreSheet(rows);
        if (score > bestScore) {
          bestScore = score;
          jsonData = rows;
          pickedSheet = name;
        }
      }

      // Drop template helper rows
      jsonData = jsonData.filter((row) => {
        const values = Object.values(row).map((v) => String(v ?? '').trim());
        if (values.every((v) => v === '')) return false;
        if (values.some((v) => v === SAMPLE_ROW_MARKER)) return false;
        return !values.some((v) => /^example(\s|$)|delete this row/i.test(v));
      });

      if (jsonData.length === 0) {
        toast.error('No data rows found — fill the "Data" sheet of the template and upload again.');
        return;
      }

      if (workbook.SheetNames.length > 1 && pickedSheet) {
        toast.info(`Using sheet "${pickedSheet}" for ${ENTITY_LABELS[entityType]}`);
      }

      const fileHeaders = Object.keys(jsonData[0] as Record<string, any>);
      setRawUploadedData(jsonData);
      setRawHeaders(fileHeaders);

      // Check header match
      const normalizedFileHeaders = new Set(fileHeaders.map(normalizeHeader));
      const missing = templateColumns
        .filter((c) => c.required && !normalizedFileHeaders.has(normalizeHeader(c.templateColumn)))
        .map((c) => c.templateColumn);
      const known = new Set(templateColumns.map((c) => normalizeHeader(c.templateColumn)));
      const unknown = fileHeaders.filter(
        (h) => h && !known.has(normalizeHeader(h)) && normalizeHeader(h) !== 'notes'
      );
      setMissingHeaders(missing);
      setUnknownHeaders(unknown);

      // If headers don't strictly match required columns, route to interactive column mapping
      if (missing.length > 0) {
        setStep('column_mapping');
        toast.info(`Spreadsheet headers don't match the standard template. Please map columns below.`);
        return;
      }

      await applyColumnMappingAndValidate({}, jsonData);
    } catch (error) {
      console.error('Error parsing file:', error);
      toast.error('Failed to parse file. Please check the format.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      onFileSelected?.(uploadedFile);
      parseFile(uploadedFile);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && (droppedFile.name.endsWith('.xlsx') || droppedFile.name.endsWith('.csv'))) {
      setFile(droppedFile);
      onFileSelected?.(droppedFile);
      parseFile(droppedFile);
    } else {
      toast.error('Please upload an Excel (.xlsx) or CSV file');
    }
  }, [onFileSelected]);

  const runImportWithRows = async (rowsToImport: Record<string, any>[]) => {
    if (rowsToImport.length === 0) {
      toast.error('No valid rows to import');
      return;
    }

    // Tenancy guard — fail fast in the UI before hitting RLS
    if (enforceTenancy) {
      if (!clinicId) {
        toast.error('Clinic context missing — cannot import.');
        return;
      }
      if (activeClinic?.id && activeClinic.id !== clinicId) {
        console.error('Tenancy mismatch', { propClinicId: clinicId, activeClinicId: activeClinic.id });
        toast.error('Tenancy mismatch — refresh and try again.');
        return;
      }
    }

    // Inject tenancy fields into every row so importData can read from rows
    // instead of relying on component-state closures.
    const stamped = rowsToImport.map((r) => ({
      ...r,
      __source_row: validationResults.find(v => v.data === r)?.row ?? r.__source_row,
      __clinic_id: clinicId ?? r.__clinic_id ?? null,
      __branch_id: branchId ?? r.__branch_id ?? null,
    }));

    setStep('importing');
    const interval = setInterval(() => {
        setImportProgress(prev => Math.min(prev + 10, 90));
      }, 200);
    try {
      const result = await importData(stamped);

      setImportProgress(100);
      setImportResult(result);
      setStep('complete');

      if (result.success > 0) {
        toast.success(`Successfully imported ${result.success} ${ENTITY_LABELS[entityType]}`);
        onComplete();
      } else if (result.failed > 0) {
        toast.error(`Import failed: ${result.failed} row(s) could not be saved. See errors below.`);
      }
    } catch (error: any) {
      console.error('Import error:', error);
      toast.error(error?.message || 'Failed to import data');
      setStep('preview');
    } finally { clearInterval(interval); }
  };

  const handleImport = async () => {
    const validRows = validationResults
      .filter(r => r.status !== 'error')
      .map(r => r.data);

    if (validRows.length === 0) {
      toast.error('No valid rows to import');
      return;
    }

    // Route through smart category mapping when enabled
    if (
      enableSmartCategoryMapping &&
      categoryTableName &&
      categoryColumns?.category &&
      clinicId &&
      validRows.some(r => (r[categoryColumns.category!] || '').toString().trim())
    ) {
      setStep('mapping');
      return;
    }

    await runImportWithRows(validRows);
  };

  const validCount = validationResults.filter(r => r.status === 'valid').length;
  const warningCount = validationResults.filter(r => r.status === 'warning').length;
  const errorCount = validationResults.filter(r => r.status === 'error').length;

  return (
    <>
    <BulkProgressDialog open={open && step === 'importing'} title="Importing records…" progress={importProgress} />
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && step !== 'importing' && handleClose()}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5" />
            {(() => {
              const label = ENTITY_LABELS[entityType];
              switch (step) {
                case 'upload': return `Bulk Upload ${label}`;
                case 'column_mapping': return `Map Columns — ${label}`;
                case 'preview': return `Preview ${label} Import`;
                case 'mapping': return `Map Categories — ${label}`;
                case 'importing': return `Importing ${label}…`;
                case 'complete': return `${label} Import ${importResult && importOutcome(importResult) === 'failed' ? 'Failed' : importResult && importOutcome(importResult) === 'partial' ? 'Partially Complete' : 'Complete'}`;
                default: return `Bulk Upload ${label}`;
              }
            })()}
          </DialogTitle>
          <DialogDescription>
            {(() => {
              const label = ENTITY_LABELS[entityType];
              switch (step) {
                case 'upload': return `Download the template, fill in your ${label}, and re-upload to import.`;
                case 'column_mapping': return `Match your spreadsheet columns to the standard fields for ${label}.`;
                case 'preview': return `Review parsed rows and resolve any errors or duplicates before importing your ${label}.`;
                case 'mapping': return `Map spreadsheet categories to existing ${label} categories in your clinic.`;
                case 'importing': return `Saving your ${label} to the database. Please don't close this window.`;
                case 'complete': return `Your ${label} import has finished. Review the summary below.`;
                default: return `Bulk import ${label} from a spreadsheet.`;
              }
            })()}
          </DialogDescription>
        </DialogHeader>

        {step === 'upload' && (
          <div className="space-y-6 py-4">
            {fingerprintError && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="flex flex-col gap-3">
                  <span>{fingerprintError.message}</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={downloadTemplate}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Download {ENTITY_LABELS[entityType]} Template
                    </Button>
                    {rawHeaders.length > 0 && (
                      <Button
                        size="sm"
                        onClick={() => setStep('column_mapping')}
                      >
                        Map Columns Anyway
                      </Button>
                    )}
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {missingHeaders.length > 0 && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="flex flex-col gap-2">
                  <span className="font-medium">
                    This sheet is missing required column{missingHeaders.length > 1 ? 's' : ''}:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {missingHeaders.map((h) => (
                      <Badge key={h} variant="outline">
                        {h}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => setStep('column_mapping')}
                    >
                      Map Columns Manually
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      or download the template below to see the expected headers.
                    </span>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            {missingHeaders.length === 0 && unknownHeaders.length > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  Ignored unrecognised column{unknownHeaders.length > 1 ? 's' : ''}:{' '}
                  {unknownHeaders.join(', ')}
                </AlertDescription>
              </Alert>
            )}

            <div className="flex justify-end">
              <Button variant="outline" onClick={downloadTemplate}>
                <Download className="h-4 w-4 mr-2" />
                Download Template
              </Button>
            </div>

            <div
              className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                isDragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25'
              }`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg font-medium mb-2">
                Drag & drop your Excel file here
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                or click to browse
              </p>
              <Label htmlFor="file-upload" className="cursor-pointer">
                <Input
                  id="file-upload"
                  type="file"
                  accept=".xlsx,.csv"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <Button variant="secondary" asChild>
                  <span>Select File</span>
                </Button>
              </Label>
            </div>

            <div className="text-sm text-muted-foreground">
              <p className="font-medium mb-2">Required Columns:</p>
              <div className="flex flex-wrap gap-2">
                {templateColumns.filter(c => c.required).map(col => (
                  <Badge key={col.templateColumn} variant="outline">
                    {col.templateColumn}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 'column_mapping' && (
          <div className="py-2 flex-1 overflow-y-auto">
            <ExcelColumnMapper
              fields={templateColumns.map((c) => ({
                key: c.templateColumn,
                label: c.templateColumn,
                required: c.required,
                aliases: [
                  c.templateColumn.toLowerCase(),
                  c.templateColumn.toLowerCase().replace(/[\s_-]+/g, ''),
                  c.templateColumn.toLowerCase().replace(/[\s_-]+/g, ' '),
                  c.templateColumn.toLowerCase().replace(/[\s_-]+/g, '_'),
                ],
                description: c.description,
              }))}
              detectedHeaders={rawHeaders}
              rawRows={rawUploadedData}
              initialMapping={columnMapping}
              onMappingChange={setColumnMapping}
              onCancel={() => setStep('upload')}
              onProceed={(m) => applyColumnMappingAndValidate(m, rawUploadedData)}
            />
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4 flex-1 min-h-0 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex gap-4">
                <Badge variant="default" className="bg-scoring-excellent">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  {validCount} Valid
                </Badge>
                {warningCount > 0 && (
                  <Badge variant="secondary" className="bg-scoring-average text-white">
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    {warningCount} Warnings
                  </Badge>
                )}
                {errorCount > 0 && (
                  <Badge variant="destructive">
                    <XCircle className="h-3 w-3 mr-1" />
                    {errorCount} Errors
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setStep('column_mapping')}>
                  Adjust Mapping
                </Button>
                {errorCount + warningCount > 0 && (
                  <Button variant="outline" size="sm" onClick={downloadErrors}>
                    <Download className="h-4 w-4 mr-2" />
                    Error report
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={resetState}>
                  Upload Different File
                </Button>
              </div>
            </div>

            {errorCount > 0 && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  {errorCount} row{errorCount > 1 ? 's' : ''} will be skipped. Fix them in the
                  downloadable error report and re-upload, or import the {validCount} valid row
                  {validCount === 1 ? '' : 's'} now.
                </AlertDescription>
              </Alert>
            )}

            {duplicates.length > 0 && (
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  {duplicates.length} potential duplicate(s) found. Review before importing.
                </AlertDescription>
              </Alert>
            )}


            <ScrollArea className="flex-1 min-h-0 border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Row</TableHead>
                    <TableHead className="w-20">Status</TableHead>
                    <TableHead className="min-w-[220px]">Problem</TableHead>
                    {templateColumns.slice(0, 4).map(col => (
                      <TableHead key={col.templateColumn}>{col.templateColumn}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {validationResults.map((result, idx) => (
                    <TableRow key={idx} className={
                      result.status === 'error' ? 'bg-destructive/10' :
                      result.status === 'warning' ? 'bg-scoring-average/10' : ''
                    }>
                      <TableCell>{result.row}</TableCell>
                      <TableCell>
                        {result.status === 'valid' && <CheckCircle2 className="h-4 w-4 text-scoring-excellent" />}
                        {result.status === 'warning' && <AlertTriangle className="h-4 w-4 text-scoring-average" />}
                        {result.status === 'error' && <XCircle className="h-4 w-4 text-destructive" />}
                      </TableCell>
                      <TableCell
                        className={`text-xs ${
                          result.status === 'error'
                            ? 'text-destructive'
                            : result.status === 'warning'
                              ? 'text-scoring-average'
                              : 'text-muted-foreground'
                        }`}
                      >
                        {result.message || (result.status === 'valid' ? 'Ready to import' : '—')}
                      </TableCell>
                      {templateColumns.slice(0, 4).map(col => (
                        <TableCell key={col.templateColumn} className="max-w-[150px] truncate">
                          {String(result.data[col.templateColumn] || '-')}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}

                </TableBody>
              </Table>
            </ScrollArea>
          </div>
        )}

        {step === 'mapping' && clinicId && categoryTableName && categoryColumns && (
          <SmartCategoryMappingStep
            rows={validationResults.filter(r => r.status !== 'error').map(r => r.data)}
            clinicId={clinicId}
            branchId={branchId}
            tableName={categoryTableName}
            columns={categoryColumns}
            onConfirm={(enriched) => runImportWithRows(enriched)}
            onSkip={() => runImportWithRows(validationResults.filter(r => r.status !== 'error').map(r => r.data))}
            onCancel={() => setStep('preview')}
          />
        )}

        {step === 'importing' && (
          <div className="py-12 text-center">
            <Loader2 className="h-12 w-12 animate-spin mx-auto text-primary mb-4" />
            <p className="text-lg font-medium mb-4">Importing {ENTITY_LABELS[entityType]}...</p>
            <Progress value={importProgress} className="w-64 mx-auto" />
            <p className="text-sm text-muted-foreground mt-2">{importProgress}% complete</p>
          </div>
        )}

        {step === 'complete' && importResult && (
          <div className="py-12 text-center">
            {importOutcome(importResult) === 'complete' ? <CheckCircle2 className="h-16 w-16 mx-auto text-scoring-excellent mb-4" /> : <AlertTriangle className="h-16 w-16 mx-auto text-destructive mb-4" />}
            <p className="text-xl font-medium mb-2">{importOutcome(importResult) === 'failed' ? 'Import Failed' : importOutcome(importResult) === 'partial' ? 'Import Partially Complete' : 'Import Complete'}</p>
            <div className="flex justify-center gap-6 text-sm">
              <span className="text-scoring-excellent">
                ✓ {importResult.success} imported successfully
              </span>
              {importResult.failed > 0 && (
                <span className="text-destructive">
                  ✗ {importResult.failed} failed
                </span>
              )}
            </div>
            {!!importResult.errors?.length && <div className="mt-4 text-left space-y-2 max-h-48 overflow-auto" role="alert">
              {importResult.errors.map((error, index) => <p key={index} className="text-sm text-destructive">Row {error.row}: {error.message}</p>)}
            </div>}
            {!!importResult.errors?.length && <Button className="mt-4" variant="outline" onClick={() => {
              const book = XLSX.utils.book_new();
              XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(importResult.errors ?? []), 'Errors');
              XLSX.writeFile(book, `${entityType}_import_errors.xlsx`);
            }}><Download className="mr-2 h-4 w-4" />Download import error report</Button>}
            {errorCount + warningCount > 0 && (
              <div className="mt-6 space-y-2">
                <p className="text-sm text-muted-foreground">
                  {errorCount} row{errorCount === 1 ? '' : 's'} were skipped
                  {warningCount > 0 ? ` and ${warningCount} imported with warnings` : ''}.
                </p>
                <Button variant="outline" size="sm" onClick={downloadErrors}>
                  <Download className="h-4 w-4 mr-2" />
                  Download error report
                </Button>
              </div>
            )}
          </div>

        )}

        <DialogFooter>
          {step === 'upload' && (
            <Button variant="outline" onClick={handleClose}>Cancel</Button>
          )}
          {step === 'column_mapping' && (
            <Button variant="outline" onClick={() => setStep('upload')}>Back to Upload</Button>
          )}
          {step === 'preview' && (
            <>
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button 
                onClick={handleImport} 
                disabled={validCount === 0}
              >
                Import {validCount} {ENTITY_LABELS[entityType]}
              </Button>
            </>
          )}
          {step === 'complete' && (
            <Button onClick={handleClose}>Done</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
