import React, { useState, useEffect, useMemo } from 'react';
import { useTablePagination } from '@/hooks/useTablePagination';
import { DataPagination } from '@/components/ui/data-pagination';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { validateNonNegativeAmounts } from '@/lib/pricing/nonNegativePricing';
import { FlaskConical, Plus, Search, Pencil, Loader2, Upload } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { useClinic } from '@/hooks/useClinic';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { BranchSelect } from '@/clinic-admin/components/BranchSelect';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { useLabCategories } from '@/hooks/useLabCategories';
import { useLookupValues } from '@/hooks/useLookupValues';
import { BackfillTaxButton } from '@/clinic-admin/components/BackfillTaxButton';
import { SmartFillMissingButton } from '@/clinic-admin/components/masters/SmartFillMissingButton';
import { MASTER_IMPORTERS } from '@/components/bulk-upload/masterImporters';

interface LabTest {
  id: string;
  test_name: string;
  test_code: string | null;
  category: string | null;
  sample_type: string | null;
  turnaround_hours: number | null;
  description: string | null;
  price: number | null;
  discount_type: string | null;
  discount_value: number | null;
  is_active: boolean;
}

interface FormData {
  test_name: string;
  test_code: string;
  category: string;
  sample_type: string;
  turnaround_hours: string;
  description: string;
  price: string;
  discount_type: string;
  discount_value: string;
  gst_percent: string;
  price_tax_mode: string;
  hsn_code: string;
  is_active: boolean;
}

const emptyForm: FormData = {
  test_name: '',
  test_code: '',
  category: '',
  sample_type: '',
  turnaround_hours: '',
  description: '',
  price: '',
  discount_type: 'none',
  discount_value: '',
  gst_percent: '18',
  price_tax_mode: '',
  hsn_code: '9993',
  is_active: true,
};

const LAB_TEST_COLUMNS: ColumnMapping[] = [
  { templateColumn: 'Test Name', required: true, description: 'e.g., Complete Blood Count' },
  { templateColumn: 'Test Code', required: false, description: 'e.g., CBC' },
  { templateColumn: 'Category', required: false, description: 'e.g., Hematology' },
  { templateColumn: 'Sample Type', required: false, description: 'e.g., Blood' },
  { templateColumn: 'Turnaround (hours)', required: false, description: 'e.g., 24' },
  { templateColumn: 'Price', required: false, description: 'e.g., 500' },
  { templateColumn: 'Discount Type', required: false, description: 'percent or amount' },
  { templateColumn: 'Discount Value', required: false, description: 'e.g., 10 (for 10% or ₹10)' },
  { templateColumn: 'Description', required: false, description: 'Optional description' },
];

const validateLabTestRow = (row: Record<string, any>, rowIndex: number): ValidationResult => {
  const testName = String(row['Test Name'] || '').trim();
  if (!testName) {
    return { row: rowIndex, status: 'error', message: 'Test Name is required', data: row };
  }
  return { row: rowIndex, status: 'valid', data: row };
};
const DEFAULT_SAMPLE_TYPES = [
  'Blood', 'Urine', 'Serum', 'Plasma', 'Swab', 'Tissue', 'Saliva', 'Stool', 'Hair', 'Nail', 'CSF', 'Sputum', 'Aspirate',
];

