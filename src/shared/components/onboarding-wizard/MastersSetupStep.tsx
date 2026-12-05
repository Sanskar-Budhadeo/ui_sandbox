import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { 
  FileSpreadsheet, 
  Plus, 
  Beaker, 
  Pill, 
  Stethoscope, 
  ClipboardList, 
  FileText,
  ExternalLink,
  Loader2,
  AlertCircle,
  Globe,
  Shield,
  TestTube,
  Package,
  Scroll,
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload/BulkUploadDialog';
import { recordSetupFile } from './setupLog';
import { useNavigate } from 'react-router-dom';
import { GlobalMastersImportDialog } from './GlobalMastersImportDialog';
import { StandardMastersImportDialog } from '@/components/standard-masters/StandardMastersLibrary';
import { LetterheadSetupTab } from './LetterheadSetupTab';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';
import ProcedureRoleMapping from '@/clinic-admin/pages/ProcedureRoleMapping';
import { MASTER_IMPORTERS } from '@/components/bulk-upload/masterImporters';
import {
  BRANCH_TEMPLATE_COLUMN,
  resolveProcedureBranches,
  applyProcedureBranchAvailability,
  type ClinicBranchRef,
} from '@/lib/services/branchImportHelper';

interface MastersSetupStepProps {
  clinicId: string;
  /** Setup session this upload belongs to, so files/errors are archived */
  sessionId?: string | null;
  onSaved?: () => void;
}

interface MasterCounts {
  procedureTypes: number;
  globalProcedureTypes: number;
  procedures: number;
  services: number;
  medicines: number;
  consents: number;
  labs: number;
  inventory: number;
  loading: boolean;
}

type BulkUploadTarget = 
  | 'procedure_type' 
  | 'procedure' 
  | 'service' 
  | 'medicine' 
  | 'consent' 
  | 'lab' 
  | 'inventory' 
  | null;

const PROCEDURE_TYPE_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Type Name', required: true },
  { templateColumn: 'Type Code', required: true, description: 'Unique code e.g. LASER, CHEM_PEEL' },
  { templateColumn: 'Category', required: true, description: 'e.g. skin, hair, cosmetic' },
  { templateColumn: 'Description', required: false },
];

const PROCEDURE_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Procedure Name', required: true },
  { templateColumn: 'Category', required: true, description: 'Parent treatment category e.g. Laser, Chemical Peel' },
  { templateColumn: 'Subcategory', required: false, description: 'Child category e.g. Fractional CO2, Glycolic Peel' },
  { templateColumn: 'Procedure Type', required: false, description: 'Optional procedure type e.g. Facial Treatment, Hair Restoration, Skin Treatment' },
  { templateColumn: 'Allowed Roles', required: false, description: 'Roles permitted e.g. "doctor; aesthetician; nurse" (default: doctor)' },
  { templateColumn: 'Duration (mins)', required: false, description: 'e.g. 30, 60' },
  { templateColumn: 'Price', required: false, description: 'e.g. 5000' },
  { templateColumn: 'Discount Type', required: false, description: '"percentage" or "amount"' },
  { templateColumn: 'Discount Value', required: false, description: 'e.g. 10' },
  { templateColumn: 'Tax Type', required: false, description: 'e.g. GST_18, GST_12' },
  { templateColumn: 'Description', required: false },
  { templateColumn: 'Sessions Required', required: false, description: 'e.g. 1, 3, 6' },
  { templateColumn: 'Machine Used', required: false, description: 'e.g. CO2 Laser' },
  { templateColumn: 'Before/After Required', required: false, description: '"yes" or "no"' },
  { templateColumn: 'Analysis Type', required: false, description: 'skin_facial, hair, targeted_skin, body, none' },
  { templateColumn: 'Contraindications', required: false, description: 'Semicolon-separated list' },
  BRANCH_TEMPLATE_COLUMN,
];

const SERVICE_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Service Name', required: true },
  { templateColumn: 'Procedure Name', required: false, description: 'Optional procedure to link this service to' },
  { templateColumn: 'Duration (mins)', required: false, description: 'e.g. 15, 30' },
  { templateColumn: 'Price', required: false, description: 'e.g. 500' },
  { templateColumn: 'Description', required: false },
];

const MEDICINE_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Medicine Name', required: true },
  { templateColumn: 'Generic Name', required: false },
  { templateColumn: 'Category', required: false, description: 'e.g. antibiotic, steroid, antifungal' },
  { templateColumn: 'Default Dosage', required: false },
  { templateColumn: 'Instructions', required: false },
];

