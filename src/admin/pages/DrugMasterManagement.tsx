import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { DataPagination } from '@/components/ui/data-pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Pencil, Trash2, Pill, Search, AlertTriangle, Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { useDebouncedSearch } from '@/hooks/useDebouncedSearch';
import { useDrugLookups } from '@/hooks/useDrugLookups';
import { ExportDataButton } from '../components/ExportDataButton';
import { AdminBulkUploadDialog, ColumnMapping, ValidationResult } from '../components/AdminBulkUploadDialog';
import { importRowsIndividually, type ImportResult } from '@/lib/bulkImportResult';

interface Drug {
  id: string;
  drug_code: string | null;
  drug_name: string;
  generic_name: string | null;
  manufacturer: string | null;
  drug_category: string | null;
  drug_form: string | null;
  strength: string | null;
  schedule_type: string | null;
  hsn_code: string | null;
  default_unit: string | null;
  is_controlled: boolean;
  is_active: boolean;
}

// Template columns for bulk upload
const TEMPLATE_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Drug Name', dbColumn: 'drug_name', required: true, description: 'Name of the drug (required)' },
  { templateColumn: 'Generic Name', dbColumn: 'generic_name', required: false, description: 'Generic/salt name' },
  { templateColumn: 'Drug Code', dbColumn: 'drug_code', required: false, description: 'Unique code' },
  { templateColumn: 'Drug Form', dbColumn: 'drug_form', required: false, description: 'Tablet, Capsule, etc.' },
  { templateColumn: 'Strength', dbColumn: 'strength', required: false, description: 'e.g., 500mg, 0.1%' },
  { templateColumn: 'Schedule Type', dbColumn: 'schedule_type', required: false, description: 'OTC, Schedule H, etc.' },
  { templateColumn: 'Category', dbColumn: 'drug_category', required: false, description: 'Antibiotic, Antifungal, etc.' },
  { templateColumn: 'Manufacturer', dbColumn: 'manufacturer', required: false, description: 'Drug manufacturer' },
  { templateColumn: 'HSN Code', dbColumn: 'hsn_code', required: false, description: 'HSN code for tax' },
  { templateColumn: 'Unit', dbColumn: 'default_unit', required: false, description: 'Default unit (tablet, ml, etc.)' },
  { templateColumn: 'Controlled', dbColumn: 'is_controlled', required: false, description: 'Yes/No' },
];

const EXPORT_COLUMNS: { key: keyof Drug; label: string }[] = [
  { key: 'drug_code', label: 'Drug Code' },
  { key: 'drug_name', label: 'Drug Name' },
  { key: 'generic_name', label: 'Generic Name' },
  { key: 'drug_form', label: 'Form' },
  { key: 'strength', label: 'Strength' },
  { key: 'schedule_type', label: 'Schedule Type' },
  { key: 'drug_category', label: 'Category' },
  { key: 'manufacturer', label: 'Manufacturer' },
  { key: 'hsn_code', label: 'HSN Code' },
  { key: 'default_unit', label: 'Unit' },
  { key: 'is_controlled', label: 'Controlled' },
  { key: 'is_active', label: 'Active' },
];

