import { useState } from 'react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { MedicationManagement } from '@/shared/components/clinical-masters/MedicationManagement';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { BranchSelect } from '../components/BranchSelect';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Package, AlertTriangle, Upload, Pill, Tag, FlaskConical, BookOpen, Search, Plus, Edit, Trash2 } from 'lucide-react';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { toast } from 'sonner';
import { clinicFormularyScope } from '@/lib/medicationScope';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import type { ImportFailure } from '@/lib/bulkImportResult';

type MedicineTab = 'generic' | 'brands' | 'formulary' | 'interactions';

import { MedicationDefaultsDialog } from '@/clinic-admin/components/MedicationDefaultsDialog';
import { PrescriptionDefaultsExcel } from '@/clinic-admin/components/PrescriptionDefaultsExcel';
import { SmartFillMissingButton } from '@/clinic-admin/components/masters/SmartFillMissingButton';

export default function MasterMedicines() {
  const [defaultsFor, setDefaultsFor] = useState<string | null>(null);
  const { user } = useAuth();
  const { clinic } = useClinic();
  const { selectedBranchId, branches } = useBranchFilter();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<MedicineTab>('generic');
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // --- Generic Drugs query ---
  const { data: genericDrugs = [] } = useQuery({
    queryKey: ['drug-master-all', clinic?.id],
    queryFn: async () => {
      let query = supabase
        .from('drug_master')
        .select('*')
        .eq('is_active', true)
        .order('drug_name')
        .order('id');
      if (clinic?.id) {
        query = query.or(`clinic_id.is.null,clinic_id.eq.${clinic.id}`);
      } else {
        query = query.is('clinic_id', null);
      }
      const { data, error } = await fetchAllRows(query);
      if (error) throw error;
      return data || [];
    },
  });

  // --- Drug Brands query ---
  const { data: drugBrands = [] } = useQuery({
    queryKey: ['drug-brands-all', clinic?.id],
    queryFn: async () => {
      const { data, error } = await fetchAllRows(
        supabase
          .from('drug_brands')
          .select('*, drug_master:drug_master_id(drug_name, generic_name)')
          .eq('is_active', true)
          .order('brand_name')
          .order('id')
      );
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinic?.id,
  });

  // --- Drug Interactions query ---
  const { data: interactions = [] } = useQuery({
    queryKey: ['drug-interactions-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('drug_interactions')
        .select('*, drug1:drug_master_id_1(drug_name), drug2:drug_master_id_2(drug_name)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // --- Inventory stats ---
  const { data: medicineInventory = [] } = useQuery({
    queryKey: ['medicine-inventory-stock', clinic?.id],
    queryFn: async () => {
      if (!clinic?.id) return [];
      const { data, error } = await supabase
        .from('inventory_items')
        .select('id, item_name, current_stock, minimum_stock')
        .eq('clinic_id', clinic.id)
        .eq('is_active', true)
        .eq('item_category', 'medicine');
      if (error) return [];
      return data || [];
    },
    enabled: !!clinic?.id,
  });

  const lowStockCount = medicineInventory.filter(
    (m: any) => m.current_stock !== null && m.current_stock <= (m.minimum_stock || 10)
  ).length;

  const filteredGeneric = genericDrugs.filter((d: any) =>
    !searchTerm || d.drug_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    d.generic_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredBrands = drugBrands.filter((b: any) =>
    !searchTerm || b.brand_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (b.drug_master as any)?.drug_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredInteractions = interactions.filter((i: any) =>
    !searchTerm || (i.drug1 as any)?.drug_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (i.drug2 as any)?.drug_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const { paginatedData: paginatedGeneric, currentPage: genPage, pageSize: genSize, totalItems: genTotal, setCurrentPage: setGenPage, setPageSize: setGenSize } = useTablePagination(filteredGeneric);
  const { paginatedData: paginatedBrands, currentPage: brandPage, pageSize: brandSize, totalItems: brandTotal, setCurrentPage: setBrandPage, setPageSize: setBrandSize } = useTablePagination(filteredBrands);
  const { paginatedData: paginatedInteractions, currentPage: intPage, pageSize: intSize, totalItems: intTotal, setCurrentPage: setIntPage, setPageSize: setIntSize } = useTablePagination(filteredInteractions);

  const getBulkUploadConfig = () => {
    switch (activeTab) {
      case 'generic':
        return {
          entityType: 'drug_master' as const,
          templateColumns: [
            { templateColumn: 'Drug Name', required: true, description: 'Generic drug name' },
            { templateColumn: 'Generic Name', required: false },
            { templateColumn: 'Drug Code', required: false },
            { templateColumn: 'Drug Form', required: false, description: 'tablet, syrup, capsule, injection, cream, etc.' },
            { templateColumn: 'Strength', required: false, description: 'e.g. 500mg, 10ml' },
            { templateColumn: 'Route', required: false, description: 'Oral, Topical, IV, IM, etc.' },
            { templateColumn: 'Category', required: false, description: 'e.g. Antibiotic, Analgesic' },
            { templateColumn: 'Schedule Type', required: false, description: 'e.g. H, H1, X' },
            { templateColumn: 'Composition', required: false, description: 'Active ingredients' },
            { templateColumn: 'Contraindications', required: false, description: 'Semicolon-separated' },
            { templateColumn: 'Indications', required: false, description: 'Semicolon-separated' },
            { templateColumn: 'Side Effects', required: false, description: 'Semicolon-separated' },
            { templateColumn: 'Manufacturer', required: false },
            { templateColumn: 'HSN Code', required: false },
            { templateColumn: 'Unit', required: false, description: 'e.g. strip, bottle, tube' },
            { templateColumn: 'Controlled', required: false, description: 'yes or no' },
          ] as ColumnMapping[],
          validateRow: (row: Record<string, any>, idx: number): ValidationResult => {
            if (!row['Drug Name']?.toString().trim()) return { row: idx, status: 'error' as const, message: 'Drug Name required', data: row };
            return { row: idx, status: 'valid' as const, data: row };
          },
          importData: async (rows: Record<string, any>[]) => {
            if (!clinic?.id || !user?.id) throw new Error('Select a clinic and sign in before importing.');
            let success = 0, failed = 0;
            const errors: ImportFailure[] = [];
            for (const [index, row] of rows.entries()) {
              try {
                const parseSemicolon = (val: any) => val ? String(val).split(';').map((s: string) => s.trim()).filter(Boolean) : null;
                const { error } = await supabase.from('drug_master').insert({
                  drug_name: row['Drug Name'].toString().trim(),
                  generic_name: row['Generic Name']?.toString().trim() || null,
                  drug_code: row['Drug Code']?.toString().trim() || null,
                  drug_form: row['Drug Form']?.toString().trim() || null,
                  strength: row['Strength']?.toString().trim() || null,
                  route_of_administration: row['Route']?.toString().trim() || null,
                  drug_category: row['Category']?.toString().trim() || null,
                  schedule_type: row['Schedule Type']?.toString().trim() || null,
                  composition: row['Composition']?.toString().trim() || null,
                  contraindications: parseSemicolon(row['Contraindications']),
                  indications: parseSemicolon(row['Indications']),
                  side_effects: parseSemicolon(row['Side Effects']),
                  manufacturer: row['Manufacturer']?.toString().trim() || null,
                  hsn_code: row['HSN Code']?.toString().trim() || null,
                  default_unit: row['Unit']?.toString().trim() || null,
                  is_controlled: row['Controlled']?.toString().toLowerCase() === 'yes',
                  is_active: true,
                  clinic_id: clinic.id,
                  created_by: user.id,
                } as any);
                if (error) throw error;
                success++;
              } catch (error) {
                failed++;
                errors.push({ row: Number(row.__source_row) || index + 2, message: typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : 'Could not save this medicine row' });
              }
            }
            return { success, failed, errors };
          },
        };

      case 'brands':
        return {
          entityType: 'drug_brand' as const,
          templateColumns: [
            { templateColumn: 'Brand Name', required: true },
            { templateColumn: 'Generic Drug Name', required: true, description: 'Must match existing generic drug' },
            { templateColumn: 'Manufacturer', required: false },
            { templateColumn: 'Strength', required: false },
            { templateColumn: 'Pack Size', required: false },
            { templateColumn: 'Pack Unit', required: false, description: 'e.g. strip, bottle' },
            { templateColumn: 'MRP', required: false },
          ] as ColumnMapping[],
          validateRow: (row: Record<string, any>, idx: number): ValidationResult => {
            if (!row['Brand Name']?.toString().trim()) return { row: idx, status: 'error' as const, message: 'Brand Name required', data: row };
            if (!row['Generic Drug Name']?.toString().trim()) return { row: idx, status: 'error' as const, message: 'Generic Drug Name required', data: row };
            return { row: idx, status: 'valid' as const, data: row };
          },
          importData: async (rows: Record<string, any>[]) => {
            if (!clinic?.id || !user?.id) throw new Error('Select a clinic and sign in before importing.');
            let success = 0, failed = 0;
            const errors: ImportFailure[] = [];
            // Fetch all generics for name resolution
            const { data: allGenerics, error: genericError } = await fetchAllRows(supabase.from('drug_master').select('id, drug_name, generic_name').eq('is_active', true).or(`clinic_id.is.null,clinic_id.eq.${clinic.id}`).order('id'));
            if (genericError) throw genericError;
            const genericMap = new Map<string, string>();
            (allGenerics || []).forEach((g: any) => {
              genericMap.set(g.drug_name.toLowerCase(), g.id);
              if (g.generic_name) genericMap.set(g.generic_name.toLowerCase(), g.id);
            });

            for (const [index, row] of rows.entries()) {
              try {
                const genericName = row['Generic Drug Name'].toString().trim().toLowerCase();
                const drugMasterId = genericMap.get(genericName);
                if (!drugMasterId) throw new Error(`Generic drug "${row['Generic Drug Name']}" not found. Add it under Generic Drugs first.`);

                const { error } = await supabase.from('drug_brands').insert({
                  brand_name: row['Brand Name'].toString().trim(),
                  drug_master_id: drugMasterId,
                  manufacturer: row['Manufacturer']?.toString().trim() || null,
                  strength: row['Strength']?.toString().trim() || null,
                  pack_size: row['Pack Size']?.toString().trim() || null,
                  pack_unit: row['Pack Unit']?.toString().trim() || null,
                  mrp: row['MRP'] ? parseFloat(String(row['MRP'])) : null,
                  clinic_id: clinic.id,
                  is_active: true,
                } as any);
                if (error) throw error;
                success++;
              } catch (error) {
                failed++;
                errors.push({ row: Number(row.__source_row) || index + 2, message: typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : 'Could not save this medicine row' });
              }
            }
            return { success, failed, errors };
          },
        };

      case 'formulary':
        return {
          entityType: 'medicine' as const,
          templateColumns: [
            { templateColumn: 'Medicine Name', required: true },
            { templateColumn: 'Generic Drug', required: false, description: 'Resolves to drug_master' },
            { templateColumn: 'Brand', required: false, description: 'Resolves to drug_brands' },
            { templateColumn: 'Category', required: false },
            { templateColumn: 'Default Dosage', required: false },
            { templateColumn: 'Frequency', required: false },
            { templateColumn: 'Timing', required: false },
            { templateColumn: 'Duration', required: false },
            { templateColumn: 'Shortcut Code', required: false },
            { templateColumn: 'Route', required: false },
            { templateColumn: 'Instructions', required: false },
            { templateColumn: 'MRP', required: false },
            { templateColumn: 'Selling Price', required: false },
            { templateColumn: 'Discount Type', required: false, description: 'percent or amount' },
            { templateColumn: 'Discount Value', required: false },
            { templateColumn: 'GST %', required: false },
          ] as ColumnMapping[],
          validateRow: (row: Record<string, any>, idx: number): ValidationResult => {
            if (!row['Medicine Name']?.toString().trim()) return { row: idx, status: 'error' as const, message: 'Name required', data: row };
            return { row: idx, status: 'valid' as const, data: row };
          },
          importData: async (rows: Record<string, any>[]) => {
            if (!clinic?.id || !user?.id) throw new Error('Select a clinic and sign in before importing.');
            let success = 0, failed = 0;
            const errors: ImportFailure[] = [];
            const { data: allGenerics, error: genericError } = await fetchAllRows(supabase.from('drug_master').select('id, drug_name, generic_name').eq('is_active', true).or(`clinic_id.is.null,clinic_id.eq.${clinic.id}`).order('id'));
            if (genericError) throw genericError;
            const { data: allBrands, error: brandError } = await fetchAllRows(supabase.from('drug_brands').select('id, brand_name').eq('is_active', true).or(`clinic_id.is.null,clinic_id.eq.${clinic.id}`).order('id'));
            if (brandError) throw brandError;
            if (!clinic?.id) throw new Error('Select a clinic before importing medicines.');
            const genericMap = new Map<string, string>();
            (allGenerics || []).forEach((g: any) => {
              genericMap.set(g.drug_name.toLowerCase(), g.id);
              if (g.generic_name) genericMap.set(g.generic_name.toLowerCase(), g.id);
            });
            const brandMap = new Map<string, string>();
            (allBrands || []).forEach((b: any) => brandMap.set(b.brand_name.toLowerCase(), b.id));

            for (const [index, row] of rows.entries()) {
              try {
                const dType = String(row['Discount Type'] || '').trim().toLowerCase();
                if (row['Generic Drug'] && !genericMap.has(String(row['Generic Drug']).trim().toLowerCase())) throw new Error(`Generic drug "${row['Generic Drug']}" not found. Add it under Generic Drugs first.`);
                if (row['Brand'] && !brandMap.has(String(row['Brand']).trim().toLowerCase())) throw new Error(`Brand "${row['Brand']}" not found in this clinic or the global catalog. Add it under Brands first.`);
                const { error } = await supabase.from('medications').insert({
                  name: row['Medicine Name'].toString().trim(),
                  generic_name: row['Generic Drug']?.toString().trim() || null,
                  drug_master_id: row['Generic Drug'] ? genericMap.get(row['Generic Drug'].toString().trim().toLowerCase()) || null : null,
                  drug_brand_id: row['Brand'] ? brandMap.get(row['Brand'].toString().trim().toLowerCase()) || null : null,
                  category: row['Category']?.toString().trim() || null,
                  default_dosage: row['Default Dosage']?.toString().trim() || null,
                  default_frequency: row['Frequency']?.toString().trim() || null,
                  default_timing: row['Timing']?.toString().trim() || null,
                  default_duration: row['Duration']?.toString().trim() || null,
                  shortcut_code: row['Shortcut Code']?.toString().trim().toLowerCase() || null,
                  route: row['Route']?.toString().trim() || null,
                  instructions: row['Instructions']?.toString().trim() || null,
                  mrp: row['MRP'] ? parseFloat(String(row['MRP'])) : null,
                  selling_price: row['Selling Price'] ? parseFloat(String(row['Selling Price'])) : null,
                  discount_type: dType === 'percent' || dType === 'amount' ? dType : null,
                  discount_value: row['Discount Value'] ? parseFloat(String(row['Discount Value'])) : null,
                  gst_percent: row['GST %'] ? parseFloat(String(row['GST %'])) : null,
                  ...clinicFormularyScope(clinic.id, selectedBranchId),
                  is_active: true,
                } as any);
                if (error) throw error;
                success++;
              } catch (error) {
                failed++;
                errors.push({ row: Number(row.__source_row) || index + 2, message: typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : 'Could not save this medicine row' });
              }
            }
            return { success, failed, errors };
          },
        };

      case 'interactions':
        return {
          entityType: 'drug_interaction' as const,
          templateColumns: [
            { templateColumn: 'Drug 1 Name', required: true, description: 'Must match existing generic drug' },
            { templateColumn: 'Drug 2 Name', required: true, description: 'Must match existing generic drug' },
            { templateColumn: 'Severity', required: true, description: 'mild, moderate, severe, contraindicated' },
            { templateColumn: 'Description', required: false },
            { templateColumn: 'Clinical Effect', required: false },
            { templateColumn: 'Recommendation', required: false },
          ] as ColumnMapping[],
          validateRow: (row: Record<string, any>, idx: number): ValidationResult => {
            if (!row['Drug 1 Name']?.toString().trim()) return { row: idx, status: 'error' as const, message: 'Drug 1 Name required', data: row };
            if (!row['Drug 2 Name']?.toString().trim()) return { row: idx, status: 'error' as const, message: 'Drug 2 Name required', data: row };
            if (!row['Severity']?.toString().trim()) return { row: idx, status: 'error' as const, message: 'Severity required', data: row };
            return { row: idx, status: 'valid' as const, data: row };
          },
          importData: async (rows: Record<string, any>[]) => {
            if (!clinic?.id || !user?.id) throw new Error('Select a clinic and sign in before importing.');
            let success = 0, failed = 0;
            const errors: ImportFailure[] = [];
            const { data: allGenerics, error: genericError } = await fetchAllRows(supabase.from('drug_master').select('id, drug_name, generic_name').eq('is_active', true).or(`clinic_id.is.null,clinic_id.eq.${clinic.id}`).order('id'));
            if (genericError) throw genericError;
            const genericMap = new Map<string, string>();
            (allGenerics || []).forEach((g: any) => {
              genericMap.set(g.drug_name.toLowerCase(), g.id);
              if (g.generic_name) genericMap.set(g.generic_name.toLowerCase(), g.id);
            });

            for (const [index, row] of rows.entries()) {
              try {
                const id1 = genericMap.get(row['Drug 1 Name'].toString().trim().toLowerCase());
                const id2 = genericMap.get(row['Drug 2 Name'].toString().trim().toLowerCase());
                if (!id1 || !id2) throw new Error('One or both generic drugs were not found. Add them under Generic Drugs first.');

                const { error } = await supabase.from('drug_interactions').insert({
                  drug_master_id_1: id1,
                  drug_master_id_2: id2,
                  severity: row['Severity'].toString().trim().toLowerCase(),
                  description: row['Description']?.toString().trim() || null,
                  clinical_effect: row['Clinical Effect']?.toString().trim() || null,
                  recommendation: row['Recommendation']?.toString().trim() || null,
                } as any);
                if (error) throw error;
                success++;
              } catch (error) {
                failed++;
                errors.push({ row: Number(row.__source_row) || index + 2, message: typeof error === 'object' && error !== null && 'message' in error ? String(error.message) : 'Could not save this medicine row' });
              }
            }
            return { success, failed, errors };
          },
        };
    }
  };

  const bulkConfig = getBulkUploadConfig();
  const severityColors: Record<string, string> = {
    mild: 'bg-yellow-100 text-yellow-800',
    moderate: 'bg-orange-100 text-orange-800',
    severe: 'bg-red-100 text-red-800',
    contraindicated: 'bg-red-200 text-red-900',
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Pill className="h-5 w-5" /> Medicine Masters
            </CardTitle>
            <CardDescription>Manage generic drugs, brands, clinic formulary & drug interactions</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1">
              <Package className="h-3 w-3" /> {genericDrugs.length} Generics
            </Badge>
            <Badge variant="secondary" className="gap-1">
              <Tag className="h-3 w-3" /> {drugBrands.length} Brands
            </Badge>
            {lowStockCount > 0 && (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangle className="h-3 w-3" /> {lowStockCount} low stock
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as MedicineTab); setSearchTerm(''); }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="generic" className="gap-1">
                <FlaskConical className="h-3.5 w-3.5" /> Generic Drugs
              </TabsTrigger>
              <TabsTrigger value="brands" className="gap-1">
                <Tag className="h-3.5 w-3.5" /> Brands
              </TabsTrigger>
              <TabsTrigger value="formulary" className="gap-1">
                <Pill className="h-3.5 w-3.5" /> Clinic Formulary
              </TabsTrigger>
              <TabsTrigger value="interactions" className="gap-1">
                <BookOpen className="h-3.5 w-3.5" /> Interactions
              </TabsTrigger>
            </TabsList>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8 w-[200px]"
                />
              </div>
              <Button size="sm" variant="outline" onClick={() => setShowBulkUpload(true)}>
                <Upload className="h-4 w-4 mr-1" /> Bulk Upload
              </Button>
              <SmartFillMissingButton clinicId={clinic?.id} kind="medicine" onDone={() => queryClient.invalidateQueries()} />
              <PrescriptionDefaultsExcel clinicId={clinic?.id} brands={drugBrands} generics={genericDrugs} />

            </div>
          </div>

          {/* Generic Drugs Tab */}
          <TabsContent value="generic">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Drug Name</TableHead>
                    <TableHead>Generic Name</TableHead>
                    <TableHead>Form</TableHead>
                    <TableHead>Strength</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Route</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead className="text-right">Defaults</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredGeneric.length === 0 ? (
                    <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No generic drugs found. Use Bulk Upload to add them.</TableCell></TableRow>
                  ) : paginatedGeneric.map((drug: any) => (
                    <TableRow key={drug.id}>
                      <TableCell className="font-medium">{drug.drug_name}</TableCell>
                      <TableCell>{drug.generic_name || '—'}</TableCell>
                      <TableCell><Badge variant="outline">{drug.drug_form || '—'}</Badge></TableCell>
                      <TableCell>{drug.strength || '—'}</TableCell>
                      <TableCell>{drug.drug_category || '—'}</TableCell>
                      <TableCell>{drug.route_of_administration || '—'}</TableCell>
                      <TableCell>{drug.schedule_type ? <Badge variant="secondary">{drug.schedule_type}</Badge> : '—'}</TableCell>
                      <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => setDefaultsFor(drug.drug_name)}>Set defaults</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <DataPagination currentPage={genPage} totalItems={genTotal} pageSize={genSize} onPageChange={setGenPage} onPageSizeChange={setGenSize} />
          </TabsContent>

          {/* Brands Tab */}
          <TabsContent value="brands">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Brand Name</TableHead>
                    <TableHead>Generic Drug</TableHead>
                    <TableHead>Manufacturer</TableHead>
                    <TableHead>Strength</TableHead>
                    <TableHead>Pack Size</TableHead>
                    <TableHead>MRP</TableHead>
                    <TableHead className="text-right">Defaults</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBrands.length === 0 ? (
                    <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">No brands found. Use Bulk Upload to add them.</TableCell></TableRow>
                  ) : paginatedBrands.map((brand: any) => (
                    <TableRow key={brand.id}>
                      <TableCell className="font-medium">{brand.brand_name}</TableCell>
                      <TableCell>{(brand.drug_master as any)?.drug_name || '—'}</TableCell>
                      <TableCell>{brand.manufacturer || '—'}</TableCell>
                      <TableCell>{brand.strength || '—'}</TableCell>
                      <TableCell>{brand.pack_size ? `${brand.pack_size} ${brand.pack_unit || ''}` : '—'}</TableCell>
                      <TableCell>{brand.mrp ? `₹${brand.mrp}` : '—'}</TableCell>
                      <TableCell className="text-right"><Button size="sm" variant="outline" onClick={() => setDefaultsFor(brand.brand_name)}>Set defaults</Button></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <DataPagination currentPage={brandPage} totalItems={brandTotal} pageSize={brandSize} onPageChange={setBrandPage} onPageSizeChange={setBrandSize} />
          </TabsContent>

          {/* Clinic Formulary Tab */}
          <TabsContent value="formulary">
            {user?.id && (
              <MedicationManagement
                doctorId={user.id}
                clinicId={clinic?.id}
                branchId={selectedBranchId}
              />
            )}
          </TabsContent>

          {/* Interactions Tab */}
          <TabsContent value="interactions">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Drug 1</TableHead>
                    <TableHead>Drug 2</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Clinical Effect</TableHead>
                    <TableHead>Recommendation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInteractions.length === 0 ? (
                    <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">No interactions recorded. Use Bulk Upload to add them.</TableCell></TableRow>
                  ) : paginatedInteractions.map((interaction: any) => (
                    <TableRow key={interaction.id}>
                      <TableCell className="font-medium">{(interaction.drug1 as any)?.drug_name || '—'}</TableCell>
                      <TableCell className="font-medium">{(interaction.drug2 as any)?.drug_name || '—'}</TableCell>
                      <TableCell>
                        <Badge className={severityColors[interaction.severity] || ''}>
                          {interaction.severity}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">{interaction.clinical_effect || '—'}</TableCell>
                      <TableCell className="max-w-[200px] truncate">{interaction.recommendation || '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <DataPagination currentPage={intPage} totalItems={intTotal} pageSize={intSize} onPageChange={setIntPage} onPageSizeChange={setIntSize} />
          </TabsContent>
        </Tabs>
      </CardContent>

      {clinic?.id && user?.id && bulkConfig && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType={bulkConfig.entityType}
          clinicId={clinic.id}
          branchId={selectedBranchId}
          onComplete={() => {
            queryClient.invalidateQueries({ queryKey: ['drug-master-all'] });
            queryClient.invalidateQueries({ queryKey: ['drug-brands-all'] });
            queryClient.invalidateQueries({ queryKey: ['drug-interactions-all'] });
            queryClient.invalidateQueries({ queryKey: ['medications'] });
          }}
          templateColumns={bulkConfig.templateColumns}
          validateRow={bulkConfig.validateRow}
          importData={bulkConfig.importData}
        />
      )}
      <MedicationDefaultsDialog open={!!defaultsFor} onOpenChange={(o) => !o && setDefaultsFor(null)} clinicId={clinic?.id} medicineName={defaultsFor} />
    </Card>
  );
}