const CONSENT_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Template Name', required: true, description: 'e.g. General Laser Consent, Chemical Peel Agreement' },
  { templateColumn: 'Procedure Name', required: false, description: 'Optional linked procedure name' },
  { templateColumn: 'Consent Content', required: true, description: 'Full legal/clinical terms of the consent' },
  { templateColumn: 'Requires Witness', required: false, description: '"yes" or "no"' },
];

const LAB_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Test Name', required: true, description: 'e.g. Complete Blood Count (CBC), Serum Ferritin' },
  { templateColumn: 'Category', required: false, description: 'pathology, radiology, biochemistry, etc.' },
  { templateColumn: 'Sample Type', required: false, description: 'e.g. Blood, Serum, Urine' },
  { templateColumn: 'TAT (Hours)', required: false, description: 'Turnaround time in hours' },
  { templateColumn: 'Price', required: false, description: 'e.g. 500' },
  { templateColumn: 'Normal Range', required: false, description: 'Reference ranges' },
];

const INVENTORY_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Item Name', required: true, description: 'Product or consumable name' },
  { templateColumn: 'Item Code', required: false, description: 'SKU or Barcode' },
  { templateColumn: 'Item Type', required: false, description: 'consumable, medicine, cosmetic, equipment' },
  { templateColumn: 'Category', required: false, description: 'e.g. Injectables, Topicals, Peels' },
  { templateColumn: 'Cost Price', required: false, description: 'Purchase price' },
  { templateColumn: 'MRP', required: false, description: 'Retail price' },
  { templateColumn: 'Reorder Level', required: false, description: 'Minimum stock alert quantity' },
];