const DrugMasterManagement = () => {
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [editingDrug, setEditingDrug] = useState<Drug | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  
  // Use dynamic lookups from database
  const { forms, schedules, categories, isLoading: lookupsLoading } = useDrugLookups();
  
  // Debounced search for server-side filtering
  const { searchInput, setSearchInput, debouncedValue: searchQuery } = useDebouncedSearch(300);
  
  const [formData, setFormData] = useState({
    drug_code: '',
    drug_name: '',
    generic_name: '',
    manufacturer: '',
    drug_category: '',
    drug_form: '',
    strength: '',
    schedule_type: '',
    hsn_code: '',
    default_unit: '',
    is_controlled: false,
    is_active: true,
  });

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Server-side pagination and search
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['drug-master-admin', searchQuery, currentPage, pageSize],
    queryFn: async () => {
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('drug_master')
        .select('*', { count: 'exact' })
        .order('drug_name')
        .range(from, to);

      // Server-side search using Supabase ILIKE
      if (searchQuery.trim()) {
        query = query.or(
          `drug_name.ilike.%${searchQuery}%,` +
          `generic_name.ilike.%${searchQuery}%,` +
          `drug_code.ilike.%${searchQuery}%`
        );
      }

      const { data, count, error } = await query;
      if (error) throw error;
      return { drugs: (data || []) as Drug[], total: count || 0 };
    },
  });

  const drugs = data?.drugs || [];
  const totalItems = data?.total || 0;

  const saveMutation = useMutation({
    mutationFn: async (data: typeof formData & { id?: string }) => {
      const payload = {
        ...data,
        drug_code: data.drug_code || null,
        generic_name: data.generic_name || null,
        manufacturer: data.manufacturer || null,
        drug_category: data.drug_category || null,
        drug_form: data.drug_form || null,
        strength: data.strength || null,
        schedule_type: data.schedule_type || null,
        hsn_code: data.hsn_code || null,
        default_unit: data.default_unit || null,
      };
      if (data.id) {
        const { error } = await supabase
          .from('drug_master')
          .update(payload)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('drug_master')
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drug-master-admin'] });
      toast.success(editingDrug ? 'Drug updated' : 'Drug created');
      handleCloseDialog();
    },
    onError: (error) => {
      toast.error('Failed to save: ' + error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('drug_master')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drug-master-admin'] });
      toast.success('Drug deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete: ' + error.message);
    },
  });

  const handleOpenDialog = (drug?: Drug) => {
    if (drug) {
      setEditingDrug(drug);
      setFormData({
        drug_code: drug.drug_code || '',
        drug_name: drug.drug_name,
        generic_name: drug.generic_name || '',
        manufacturer: drug.manufacturer || '',
        drug_category: drug.drug_category || '',
        drug_form: drug.drug_form || '',
        strength: drug.strength || '',
        schedule_type: drug.schedule_type || '',
        hsn_code: drug.hsn_code || '',
        default_unit: drug.default_unit || '',
        is_controlled: drug.is_controlled,
        is_active: drug.is_active,
      });
    } else {
      setEditingDrug(null);
      setFormData({
        drug_code: '',
        drug_name: '',
        generic_name: '',
        manufacturer: '',
        drug_category: '',
        drug_form: '',
        strength: '',
        schedule_type: '',
        hsn_code: '',
        default_unit: '',
        is_controlled: false,
        is_active: true,
      });
    }
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingDrug(null);
  };

  const handleSave = () => {
    if (!formData.drug_name) {
      toast.error('Drug name is required');
      return;
    }
    saveMutation.mutate(editingDrug ? { ...formData, id: editingDrug.id } : formData);
  };

  // Bulk upload validation
  const validateRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
    const drugName = row['Drug Name']?.toString().trim();
    
    if (!drugName) {
      return {
        row: rowIndex,
        status: 'error',
        message: 'Drug Name is required',
        data: row,
      };
    }

    // Transform data
    const isControlled = row['Controlled']?.toString().toLowerCase() === 'yes' ||
                         row['Controlled']?.toString().toLowerCase() === 'true';

    return {
      row: rowIndex,
      status: 'valid',
      data: {
        ...row,
        drug_name: drugName,
        generic_name: row['Generic Name'] || null,
        drug_code: row['Drug Code'] || null,
        drug_form: row['Drug Form'] || null,
        strength: row['Strength'] || null,
        schedule_type: row['Schedule Type'] || null,
        drug_category: row['Category'] || null,
        manufacturer: row['Manufacturer'] || null,
        hsn_code: row['HSN Code'] || null,
        default_unit: row['Unit'] || null,
        is_controlled: isControlled,
        is_active: true,
      },
    };
  };

  // Bulk import function
  const importData = async (validRows: Record<string, any>[]): Promise<ImportResult> => {
    const nullable = (value: unknown) => String(value ?? '').trim() || null;
    // Unknown HSN codes break the HSN foreign key; save the drug without them.
    const { data: hsnRows } = await supabase.from('hsn_codes').select('hsn_code');
    const validHsn = new Set((hsnRows || []).map((h: any) => String(h.hsn_code)));
    return importRowsIndividually(validRows, row => supabase.from('drug_master').insert({
      drug_name: row.drug_name,
      generic_name: nullable(row.generic_name),
      drug_code: nullable(row.drug_code),
      drug_form: nullable(row.drug_form),
      strength: nullable(row.strength),
      schedule_type: nullable(row.schedule_type),
      drug_category: nullable(row.drug_category),
      manufacturer: nullable(row.manufacturer),
      hsn_code: validHsn.has(String(nullable(row.hsn_code))) ? nullable(row.hsn_code) : null,
      default_unit: nullable(row.default_unit),
      is_controlled: row.is_controlled || false,
      is_active: true,
    }), (row, index) => Number(row.__source_row) || index + 2);
  };

  // Get form/schedule/category display names from lookups
  const getFormName = (code: string | null) => 
    forms.find(f => f.form_name === code || f.form_code === code)?.form_name || code;
  const getScheduleName = (code: string | null) => 
    schedules.find(s => s.schedule_name === code || s.schedule_code === code)?.schedule_name || code;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="sr-only">Drug Master Database</h1>
          <p className="text-muted-foreground">Manage pharmaceutical drug catalog ({totalItems} records)</p>
        </div>
        <div className="flex gap-2">
          <ExportDataButton
            data={drugs}
            filename="drug_master_export"
            columns={EXPORT_COLUMNS}
          />
          <Button variant="outline" onClick={() => setIsBulkUploadOpen(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Bulk Upload
          </Button>
          <Button onClick={() => handleOpenDialog()}>
            <Plus className="h-4 w-4 mr-2" />
            Add Drug
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Pill className="h-5 w-5" />
              Drugs
              {isFetching && !isLoading && (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              )}
            </CardTitle>
            <div className="relative w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, generic, or code..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading || lookupsLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading...</div>
          ) : drugs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {searchQuery ? 'No matching drugs found' : 'No drugs in database'}
            </div>
          ) : (
            <>
              <ScrollArea className="w-full whitespace-nowrap">
                <div className="min-w-[900px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Drug Name</TableHead>
                        <TableHead>Generic Name</TableHead>
                        <TableHead>Form</TableHead>
                        <TableHead>Strength</TableHead>
                        <TableHead>Schedule</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {drugs.map((drug) => (
                        <TableRow key={drug.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {drug.is_controlled && (
                                <AlertTriangle className="h-4 w-4 text-destructive" />
                              )}
                              <span className="font-medium">{drug.drug_name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-muted-foreground">{drug.generic_name || '-'}</TableCell>
                          <TableCell>{getFormName(drug.drug_form) || '-'}</TableCell>
                          <TableCell>{drug.strength || '-'}</TableCell>
                          <TableCell>
                            {drug.schedule_type ? (
                              <Badge variant="outline">{getScheduleName(drug.schedule_type)}</Badge>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant={drug.is_active ? 'default' : 'secondary'}>
                              {drug.is_active ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                              <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(drug)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  if (confirm('Delete this drug?')) {
                                    deleteMutation.mutate(drug.id);
                                  }
                                }}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>

              <DataPagination
                currentPage={currentPage}
                totalItems={totalItems}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingDrug ? 'Edit Drug' : 'Add Drug'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Drug Code</Label>
                <Input
                  value={formData.drug_code}
                  onChange={(e) => setFormData({ ...formData, drug_code: e.target.value })}
                  placeholder="e.g., DRG001"
                />
              </div>
              <div className="space-y-2">
                <Label>Drug Name *</Label>
                <Input
                  value={formData.drug_name}
                  onChange={(e) => setFormData({ ...formData, drug_name: e.target.value })}
                  placeholder="e.g., Betamethasone Cream"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Generic Name</Label>
                <Input
                  value={formData.generic_name}
                  onChange={(e) => setFormData({ ...formData, generic_name: e.target.value })}
                  placeholder="e.g., Betamethasone"
                />
              </div>
              <div className="space-y-2">
                <Label>Manufacturer</Label>
                <Input
                  value={formData.manufacturer}
                  onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                  placeholder="e.g., Sun Pharma"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Drug Form</Label>
                <Select value={formData.drug_form} onValueChange={(v) => setFormData({ ...formData, drug_form: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select form" />
                  </SelectTrigger>
                  <SelectContent>
                    {forms.map((form) => (
                      <SelectItem key={form.id} value={form.form_name}>{form.form_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Strength</Label>
                <Input
                  value={formData.strength}
                  onChange={(e) => setFormData({ ...formData, strength: e.target.value })}
                  placeholder="e.g., 0.1%"
                />
              </div>
              <div className="space-y-2">
                <Label>Default Unit</Label>
                <Input
                  value={formData.default_unit}
                  onChange={(e) => setFormData({ ...formData, default_unit: e.target.value })}
                  placeholder="e.g., tube"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select value={formData.drug_category} onValueChange={(v) => setFormData({ ...formData, drug_category: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.category_name}>{cat.category_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Schedule Type</Label>
                <Select value={formData.schedule_type} onValueChange={(v) => setFormData({ ...formData, schedule_type: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select schedule" />
                  </SelectTrigger>
                  <SelectContent>
                    {schedules.map((sch) => (
                      <SelectItem key={sch.id} value={sch.schedule_name}>{sch.schedule_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>HSN Code</Label>
                <Input
                  value={formData.hsn_code}
                  onChange={(e) => setFormData({ ...formData, hsn_code: e.target.value })}
                  placeholder="e.g., 3004"
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={formData.is_controlled}
                    onCheckedChange={(checked) => setFormData({ ...formData, is_controlled: checked })}
                  />
                  <Label className="flex items-center gap-1">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    Controlled Substance
                  </Label>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
                <Label>Active</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCloseDialog}>Cancel</Button>
            <Button onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingDrug ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Upload Dialog */}
      <AdminBulkUploadDialog
        open={isBulkUploadOpen}
        onClose={() => setIsBulkUploadOpen(false)}
        entityType="drug"
        templateColumns={TEMPLATE_COLUMNS}
        validateRow={validateRow}
        importData={importData}
        onComplete={() => {
          queryClient.invalidateQueries({ queryKey: ['drug-master-admin'] });
        }}
      />
    </div>
  );
};

export default DrugMasterManagement;