const MasterLabTests: React.FC = () => {

  const { clinic } = useClinic();
  const { selectedBranchId } = useBranchFilter();
  const { categories, categoryOptions } = useLabCategories();
  const { data: customSampleTypes = [] } = useLookupValues('lab_sample_type');

  const sampleTypeOptions = useMemo(() => {
    const merged = [...DEFAULT_SAMPLE_TYPES];
    customSampleTypes.forEach(s => {
      if (!merged.includes(s.value_label)) merged.push(s.value_label);
    });
    return merged.sort();
  }, [customSampleTypes]);
  const [tests, setTests] = useState<LabTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);

  const importLabTests = async (validRows: Record<string, any>[]): Promise<{ success: number; failed: number }> => {
    if (!clinic?.id) throw new Error('Select a clinic before importing lab tests.');
    return MASTER_IMPORTERS.lab_test.importData(validRows, { clinicId: clinic.id, branchId: selectedBranchId });
  };

  useEffect(() => {
    if (clinic?.id) loadTests();
  }, [clinic?.id, selectedBranchId]);

  const loadTests = async () => {
    try {
      let query = supabase
        .from('lab_test_catalog')
        .select('*')
        .eq('clinic_id', clinic!.id)
        .order('test_name');
      if (selectedBranchId) {
        query = query.or(`branch_id.eq.${selectedBranchId},branch_id.is.null`);
      }
      const { data, error } = await query;
      if (error) throw error;
      setTests(data || []);
    } catch (error) {
      console.error('Error loading tests:', error);
      toast.error('Failed to load lab tests');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(emptyForm);
    setDialogOpen(true);
  };

  const handleOpenEdit = (test: LabTest) => {
    setEditingId(test.id);
    setFormData({
      test_name: test.test_name,
      test_code: test.test_code || '',
      category: test.category || '',
      sample_type: test.sample_type || '',
      turnaround_hours: test.turnaround_hours?.toString() || '',
      description: test.description || '',
      price: test.price?.toString() || '',
      discount_type: (test as any).discount_type || 'none',
      discount_value: (test as any).discount_value?.toString() || '',
      gst_percent: (test as any).gst_percent != null ? String((test as any).gst_percent) : '18',
      price_tax_mode: (test as any).price_tax_mode || '',
      hsn_code: (test as any).hsn_code || '9993',
      is_active: test.is_active,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.test_name.trim()) {
      toast.error('Test name is required');
      return;
    }
    const priceErr = validateNonNegativeAmounts([
      { label: 'Price', value: formData.price },
      { label: 'Discount', value: formData.discount_value, maxPercent: formData.discount_type === 'percentage' },
      { label: 'GST %', value: formData.gst_percent, maxPercent: true },
    ]);
    if (priceErr) {
      toast.error(priceErr);
      return;
    }
    const parsedPrice = formData.price ? parseFloat(formData.price) : 0;
    const parsedDisc = formData.discount_value ? parseFloat(formData.discount_value) : 0;
    if (formData.discount_type === 'fixed' && formData.price && parsedDisc > parsedPrice) {
      toast.error('Discount cannot exceed test price');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        clinic_id: clinic!.id,
        test_name: formData.test_name.trim(),
        test_code: formData.test_code.trim() || null,
        category: formData.category.trim() || null,
        sample_type: formData.sample_type.trim() || null,
        turnaround_hours: formData.turnaround_hours ? parseInt(formData.turnaround_hours) : null,
        description: formData.description.trim() || null,
        price: formData.price ? parseFloat(formData.price) : null,
        discount_type: formData.discount_type || 'none',
        discount_value: formData.discount_value ? parseFloat(formData.discount_value) : 0,
        gst_percent: formData.gst_percent ? parseFloat(formData.gst_percent) : 18,
        price_tax_mode: formData.price_tax_mode || null,
        hsn_code: formData.hsn_code.trim() || null,
        is_active: formData.is_active,
        branch_id: selectedBranchId || null,
      };

      if (editingId) {
        const { error } = await supabase
          .from('lab_test_catalog')
          .update(payload)
          .eq('id', editingId);
        if (error) throw error;
        toast.success('Lab test updated');
      } else {
        const { error } = await supabase
          .from('lab_test_catalog')
          .insert(payload);
        if (error) throw error;
        toast.success('Lab test added');
      }

      setDialogOpen(false);
      loadTests();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = tests.filter(t => {
    const q = searchQuery.toLowerCase();
    return t.test_name.toLowerCase().includes(q) ||
      t.test_code?.toLowerCase().includes(q) ||
      t.category?.toLowerCase().includes(q);
  });
  const { paginatedData: paginatedTests, currentPage, pageSize, totalItems, setCurrentPage, setPageSize: handlePageSizeChange } = useTablePagination(filtered);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">Manage lab tests available for ordering</p>
        <div className="flex items-center gap-2">
          <BranchSelect value={selectedBranchId} onChange={() => {}} className="w-[180px]" />
          <SmartFillMissingButton clinicId={clinic?.id} kind="lab" onDone={() => void loadTests()} />
          <Button variant="outline" onClick={() => setBulkUploadOpen(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Bulk Upload
          </Button>
          <Button onClick={handleOpenAdd}>
            <Plus className="h-4 w-4 mr-2" />
            Add Lab Test
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search tests..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FlaskConical className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-40" />
            <p className="text-muted-foreground">No lab tests found</p>
          </CardContent>
        </Card>
      ) : (
        <>
        <ScrollArea className="w-full whitespace-nowrap rounded-md border">
          <div style={{ minWidth: '1000px' }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Test Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Sample Type</TableHead>
                  <TableHead>TAT</TableHead>
                  <TableHead className="text-right">Price (₹)</TableHead>
                  <TableHead>Discount</TableHead>
                  <TableHead className="text-right">Final Price (₹)</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedTests.map(test => {
                  const price = test.price ?? 0;
                  const discountType = test.discount_type;
                  const discountValue = test.discount_value ?? 0;
                  let finalPrice = price;
                  let discountLabel = '—';
                  if (discountType === 'percent' && discountValue > 0) {
                    finalPrice = price * (1 - discountValue / 100);
                    discountLabel = `${discountValue}%`;
                  } else if (discountType === 'amount' && discountValue > 0) {
                    finalPrice = price - discountValue;
                    discountLabel = `₹${discountValue}`;
                  }
                  return (
                    <TableRow key={test.id} className={!test.is_active ? 'opacity-50' : ''}>
                      <TableCell className="font-medium">{test.test_name}</TableCell>
                      <TableCell><span className="font-mono text-xs text-muted-foreground">{test.test_code || '—'}</span></TableCell>
                      <TableCell>{test.category || '—'}</TableCell>
                      <TableCell>{test.sample_type || '—'}</TableCell>
                      <TableCell>{test.turnaround_hours ? `${test.turnaround_hours}h` : '—'}</TableCell>
                      <TableCell className="text-right">{price > 0 ? `₹${price.toFixed(0)}` : '—'}</TableCell>
                      <TableCell>{discountLabel}</TableCell>
                      <TableCell className="text-right font-medium">
                        {price > 0 ? (
                          discountLabel !== '—' ? (
                            <span>
                              <span className="line-through text-muted-foreground text-xs mr-1">₹{price.toFixed(0)}</span>
                              <span className="text-foreground">₹{finalPrice.toFixed(0)}</span>
                            </span>
                          ) : `₹${price.toFixed(0)}`
                        ) : '—'}
                      </TableCell>
                      <TableCell>
                        <Badge variant={test.is_active ? 'default' : 'secondary'} className="text-xs">
                          {test.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <BackfillTaxButton
                            masterType="lab"
                            masterId={test.id}
                            masterName={test.test_name}
                            gstPercent={(test as any).gst_percent}
                          />
                          <Button variant="ghost" size="icon" onClick={() => handleOpenEdit(test)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
        <DataPagination currentPage={currentPage} totalItems={totalItems} pageSize={pageSize} onPageChange={setCurrentPage} onPageSizeChange={handlePageSizeChange} />
        </>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Edit Lab Test' : 'Add Lab Test'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {!editingId && (
              <AiGenerateButton
                masterType="lab_test"
                placeholder="e.g. Complete blood count with differential"
                onGenerated={(data) => setFormData(f => ({
                  ...f,
                  test_name: data.test_name || f.test_name,
                  test_code: data.test_code || f.test_code,
                  category: data.category || f.category,
                  sample_type: data.sample_type || f.sample_type,
                  turnaround_hours: data.turnaround_hours?.toString() || f.turnaround_hours,
                  price: data.price?.toString() || f.price,
                  description: data.description || f.description,
                }))}
              />
            )}
            <div>
              <Label>Test Name *</Label>
              <Input
                value={formData.test_name}
                onChange={(e) => setFormData({ ...formData, test_name: e.target.value })}
                placeholder="e.g., Complete Blood Count"
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Test Code</Label>
                <Input
                  value={formData.test_code}
                  onChange={(e) => setFormData({ ...formData, test_code: e.target.value })}
                  placeholder="e.g., CBC"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Category</Label>
                <Select
                  value={formData.category || '__none__'}
                  onValueChange={(v) => setFormData({ ...formData, category: v === '__none__' ? '' : v })}
                >
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— None —</SelectItem>
                    {categoryOptions.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Sample Type</Label>
                <Select
                  value={formData.sample_type || '__none__'}
                  onValueChange={(v) => setFormData({ ...formData, sample_type: v === '__none__' ? '' : v })}
                >
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Select sample type" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— None —</SelectItem>
                    {sampleTypeOptions.map(st => (
                      <SelectItem key={st} value={st}>{st}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Turnaround (hours)</Label>
                <Input
                  type="number"
                  value={formData.turnaround_hours}
                  onChange={(e) => setFormData({ ...formData, turnaround_hours: e.target.value })}
                  placeholder="e.g., 24"
                  className="mt-1"
                />
              </div>
            </div>
            <div>
              <Label>Price (₹)</Label>
              <Input
                type="number"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="e.g., 500"
                className="mt-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Discount Type</Label>
                <Select
                  value={formData.discount_type}
                  onValueChange={(v) => { setFormData({ ...formData, discount_type: v, discount_value: v === 'none' ? '' : formData.discount_value }); }}
                >
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Discount</SelectItem>
                    <SelectItem value="percent">Percentage (%)</SelectItem>
                    <SelectItem value="amount">Fixed Amount (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {formData.discount_type !== 'none' && (
                <div>
                  <Label>Discount Value {formData.discount_type === 'percent' ? '(%)' : '(₹)'}</Label>
                  <Input
                    type="number"
                    value={formData.discount_value}
                    onChange={(e) => setFormData({ ...formData, discount_value: e.target.value })}
                    placeholder={formData.discount_type === 'percent' ? 'e.g., 10' : 'e.g., 100'}
                    className="mt-1"
                    min={0}
                    max={formData.discount_type === 'percent' ? 100 : undefined}
                  />
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>GST %</Label>
                <Input
                  type="number"
                  value={formData.gst_percent}
                  onChange={(e) => setFormData({ ...formData, gst_percent: e.target.value })}
                  placeholder="18"
                  className="mt-1"
                  min={0}
                  max={100}
                />
                <p className="text-[10px] text-muted-foreground mt-1">Default 18% — change if different slab</p>
              </div>
              <div>
                <Label>Price GST</Label>
                <Select value={formData.price_tax_mode || 'default'} onValueChange={v => setFormData({ ...formData, price_tax_mode: v === 'default' ? '' : v })}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Clinic default</SelectItem>
                    <SelectItem value="exclusive">Exclusive (GST added on top)</SelectItem>
                    <SelectItem value="inclusive">Inclusive (price includes GST)</SelectItem>
                    <SelectItem value="none">No GST</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>HSN / SAC Code</Label>
                <Input
                  value={formData.hsn_code}
                  onChange={(e) => setFormData({ ...formData, hsn_code: e.target.value })}
                  placeholder="9993"
                  className="mt-1"
                />
                <p className="text-[10px] text-muted-foreground mt-1">Default SAC 9993 for healthcare</p>
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description..."
                className="mt-1"
                rows={2}
              />
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <Label htmlFor="is_active" className="font-medium">Active</Label>
              <Switch
                id="is_active"
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              {editingId ? 'Update' : 'Add'} Test
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <BulkUploadDialog
        open={bulkUploadOpen}
        onClose={() => setBulkUploadOpen(false)}
        entityType="lab_test"
        clinicId={clinic?.id || ''}
        onComplete={loadTests}
        templateColumns={LAB_TEST_COLUMNS}
        validateRow={validateLabTestRow}
        importData={importLabTests}
      />
    </div>
  );
};

export default MasterLabTests;