export function MastersSetupStep({ clinicId, sessionId = null, onSaved }: MastersSetupStepProps) {
  const navigate = useNavigate();
  const [counts, setCounts] = useState<MasterCounts>({
    procedureTypes: 0,
    globalProcedureTypes: 0,
    procedures: 0,
    services: 0,
    medicines: 0,
    consents: 0,
    labs: 0,
    inventory: 0,
    loading: true,
  });
  const [bulkUploadTarget, setBulkUploadTarget] = useState<BulkUploadTarget>(null);
  const [isGlobalMastersOpen, setIsGlobalMastersOpen] = useState(false);
  const [isStandardMastersOpen, setIsStandardMastersOpen] = useState(false);
  const [isRoleMappingOpen, setIsRoleMappingOpen] = useState(false);
  const [clinicBranches, setClinicBranches] = useState<ClinicBranchRef[]>([]);

  const fetchCounts = async () => {
    setCounts(prev => ({ ...prev, loading: true }));
    const [ptRes, ptGlobalRes, pRes, sRes, mRes, cRes, lRes, iRes, bRes] = await Promise.all([
      supabase.from('procedure_types').select('id', { count: 'exact', head: true }).eq('clinic_id', clinicId),
      supabase.from('procedure_types').select('id', { count: 'exact', head: true }).is('clinic_id', null).eq('is_active', true),
      supabase.from('clinic_procedures').select('id', { count: 'exact', head: true }).eq('clinic_id', clinicId).not('procedure_category', 'in', '("lab","pathology","radiology","imaging","laboratory","lab_test")'),
      supabase.from('procedure_services').select('id', { count: 'exact', head: true }).eq('clinic_id', clinicId),
      supabase.from('medications').select('id', { count: 'exact', head: true }).or(`clinic_id.eq.${clinicId},clinic_id.is.null`),
      supabase.from('consent_templates').select('id', { count: 'exact', head: true }).or(`clinic_id.eq.${clinicId},clinic_id.is.null`),
      supabase.from('lab_test_catalog').select('id', { count: 'exact', head: true }).eq('clinic_id', clinicId),
      supabase.from('inventory_items').select('id', { count: 'exact', head: true }).eq('clinic_id', clinicId),
      supabase.from('clinic_branches').select('id, branch_name, branch_code').eq('clinic_id', clinicId).eq('is_active', true).is('deleted_at', null),
    ]);
    setClinicBranches((bRes.data as ClinicBranchRef[]) || []);
    setCounts({
      procedureTypes: ptRes.count || 0,
      globalProcedureTypes: ptGlobalRes.count || 0,
      procedures: pRes.count || 0,
      services: sRes.count || 0,
      medicines: mRes.count || 0,
      consents: cRes.count || 0,
      labs: lRes.count || 0,
      inventory: iRes.count || 0,
      loading: false,
    });
  };

  useEffect(() => { fetchCounts(); }, [clinicId]);

  const validateProcedureType = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Type Name']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Type Name is required', data: row };
    if (!row['Type Code']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Type Code is required', data: row };
    if (!row['Category']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Category is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const validateProcedure = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Procedure Name']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Procedure Name is required', data: row };
    if (!row['Category']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Category is required', data: row };
    const branchRes = resolveProcedureBranches(row['Branches'], clinicBranches);
    if (branchRes.unknownTokens.length > 0) {
      return { row: rowIndex, status: 'error', message: `Unknown branch(es): ${branchRes.unknownTokens.join(', ')}`, data: row };
    }
    const discountType = row['Discount Type']?.toString().trim().toLowerCase();
    if (discountType && discountType !== 'percentage' && discountType !== 'amount') {
      return { row: rowIndex, status: 'warning', message: 'Discount Type should be "percentage" or "amount"', data: row };
    }
    return { row: rowIndex, status: 'valid', data: row };
  };

  const validateService = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Service Name']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Service Name is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const validateMedicine = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Medicine Name']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Medicine Name is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const validateConsent = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Template Name']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Template Name is required', data: row };
    if (!row['Consent Content']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Consent Content is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const validateLab = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Test Name']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Test Name is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const validateInventory = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    if (!row['Item Name']?.toString().trim()) return { row: rowIndex, status: 'error', message: 'Item Name is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  };

  const importProcedureTypes = async (rows: Record<string, any>[]) => {
    const insertData = rows.map(r => ({
      clinic_id: clinicId,
      type_name: r['Type Name']?.toString().trim(),
      type_code: r['Type Code']?.toString().trim().toUpperCase().replace(/\s+/g, '_'),
      analysis_category: r['Category']?.toString().trim().toLowerCase(),
      description: r['Description']?.toString().trim() || null,
    }));
    const { error } = await supabase.from('procedure_types').insert(insertData);
    if (error) throw error;
    return { success: insertData.length, failed: 0 };
  };

  const resolveCategoryId = async (
    categoryName: string,
    subcategoryName: string | null,
    existingCategories: any[],
  ): Promise<string | null> => {
    const catNameLower = categoryName.toLowerCase().trim();

    // Find or create parent category
    let parentCat = existingCategories.find(
      c => c.category_name.toLowerCase() === catNameLower && !c.parent_id
    );
    if (!parentCat) {
      const code = catNameLower.replace(/\s+/g, '_').toUpperCase().slice(0, 20);
      const { data, error } = await supabase
        .from('treatment_categories')
        .insert({ clinic_id: clinicId, category_name: categoryName.trim(), category_code: code, parent_id: null, level: 0, display_order: existingCategories.filter(c => !c.parent_id).length })
        .select()
        .single();
      if (error) return null;
      parentCat = data;
      existingCategories.push(data);
    }

    if (!subcategoryName?.trim()) return parentCat.id;

    // Find or create subcategory
    const subNameLower = subcategoryName.toLowerCase().trim();
    let subCat = existingCategories.find(
      c => c.category_name.toLowerCase() === subNameLower && c.parent_id === parentCat.id
    );
    if (!subCat) {
      const code = subNameLower.replace(/\s+/g, '_').toUpperCase().slice(0, 20);
      const { data, error } = await supabase
        .from('treatment_categories')
        .insert({ clinic_id: clinicId, category_name: subcategoryName.trim(), category_code: code, parent_id: parentCat.id, level: 1, display_order: existingCategories.filter(c => c.parent_id === parentCat.id).length })
        .select()
        .single();
      if (error) return parentCat.id;
      subCat = data;
      existingCategories.push(data);
    }
    return subCat.id;
  };

  const checkDuplicatesProcedures = async (rows: Record<string, any>[]) => {
    const { data: doctorsData } = await supabase.from('doctor_profiles').select('user_id').eq('clinic_id', clinicId);
    const doctorIds = doctorsData?.map(d => d.user_id) || [];
    if (doctorIds.length === 0) return [];
    const { data: existing } = await supabase
      .from('clinic_procedures')
      .select('id, procedure_name')
      .in('doctor_id', doctorIds)
      .eq('is_active', true);
    if (!existing || existing.length === 0) return [];

    const duplicates: import('@/components/bulk-upload/BulkUploadDialog').DuplicateMatch[] = [];
    for (const row of rows) {
      const name = row['Procedure Name']?.toString().trim().toLowerCase();
      if (!name) continue;
      const match = existing.find(e => e.procedure_name.toLowerCase() === name);
      if (match) {
        duplicates.push({
          extractedValue: row['Procedure Name']?.toString().trim(),
          matchedId: match.id,
          matchedName: match.procedure_name,
          matchScore: 100,
          matchField: 'procedure_name',
        });
      }
    }
    return duplicates;
  };

  const importProcedures = async (rows: Record<string, any>[]) => {
    const { data: doctors } = await supabase.from('doctor_profiles').select('user_id').eq('clinic_id', clinicId).limit(1);
    let doctorId = doctors?.[0]?.user_id as string | undefined;
    if (!doctorId) {
      // No doctor yet — attribute procedures to the clinic owner/admin (or the
      // person running setup) so procedures can be added before doctors.
      const { data: admins } = await supabase.from('clinic_admins').select('user_id').eq('clinic_id', clinicId).limit(1);
      doctorId = admins?.[0]?.user_id || (await supabase.auth.getUser()).data.user?.id;
    }
    if (!doctorId) throw new Error('Could not save procedures: sign in again or add a doctor first.');

    const [{ data: existingCats }, { data: existingTypes }, { data: clinicBranches }] = await Promise.all([
      supabase
        .from('treatment_categories')
        .select('*')
        .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .eq('is_active', true),
      supabase
        .from('procedure_types')
        .select('id, type_name, type_code, analysis_category')
        .or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .eq('is_active', true),
      supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .is('deleted_at', null),
    ]);
    const catCache = [...(existingCats || [])];
    const typesList = existingTypes || [];
    const activeBranches = (clinicBranches || []) as ClinicBranchRef[];

    const resolveProcedureTypeId = (explicitType?: string, analysisType?: string, catName?: string): string | null => {
      if (!typesList.length) return null;
      const clean = (val?: string) => val?.toString().trim().toLowerCase() || '';
      const exp = clean(explicitType);
      const ana = clean(analysisType);
      const cat = clean(catName);

      if (exp) {
        const found = typesList.find(t => clean(t.type_name) === exp || clean(t.type_code) === exp);
        if (found) return found.id;
      }
      if (ana) {
        const found = typesList.find(t => clean(t.analysis_category) === ana || clean(t.type_code) === ana);
        if (found) return found.id;
      }
      if (cat) {
        const found = typesList.find(t => 
          clean(t.type_name) === cat || 
          clean(t.type_code) === cat || 
          clean(t.analysis_category) === cat ||
          cat.includes(clean(t.type_name)) ||
          clean(t.type_name).includes(cat)
        );
        if (found) return found.id;
      }
      return null;
    };

    let success = 0, failed = 0;
    for (const r of rows) {
      try {
        const categoryName = r['Category']?.toString().trim();
        const subcategoryName = r['Subcategory']?.toString().trim() || null;
        const treatmentCategoryId = (r as any).__category_id
          || (r as any).__subcategory_id
          || (categoryName ? await resolveCategoryId(categoryName, subcategoryName, catCache) : null);
        const procedureTypeId = resolveProcedureTypeId(
          r['Procedure Type'],
          r['Analysis Type'],
          categoryName
        );

        // Allowed executor roles (doctor, aesthetician, nurse, therapist)
        const allowedRolesRaw = r['Allowed Roles']?.toString().trim();
        const allowedRoles = allowedRolesRaw
          ? allowedRolesRaw.split(/[;,]/).map((s: string) => s.trim().toLowerCase()).filter(Boolean)
          : ['doctor'];

        const discountType = r['Discount Type']?.toString().trim().toLowerCase() || null;
        const discountValue = parseFloat(r['Discount Value']) || 0;

        const beforeAfter = r['Before/After Required']?.toString().trim().toLowerCase();
        const contraindicationsRaw = r['Contraindications']?.toString().trim() || '';
        const contraindications = contraindicationsRaw ? contraindicationsRaw.split(';').map((s: string) => s.trim()).filter(Boolean) : [];
        const branchRes = resolveProcedureBranches(r['Branches'], activeBranches);

        const { data: proc, error } = await supabase.from('clinic_procedures').insert({
          clinic_id: clinicId,
          doctor_id: doctorId,
          procedure_name: r['Procedure Name']?.toString().trim(),
          procedure_category: categoryName || 'Other',
          procedure_type_id: procedureTypeId,
          treatment_category_id: treatmentCategoryId,
          allowed_executor_roles: allowedRoles,
          procedure_description: r['Description']?.toString().trim() || null,
          duration_minutes: parseInt(r['Duration (mins)']) || 30,
          base_price: parseFloat(r['Price']) || 0,
          discount_type: discountType && ['percentage', 'amount'].includes(discountType) ? discountType : null,
          discount_value: discountValue,
          tax_type: r['Tax Type']?.toString().trim() || null,
          sessions_required: parseInt(r['Sessions Required']) || 1,
          machine_used: r['Machine Used']?.toString().trim() || null,
          before_after_required: beforeAfter === 'yes' || beforeAfter === 'true',
          analysis_type: r['Analysis Type']?.toString().trim() || null,
          contraindications,
          branch_availability_mode: branchRes.mode,
        }).select('id').single();
        if (error) throw error;

        if (proc?.id) {
          await supabase.from('procedure_doctor_assignments').insert({
            procedure_id: proc.id,
            doctor_id: doctorId,
            is_primary: true,
          });

          await applyProcedureBranchAvailability(supabase, clinicId, proc.id, branchRes.mode, branchRes.branchIds);
        }
        success++;
      } catch {
        failed++;
      }
    }
    return { success, failed };
  };

  const importServices = async (rows: Record<string, any>[]) => {
    const { data: procedures } = await supabase
      .from('clinic_procedures')
      .select('id, procedure_name')
      .eq('clinic_id', clinicId);
    
    const procMap = new Map<string, string>();
    (procedures || []).forEach(p => {
      if (p.procedure_name) {
        procMap.set(p.procedure_name.toLowerCase().trim(), p.id);
      }
    });

    let defaultProcedureId = procedures?.[0]?.id;

    if (!defaultProcedureId) {
      const { data: doctors } = await supabase.from('doctor_profiles').select('user_id').eq('clinic_id', clinicId).limit(1);
      const doctorId = doctors?.[0]?.user_id;

      if (doctorId) {
        const { data: newProc } = await supabase.from('clinic_procedures').insert({
          clinic_id: clinicId,
          doctor_id: doctorId,
          procedure_name: 'General Services',
          procedure_category: 'Other',
          duration_minutes: 30,
          is_active: true,
        }).select('id').single();
        if (newProc?.id) {
          defaultProcedureId = newProc.id;
          procMap.set('general services', newProc.id);
        }
      }
    }

    if (!defaultProcedureId) {
      throw new Error('No procedure found. Please add a procedure or doctor first before uploading services.');
    }

    const sanitizeNum = (val: any, fallback = 0) => {
      if (typeof val === 'number') return isNaN(val) ? fallback : val;
      if (!val) return fallback;
      const cleaned = String(val).replace(/[^0-9.-]/g, '');
      const num = parseFloat(cleaned);
      return isNaN(num) ? fallback : num;
    };
    
    const insertData = rows.map(r => {
      const targetProcName = r['Procedure Name']?.toString().trim().toLowerCase();
      const linkedProcedureId = (targetProcName && procMap.get(targetProcName)) || defaultProcedureId;

      return {
        clinic_id: clinicId,
        procedure_id: linkedProcedureId,
        service_name: r['Service Name']?.toString().trim() || 'Service',
        service_description: r['Description']?.toString().trim() || null,
        duration_minutes: Math.round(sanitizeNum(r['Duration (mins)'], 15)),
        default_price: sanitizeNum(r['Price'], 0),
      };
    });

    const CHUNK_SIZE = 50;
    for (let i = 0; i < insertData.length; i += CHUNK_SIZE) {
      const chunk = insertData.slice(i, i + CHUNK_SIZE);
      const { error } = await supabase.from('procedure_services').insert(chunk);
      if (error) throw error;
    }

    return { success: insertData.length, failed: 0 };
  };

  const importMedicines = async (rows: Record<string, any>[]) => {
    const insertData = rows.map(r => ({
      clinic_id: clinicId,
      name: r['Medicine Name']?.toString().trim(),
      generic_name: r['Generic Name']?.toString().trim() || null,
      category: r['Category']?.toString().trim() || null,
      default_dosage: r['Default Dosage']?.toString().trim() || null,
      instructions: r['Instructions']?.toString().trim() || null,
    }));
    const { error } = await supabase.from('medications').insert(insertData);
    if (error) throw error;
    return { success: insertData.length, failed: 0 };
  };

  const importConsents = async (rows: Record<string, any>[]) => {
    const { data: procs } = await supabase.from('clinic_procedures').select('id, procedure_name').eq('clinic_id', clinicId);
    const procMap = new Map((procs || []).map(p => [p.procedure_name.toLowerCase().trim(), p.id]));

    const insertData = rows.map(r => {
      const procName = r['Procedure Name']?.toString().trim().toLowerCase();
      const procedureId = procName ? procMap.get(procName) : undefined;
      const witness = r['Requires Witness']?.toString().trim().toLowerCase();

      return {
        clinic_id: clinicId,
        procedure_id: procedureId || null,
        template_name: r['Template Name']?.toString().trim(),
        template_content: {
          sections: [{ title: 'Consent Terms', content: r['Consent Content']?.toString().trim() }],
        } as any,
        requires_witness: witness === 'yes' || witness === 'true',
        is_active: true,
      };
    });

    const { error } = await (supabase.from('consent_templates') as any).insert(insertData);
    if (error) throw error;
    return { success: insertData.length, failed: 0 };
  };

  const importLabs = async (rows: Record<string, any>[]) => {
    return MASTER_IMPORTERS.lab_test.importData(rows, { clinicId });
  };

  const importInventory = async (rows: Record<string, any>[]) => {
    const insertData = rows.map(r => {
      const rawType = r['Item Type']?.toString().trim().toLowerCase();
      const validTypes = ['consumable', 'medicine', 'cosmetic', 'equipment'];
      const itemCategory = validTypes.includes(rawType) ? rawType : 'consumable';
      const code = r['Item Code']?.toString().trim() || 
        r['Item Name'].toString().trim().slice(0, 4).toUpperCase() + Math.floor(Math.random() * 9000 + 1000);

      return {
        clinic_id: clinicId,
        item_name: r['Item Name']?.toString().trim(),
        item_code: code,
        item_category: itemCategory,
        mrp: parseFloat(r['MRP']) || 0,
        purchase_price: parseFloat(r['Cost Price']) || 0,
        reorder_level: parseInt(r['Reorder Level']) || 10,
        is_active: true,
      };
    });

    const { error } = await supabase.from('inventory_items').insert(insertData);
    if (error) throw error;
    return { success: insertData.length, failed: 0 };
  };

  const getUploadConfig = () => {
    switch (bulkUploadTarget) {
      case 'procedure_type':
        return { columns: PROCEDURE_TYPE_COLUMNS, validate: validateProcedureType, import: importProcedureTypes };
      case 'procedure':
        return { columns: PROCEDURE_COLUMNS, validate: validateProcedure, import: importProcedures, checkDuplicates: checkDuplicatesProcedures };
      case 'service':
        return { columns: SERVICE_COLUMNS, validate: validateService, import: importServices };
      case 'medicine':
        return { columns: MEDICINE_COLUMNS, validate: validateMedicine, import: importMedicines };
      case 'consent':
        return { columns: CONSENT_COLUMNS, validate: validateConsent, import: importConsents };
      case 'lab':
        return { columns: LAB_COLUMNS, validate: validateLab, import: importLabs };
      case 'inventory':
        return { columns: INVENTORY_COLUMNS, validate: validateInventory, import: importInventory };
      default:
        return null;
    }
  };

  const config = getUploadConfig();

  const tabs = [
    {
      value: 'procedure_types',
      label: 'Procedure Types',
      icon: Beaker,
      count: counts.procedureTypes,
      uploadTarget: 'procedure_type' as BulkUploadTarget,
      manualPath: '/clinic-admin/master/procedure-types',
      tooltip: {
        title: 'Procedure Types',
        description: 'High-level clinical domains (e.g. Facial Treatment, Hair Restoration, Skin Treatment). Procedures link to a procedure type for automated protocols and AI analysis.',
        example: 'Facial Treatment (Code: FACIAL, Category: skin_facial)',
      },
    },
    {
      value: 'procedures',
      label: 'Procedures',
      icon: Stethoscope,
      count: counts.procedures,
      uploadTarget: 'procedure' as BulkUploadTarget,
      manualPath: '/clinic-admin/master/procedures',
      tooltip: {
        title: 'Clinical Procedures',
        description: 'Specific clinical treatments offered to patients. Define duration, base pricing, tax rate, machine used, and allowed staff roles permitted to execute.',
        guidelines: [
          'Allowed Roles restrict which staff (Doctor, Aesthetician, Nurse, Therapist) can execute.',
          'Links automatically to procedure types & treatment categories.',
        ],
        example: 'Fractional CO2 Laser (Price: ₹5000, Roles: doctor; aesthetician)',
      },
    },
    {
      value: 'services',
      label: 'Services',
      icon: ClipboardList,
      count: counts.services,
      uploadTarget: 'service' as BulkUploadTarget,
      manualPath: '/clinic-admin/master/services',
      tooltip: {
        title: 'Procedure Services',
        description: 'Billable line items or sub-sessions that belong to a procedure (e.g. Session 1, Post-Op Care, Add-on Peel).',
        example: 'Hydra-Infusion Add-on (Linked Procedure: HydraFacial, Price: ₹800)',
      },
    },
    {
      value: 'medicines',
      label: 'Medicines',
      icon: Pill,
      count: counts.medicines,
      uploadTarget: 'medicine' as BulkUploadTarget,
      manualPath: '/clinic-admin/master/medicines',
      tooltip: {
        title: 'Clinic Formulary & Medicines',
        description: 'Standard drug formulary used when generating prescriptions. Pre-populates generic name, default dosage, and patient instructions.',
        example: 'Minoxidil 5% Topical (Category: Hair Growth, Dosage: 1ml twice daily)',
      },
    },
    {
      value: 'consents',
      label: 'Consent Forms',
      icon: Scroll,
      count: counts.consents,
      uploadTarget: 'consent' as BulkUploadTarget,
      manualPath: '/clinic-admin/consent-library',
      tooltip: {
        title: 'Patient Consent Forms',
        description: 'Digital and paper consent agreements required before starting treatments. Can be linked directly to specific procedures.',
        example: 'Laser Hair Removal Informed Consent (Requires Doctor Signature: Yes)',
      },
    },
    {
      value: 'labs',
      label: 'Lab Masters',
      icon: TestTube,
      count: counts.labs,
      uploadTarget: 'lab' as BulkUploadTarget,
      manualPath: '/clinic-admin/master/procedures',
      tooltip: {
        title: 'Lab Tests & Diagnostic Investigations',
        description: 'Blood, biopsy, and imaging tests that can be ordered and billed during consultations.',
        example: 'Serum Ferritin (Category: Pathology, Sample: Blood, TAT: 24h, Price: ₹600)',
      },
    },
    {
      value: 'inventory',
      label: 'Inventory',
      icon: Package,
      count: counts.inventory,
      uploadTarget: 'inventory' as BulkUploadTarget,
      manualPath: '/clinic-admin/inventory',
      tooltip: {
        title: 'Inventory, Consumables & Retail',
        description: 'Products and clinical consumables tracked in clinic stock. Automatically deducted during appointments or sold at checkout.',
        example: 'Botox 100U Vial (Type: consumable, Cost: ₹12000, MRP: ₹18000)',
      },
    },
    {
      value: 'rx_templates',
      label: 'Stationery & Rx',
      icon: FileText,
      count: null,
      uploadTarget: null,
      manualPath: '/clinic-admin/settings?tab=general',
      tooltip: {
        title: 'Letterhead & Prescription Stationery',
        description: 'Upload pre-printed stationery artwork or use AI to generate digital headers/footers with clinic logo, contact info, and print margins.',
      },
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-xl flex items-center gap-2">
                Master Data Setup
                <SectionInfoTooltip
                  title="Master Catalogs & Clinical Stationery"
                  description="Pre-populate your clinic with treatments, medicines, consent templates, lab tests, inventory stock, and branded prescription letterheads. All items can be bulk uploaded via Excel or added manually."
                />
              </CardTitle>
              <CardDescription>
                Populate your clinic's procedures, formulary, consent forms, lab investigations, inventory, and prescription formats.
              </CardDescription>
            </div>
            <Button variant="outline" onClick={() => setIsStandardMastersOpen(true)}><Globe className="h-4 w-4 mr-2" />Load standard masters</Button>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="procedure_types">
            <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1 p-1 bg-muted/70 rounded-lg">
              {tabs.map(tab => (
                <TabsTrigger key={tab.value} value={tab.value} className="text-xs py-2 px-1 gap-1">
                  <tab.icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>

            {tabs.map(tab => (
              <TabsContent key={tab.value} value={tab.value}>
                {tab.value === 'rx_templates' ? (
                  <div className="pt-2">
                    <LetterheadSetupTab clinicId={clinicId} onSaved={onSaved} />
                  </div>
                ) : (
                  <div className="border rounded-lg p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                          <tab.icon className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-medium text-base">{tab.label}</h3>
                            {tab.tooltip && (
                              <SectionInfoTooltip
                                title={tab.tooltip.title}
                                description={tab.tooltip.description}
                                guidelines={tab.tooltip.guidelines}
                                example={tab.tooltip.example}
                              />
                            )}
                          </div>
                          {counts.loading ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : tab.count !== null ? (
                            <p className="text-sm text-muted-foreground">{tab.count} items configured</p>
                          ) : (
                            <p className="text-sm text-muted-foreground">Manage via dedicated page</p>
                          )}
                        </div>
                      </div>
                      {tab.count !== null && (
                        <Badge variant={tab.count > 0 ? 'default' : (tab.value === 'procedure_types' && counts.globalProcedureTypes > 0) ? 'secondary' : 'outline'}>
                          {tab.count > 0
                            ? `${tab.count} custom added`
                            : tab.value === 'procedure_types' && counts.globalProcedureTypes > 0
                            ? `${counts.globalProcedureTypes} global ready`
                            : 'None yet'}
                        </Badge>
                      )}
                    </div>

                    {/* Services tab: warn when no procedure exists */}
                    {tab.value === 'services' && counts.procedures === 0 && (
                      <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
                        <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                        <p className="text-sm text-amber-800">
                          Services are linked to procedures. Please add at least one{' '}
                          <strong>Procedure</strong> before uploading services — otherwise the upload will fail.
                        </p>
                      </div>
                    )}

                    {/* Procedure Types tab: global masters recommendation */}
                    {tab.value === 'procedure_types' && counts.procedureTypes === 0 && (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200">
                        <div className="flex items-start gap-2.5">
                          <Globe className="h-4 w-4 text-sky-600 dark:text-sky-400 mt-0.5 shrink-0" />
                          <div className="text-xs sm:text-sm">
                            <span className="font-semibold block">{counts.globalProcedureTypes || 5} Global Procedure Types Available:</span>
                            <span>Standard clinical domains (Hair Restoration, Facial, Skin, Cosmetic &amp; Targeted treatments) are ready for procedures or can be imported and customized for this clinic.</span>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          className="shrink-0 bg-sky-600 hover:bg-sky-700 text-white gap-1.5 self-end sm:self-center"
                          onClick={() => setIsGlobalMastersOpen(true)}
                        >
                          <Globe className="h-3.5 w-3.5" />
                          Preview &amp; Import Global Masters
                        </Button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      {tab.value === 'procedure_types' && (
                        <Button
                          variant="outline"
                          className="border-primary/40 text-primary hover:bg-primary/5 hover:text-primary gap-2"
                          onClick={() => setIsGlobalMastersOpen(true)}
                        >
                          <Globe className="h-4 w-4 text-primary" />
                          Import Global Masters
                          <Badge variant="secondary" className="bg-primary/10 text-primary font-normal text-[10px] px-1.5 py-0 ml-1">
                            5 available
                          </Badge>
                        </Button>
                      )}

                      {tab.value === 'procedures' && (
                        <Button
                          variant="outline"
                          className="border-primary/40 text-primary hover:bg-primary/5 hover:text-primary gap-2"
                          onClick={() => setIsRoleMappingOpen(true)}
                        >
                          <Shield className="h-4 w-4 text-primary" />
                          Role Permissions
                        </Button>
                      )}

                      <Button
                        variant="outline"
                        onClick={() => navigate(tab.manualPath)}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Manually
                        <ExternalLink className="h-3 w-3 ml-2" />
                      </Button>

                      {tab.uploadTarget && (
                        <Button
                          variant="secondary"
                          onClick={() => setBulkUploadTarget(tab.uploadTarget)}
                        >
                          <FileSpreadsheet className="h-4 w-4 mr-2" />
                          Bulk Upload from Excel
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Global Masters Preview & Import Modal */}
      <StandardMastersImportDialog open={isStandardMastersOpen} onOpenChange={setIsStandardMastersOpen} clinicId={clinicId} onImported={() => { fetchCounts(); onSaved?.(); }} />
      <GlobalMastersImportDialog
        open={isGlobalMastersOpen}
        onOpenChange={setIsGlobalMastersOpen}
        clinicId={clinicId}
        onSuccess={() => {
          fetchCounts();
          onSaved?.();
        }}
      />

      {/* Procedure Role Mapping Modal */}
      <Dialog open={isRoleMappingOpen} onOpenChange={setIsRoleMappingOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Procedure Role Mapping
            </DialogTitle>
            <DialogDescription>
              Control which staff roles (Doctor, Aesthetician, Nurse, Therapist) are permitted to perform each clinical procedure.
            </DialogDescription>
          </DialogHeader>
          <ProcedureRoleMapping clinicId={clinicId} />
        </DialogContent>
      </Dialog>

      {bulkUploadTarget && config && (
        <BulkUploadDialog
          open={!!bulkUploadTarget}
          onClose={() => setBulkUploadTarget(null)}
          entityType={bulkUploadTarget === 'consent' ? 'consent_template' : bulkUploadTarget === 'lab' ? 'lab_test' : bulkUploadTarget}
          clinicId={clinicId}
          branchId={null}
          onComplete={fetchCounts}
          templateColumns={config.columns}
          validateRow={config.validate}
          importData={config.import}
          checkDuplicates={config.checkDuplicates}
          enableSmartCategoryMapping={bulkUploadTarget === 'procedure'}
          categoryTableName={bulkUploadTarget === 'procedure' ? 'treatment_categories' : undefined}
          categoryColumns={bulkUploadTarget === 'procedure' ? { category: 'Category', subcategory: 'Subcategory' } : undefined}
          onFileSelected={(file) => {
            void recordSetupFile({
              sessionId,
              clinicId,
              purpose: 'masters',
              file,
            });
          }}
        />
      )}
    </div>
  );
}

export default MastersSetupStep;
