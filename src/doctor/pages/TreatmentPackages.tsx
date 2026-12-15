import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { validateNonNegativeAmounts, clampDiscountPercent, clampNonNegativeNumber } from '@/lib/pricing/nonNegativePricing';
import { Package, Plus, Edit, Trash2, Loader2, Clock, IndianRupee, Calendar, ShoppingCart, Bell, Percent, FileSpreadsheet } from 'lucide-react';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useClinic } from '@/hooks/useClinic';
import { useHeaderActionsSafe } from '@/hooks/useHeaderActionsSafe';
import { useProcedures } from '@/hooks/useProcedures';
import { PackageProcedureSelector, type IncludedProcedure, calculateSuggestedValidity } from '@/doctor/components/packages/PackageProcedureSelector';
import { SellPackageDialog } from '@/doctor/components/packages/SellPackageDialog';
import { useQuery } from '@tanstack/react-query';
import { BulkUploadDialog, type ColumnMapping, type ValidationResult } from '@/components/bulk-upload';

interface TreatmentPackage {
  id: string;
  package_name: string;
  package_code: string | null;
  description: string | null;
  package_category: string;
  treatment_category_id: string | null;
  total_sessions: number;
  session_duration_minutes: number;
  mrp: number;
  selling_price: number;
  discount_percent: number;
  validity_days: number;
  is_active: boolean;
  included_procedures?: any;
  reminders_config?: any;
}

export interface TreatmentPackagesProps {
  embedded?: boolean;
}

export default function TreatmentPackages({ embedded = false }: TreatmentPackagesProps = {}) {
  const { user } = useAuth();
  const { doctorProfile } = useDoctorAuth();
  const { clinic, loading: clinicLoading } = useClinic();
  const effectiveClinicId = doctorProfile?.clinic_id || clinic?.id || null;
  const { procedures: availableProcedures, isLoading: proceduresLoading } = useProcedures();
  const [loading, setLoading] = useState(true);
  const [packages, setPackages] = useState<TreatmentPackage[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<TreatmentPackage | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedProcedures, setSelectedProcedures] = useState<IncludedProcedure[]>([]);
  const [sellingPriceOverridden, setSellingPriceOverridden] = useState(false);
  const [sellDialogOpen, setSellDialogOpen] = useState(false);
  const [sellPackageId, setSellPackageId] = useState<string | undefined>();
  const [discountInput, setDiscountInput] = useState('0');
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  const [reminders, setReminders] = useState({
    pre_session: false,
    post_session: false,
    daily_care: false,
  });

  const [formData, setFormData] = useState({
    package_name: '',
    package_code: '',
    description: '',
    package_category: '',
    treatment_category_id: '',
    total_sessions: 0,
    session_duration_minutes: 30,
    mrp: 0,
    selling_price: 0,
    validity_days: 365,
    is_active: true,
  });

  // Fetch treatment categories (2-level hierarchy)
  const { data: treatmentCategories = [] } = useQuery({
    queryKey: ['treatment-categories-flat'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('treatment_categories')
        .select('*')
        .eq('is_active', true)
        .order('level')
        .order('display_order');
      if (error) throw error;
      return data || [];
    },
  });

  const parentCategories = treatmentCategories.filter((c: any) => c.level === 1);
  const selectedParentId = treatmentCategories.find((c: any) => c.id === formData.treatment_category_id)?.parent_id;
  const [selectedCategoryParent, setSelectedCategoryParent] = useState('');
  const subcategories = treatmentCategories.filter((c: any) => c.parent_id === selectedCategoryParent && c.level === 2);

  // Filter procedures by selected treatment category
  const filteredProcedures = formData.treatment_category_id
    ? availableProcedures.filter((p: any) => p.treatment_category_id === formData.treatment_category_id)
    : availableProcedures;

  const { setActions, clearActions } = useHeaderActionsSafe();

  const bulkTemplateColumns: ColumnMapping[] = [
    { templateColumn: 'Package Name', required: true, description: 'e.g. Acne Treatment Package' },
    { templateColumn: 'Package Code', required: false, description: 'e.g. PKG-ACNE-6' },
    { templateColumn: 'Description', required: false, description: 'Package description' },
    { templateColumn: 'Category', required: false, description: 'Parent treatment category name' },
    { templateColumn: 'Subcategory', required: false, description: 'Subcategory name' },
    { templateColumn: 'Total Sessions', required: true, description: 'e.g. 6' },
    { templateColumn: 'Session Duration Minutes', required: false, description: 'e.g. 30' },
    { templateColumn: 'MRP', required: true, description: 'Maximum retail price' },
    { templateColumn: 'Selling Price', required: true, description: 'Actual selling price' },
    { templateColumn: 'Validity Days', required: false, description: 'e.g. 365' },
    { templateColumn: 'Is Active', required: false, description: '"yes" or "no" (default yes)' },
  ];

  const validatePackageRow = useCallback((row: Record<string, any>, rowIndex: number): ValidationResult => {
    const name = row['Package Name']?.toString().trim();
    if (!name) return { row: rowIndex, status: 'error', message: 'Package Name is required', data: row };
    const sessions = parseInt(row['Total Sessions']);
    if (!sessions || sessions < 1) return { row: rowIndex, status: 'error', message: 'Total Sessions must be >= 1', data: row };
    const mrp = parseFloat(row['MRP']);
    if (!mrp || mrp <= 0) return { row: rowIndex, status: 'error', message: 'MRP is required', data: row };
    const sp = parseFloat(row['Selling Price']);
    if (!sp || sp <= 0) return { row: rowIndex, status: 'error', message: 'Selling Price is required', data: row };
    return { row: rowIndex, status: 'valid', data: row };
  }, []);

  const importPackageData = useCallback(async (validRows: Record<string, any>[]) => {
    if (!effectiveClinicId) return { success: 0, failed: 0 };
    let success = 0, failed = 0;

    // Get existing packages for dupe check
    const { data: existingPkgs } = await supabase.from('treatment_packages' as any).select('package_name').eq('clinic_id', effectiveClinicId);
    const existingNames = new Set((existingPkgs as any[] || []).map((p: any) => p.package_name?.toLowerCase()));

    // Get categories for resolution
    const { data: cats } = await supabase.from('treatment_categories').select('*').eq('is_active', true);
    const allCats = (cats || []) as any[];

    for (const row of validRows) {
      try {
        const pkgName = row['Package Name']?.toString().trim();
        if (existingNames.has(pkgName.toLowerCase())) { success++; continue; }

        let treatmentCategoryId: string | null = null;
        const catName = row['Category']?.toString().trim();
        const subName = row['Subcategory']?.toString().trim();

        if (catName) {
          const parent = allCats.find((c: any) => c.category_name === catName && c.level === 1);
          if (parent && subName) {
            const sub = allCats.find((c: any) => c.category_name === subName && c.parent_id === parent.id && c.level === 2);
            treatmentCategoryId = sub?.id || parent.id;
          } else if (parent) {
            treatmentCategoryId = parent.id;
          }
        }

        const mrp = parseFloat(row['MRP']) || 0;
        const sp = parseFloat(row['Selling Price']) || mrp;
        const discount = mrp > 0 ? ((mrp - sp) / mrp * 100) : 0;

        const { error } = await supabase.from('treatment_packages' as any).insert({
          clinic_id: effectiveClinicId,
          doctor_id: user?.id,
          package_name: pkgName,
          package_code: row['Package Code']?.toString().trim() || null,
          description: row['Description']?.toString().trim() || null,
          package_category: catName || 'General',
          treatment_category_id: treatmentCategoryId,
          total_sessions: parseInt(row['Total Sessions']) || 1,
          session_duration_minutes: parseInt(row['Session Duration Minutes']) || 30,
          mrp,
          selling_price: sp,
          discount_percent: Math.round(discount * 10) / 10,
          validity_days: parseInt(row['Validity Days']) || 365,
          is_active: row['Is Active']?.toString().toLowerCase() !== 'no',
        } as any);
        if (error) throw error;
        existingNames.add(pkgName.toLowerCase());
        success++;
      } catch {
        failed++;
      }
    }
    return { success, failed };
  }, [effectiveClinicId, user?.id]);

  useEffect(() => {
    if (embedded) {
      clearActions();
      return () => clearActions();
    }
    setActions(
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => setShowBulkUpload(true)}>
          <FileSpreadsheet className="mr-2 h-4 w-4" />
          Bulk Upload
        </Button>
        <Button size="sm" onClick={() => handleOpenDialog()}>
          <Plus className="mr-2 h-4 w-4" />
          Add Package
        </Button>
      </div>
    );
    return () => clearActions();
  }, [embedded, setActions, clearActions]);

  useEffect(() => {
    if (effectiveClinicId) {
      fetchPackages();
    } else if (!clinicLoading) {
      setLoading(false);
    }
  }, [effectiveClinicId, clinicLoading]);

  const fetchPackages = async () => {
    if (!effectiveClinicId) {
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('treatment_packages' as any)
        .select('*')
        .eq('clinic_id', effectiveClinicId)
        .order('display_order', { ascending: true });

      if (error) throw error;
      setPackages((data as unknown as TreatmentPackage[]) || []);
    } catch (error) {
      console.error('Error fetching packages:', error);
    } finally {
      setLoading(false);
    }
  };

  // Auto-calculate MRP and total sessions when procedures change
  const handleProceduresChange = (procedures: IncludedProcedure[]) => {
    setSelectedProcedures(procedures);
    const newMrp = procedures.reduce((sum, p) => sum + p.total, 0);
    const newTotalSessions = procedures.reduce((sum, p) => sum + p.sessions, 0);
    const suggestedValidity = calculateSuggestedValidity(procedures);

    const discount = parseFloat(discountInput) || 0;
    const newSellingPrice = sellingPriceOverridden
      ? formData.selling_price
      : Math.round(newMrp * (1 - discount / 100));

    setFormData(prev => ({
      ...prev,
      mrp: newMrp,
      selling_price: newSellingPrice,
      total_sessions: newTotalSessions,
      validity_days: suggestedValidity,
    }));
  };

  // Bidirectional discount <-> selling price
  const handleDiscountChange = (val: string) => {
    const pct = clampDiscountPercent(val);
    setDiscountInput(val === '' ? '' : String(pct));
    if (formData.mrp > 0) {
      const sp = Math.max(0, Math.round(formData.mrp * (1 - pct / 100)));
      setFormData(prev => ({ ...prev, selling_price: sp }));
      setSellingPriceOverridden(pct > 0);
    }
  };

  const handleSellingPriceChange = (val: string) => {
    const sp = clampNonNegativeNumber(val);
    setFormData(prev => ({ ...prev, selling_price: sp }));
    setSellingPriceOverridden(true);
    if (formData.mrp > 0) {
      const pct = Math.max(0, Math.min(100, ((formData.mrp - sp) / formData.mrp * 100)));
      setDiscountInput(pct > 0 ? pct.toFixed(1) : '0');
    }
  };

  // Auto-populate procedures when subcategory selected
  const handleSubcategoryChange = async (subcatId: string) => {
    setFormData(prev => ({ ...prev, treatment_category_id: subcatId }));

    // Auto-add matching procedures
    const matching = availableProcedures.filter((p: any) => p.treatment_category_id === subcatId && p.is_active);
    if (matching.length > 0 && selectedProcedures.length === 0) {
      const newProcs: IncludedProcedure[] = matching.map(p => ({
        procedure_id: p.id,
        procedure_name: p.procedure_name,
        sessions: 1,
        price_per_session: p.base_price || 0,
        total: p.base_price || 0,
        session_frequency: 'weekly' as const,
      }));
      handleProceduresChange(newProcs);
    }
  };

  const handleOpenDialog = (pkg?: TreatmentPackage) => {
    if (pkg) {
      setEditingPackage(pkg);
      const parsedProcedures: IncludedProcedure[] = Array.isArray(pkg.included_procedures) ? pkg.included_procedures : [];
      setSelectedProcedures(parsedProcedures);
      setSellingPriceOverridden(pkg.mrp !== pkg.selling_price);
      const disc = pkg.mrp > 0 ? ((pkg.mrp - pkg.selling_price) / pkg.mrp * 100) : 0;
      setDiscountInput(disc > 0 ? disc.toFixed(1) : '0');
      setReminders(pkg.reminders_config || { pre_session: false, post_session: false, daily_care: false });

      // Find parent category
      const cat = treatmentCategories.find((c: any) => c.id === pkg.treatment_category_id);
      setSelectedCategoryParent(cat?.parent_id || cat?.id || '');

      setFormData({
        package_name: pkg.package_name,
        package_code: pkg.package_code || '',
        description: pkg.description || '',
        package_category: pkg.package_category,
        treatment_category_id: pkg.treatment_category_id || '',
        total_sessions: pkg.total_sessions,
        session_duration_minutes: pkg.session_duration_minutes,
        mrp: pkg.mrp,
        selling_price: pkg.selling_price,
        validity_days: pkg.validity_days,
        is_active: pkg.is_active,
      });
    } else {
      setEditingPackage(null);
      setSelectedProcedures([]);
      setSellingPriceOverridden(false);
      setDiscountInput('0');
      setSelectedCategoryParent('');
      setReminders({ pre_session: false, post_session: false, daily_care: false });
      setFormData({
        package_name: '',
        package_code: '',
        description: '',
        package_category: '',
        treatment_category_id: '',
        total_sessions: 0,
        session_duration_minutes: 30,
        mrp: 0,
        selling_price: 0,
        validity_days: 365,
        is_active: true,
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    const priceErr = validateNonNegativeAmounts([
      { label: 'MRP', value: formData.mrp },
      { label: 'Selling Price', value: formData.selling_price },
      { label: 'Discount', value: discountInput, maxPercent: true },
    ]);
    if (priceErr) {
      toast.error(priceErr);
      return;
    }
    if (!formData.package_name || !formData.total_sessions || !formData.selling_price || formData.selling_price <= 0) {
      toast.error('Please fill required fields with a positive selling price');
      return;
    }

    const selectedCat = treatmentCategories.find((c: any) => c.id === formData.treatment_category_id);

    setSaving(true);
    try {
      const packageData = {
        clinic_id: effectiveClinicId,
        doctor_id: user?.id,
        package_name: formData.package_name,
        package_code: formData.package_code || null,
        description: formData.description || null,
        package_category: selectedCat?.category_name || formData.package_category || 'General',
        treatment_category_id: formData.treatment_category_id || null,
        total_sessions: formData.total_sessions,
        session_duration_minutes: formData.session_duration_minutes,
        mrp: formData.mrp || formData.selling_price,
        selling_price: formData.selling_price,
        validity_days: formData.validity_days,
        is_active: formData.is_active,
        included_procedures: selectedProcedures,
        reminders_config: reminders,
      };

      if (editingPackage) {
        const { error } = await supabase
          .from('treatment_packages' as any)
          .update(packageData)
          .eq('id', editingPackage.id);
        if (error) throw error;
        toast.success('Package updated');
      } else {
        const { error } = await supabase
          .from('treatment_packages' as any)
          .insert(packageData);
        if (error) throw error;
        toast.success('Package created');
      }

      setIsDialogOpen(false);
      fetchPackages();
    } catch (error) {
      console.error('Error saving package:', error);
      toast.error('Failed to save package');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this package?')) return;

    try {
      const { error } = await supabase
        .from('treatment_packages' as any)
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success('Package deleted');
      fetchPackages();
    } catch (error) {
      console.error('Error deleting package:', error);
      toast.error('Failed to delete package');
    }
  };

  const handleToggleActive = async (id: string, nextActive: boolean) => {
    // Optimistic UI update
    setPackages(prev =>
      prev.map(p => (p.id === id ? { ...p, is_active: nextActive } : p))
    );

    try {
      const { error } = await supabase
        .from('treatment_packages' as any)
        .update({ is_active: nextActive })
        .eq('id', id);

      if (error) throw error;
      toast.success(nextActive ? 'Package activated' : 'Package deactivated');
    } catch (error: any) {
      console.error('Error toggling package active status:', error);
      // Revert on error
      setPackages(prev =>
        prev.map(p => (p.id === id ? { ...p, is_active: !nextActive } : p))
      );
      toast.error('Failed to update package status: ' + (error.message || 'Unknown error'));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* KAN-63: inline actions so "Create package" is visible even when embedded (e.g. Masters hub without a page header) */}
      <div
        className={
          embedded
            ? 'flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]'
            : 'flex flex-wrap items-center justify-end gap-2'
        }
      >
        {embedded && (
          <p className="text-xs text-stone-600">
            Configure multi-session procedure bundles, validity days, and package pricing.
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowBulkUpload(true)}
            className={embedded ? 'h-8 border-stone-200 bg-[#FCFCFB] text-slate-700 hover:bg-stone-100' : undefined}
          >
            <FileSpreadsheet className="h-4 w-4 mr-2" /> Bulk upload
          </Button>
          <Button
            size="sm"
            onClick={() => handleOpenDialog()}
            className={embedded ? 'h-8 bg-slate-900 text-white hover:bg-slate-800' : undefined}
          >
            <Plus className="h-4 w-4 mr-2" /> Create package
          </Button>
        </div>
      </div>
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingPackage ? 'Edit Package' : 'Create Package'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Package Name *</Label>
                <Input
                  value={formData.package_name}
                  onChange={(e) => setFormData({ ...formData, package_name: e.target.value })}
                  placeholder="e.g., Acne Treatment"
                />
              </div>
              <div className="space-y-2">
                <Label>Package Code</Label>
                <Input
                  value={formData.package_code}
                  onChange={(e) => setFormData({ ...formData, package_code: e.target.value })}
                  placeholder="e.g., PKG-ACNE-6"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Package description..."
                rows={2}
              />
            </div>

            {/* Category → Subcategory (from treatment_categories) */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select
                  value={selectedCategoryParent}
                  onValueChange={(v) => {
                    setSelectedCategoryParent(v);
                    setFormData(prev => ({ ...prev, treatment_category_id: '' }));
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {parentCategories.map((cat: any) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.category_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Subcategory</Label>
                <Select
                  value={formData.treatment_category_id}
                  onValueChange={handleSubcategoryChange}
                  disabled={!selectedCategoryParent}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={selectedCategoryParent ? 'Select subcategory' : 'Select category first'} />
                  </SelectTrigger>
                  <SelectContent>
                    {subcategories.map((cat: any) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.category_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formData.treatment_category_id && (
              <p className="text-xs text-muted-foreground">
                {filteredProcedures.length} procedures match this subcategory
              </p>
            )}

            {/* Procedure Selector Section */}
            <PackageProcedureSelector
              availableProcedures={filteredProcedures}
              selectedProcedures={selectedProcedures}
              onProceduresChange={handleProceduresChange}
              isLoading={proceduresLoading}
            />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Session Duration (mins)</Label>
                <Input
                  type="number"
                  min={15}
                  value={formData.session_duration_minutes}
                  onChange={(e) => setFormData({ ...formData, session_duration_minutes: parseInt(e.target.value) || 30 })}
                />
              </div>
              <div className="space-y-2">
                <Label>Validity (days)</Label>
                <Input
                  type="number"
                  min={30}
                  value={formData.validity_days}
                  onChange={(e) => setFormData({ ...formData, validity_days: parseInt(e.target.value) || 365 })}
                />
                {selectedProcedures.length > 0 && (
                  <p className="text-xs text-muted-foreground">Auto-suggested from session schedule</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Total Sessions</Label>
              <Input
                type="number"
                min={1}
                value={formData.total_sessions}
                onChange={(e) => setFormData({ ...formData, total_sessions: parseInt(e.target.value) || 1 })}
                className={selectedProcedures.length > 0 ? 'bg-muted' : ''}
                readOnly={selectedProcedures.length > 0}
              />
              {selectedProcedures.length > 0 && (
                <p className="text-xs text-muted-foreground">Auto-calculated from procedures</p>
              )}
            </div>

            {/* Pricing with Discount */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-2">
                <Label>MRP (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  value={formData.mrp}
                  onChange={(e) => setFormData({ ...formData, mrp: parseFloat(e.target.value) || 0 })}
                  className={selectedProcedures.length > 0 ? 'bg-muted' : ''}
                  readOnly={selectedProcedures.length > 0}
                />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1">
                  <Percent className="h-3 w-3" /> Discount
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={discountInput}
                  onChange={(e) => handleDiscountChange(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="space-y-2">
                <Label>Selling Price (₹) *</Label>
                <Input
                  type="number"
                  min={0}
                  value={formData.selling_price}
                  onChange={(e) => handleSellingPriceChange(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Savings</Label>
                <div className="h-10 flex items-center px-3 bg-muted rounded-md">
                  <span className="text-sm font-medium text-scoring-excellent">
                    ₹{Math.max(formData.mrp - formData.selling_price, 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Reminders Section */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-sm font-semibold">
                <Bell className="h-3.5 w-3.5" /> Session Reminders
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <label className="flex items-center gap-2 p-2 border rounded-md cursor-pointer hover:bg-muted/50">
                  <Checkbox
                    checked={reminders.pre_session}
                    onCheckedChange={(c) => setReminders(r => ({ ...r, pre_session: !!c }))}
                  />
                  <div>
                    <span className="text-xs font-medium">Pre-session</span>
                    <p className="text-[10px] text-muted-foreground">1 day before</p>
                  </div>
                </label>
                <label className="flex items-center gap-2 p-2 border rounded-md cursor-pointer hover:bg-muted/50">
                  <Checkbox
                    checked={reminders.post_session}
                    onCheckedChange={(c) => setReminders(r => ({ ...r, post_session: !!c }))}
                  />
                  <div>
                    <span className="text-xs font-medium">Post-session</span>
                    <p className="text-[10px] text-muted-foreground">After each</p>
                  </div>
                </label>
                <label className="flex items-center gap-2 p-2 border rounded-md cursor-pointer hover:bg-muted/50">
                  <Checkbox
                    checked={reminders.daily_care}
                    onCheckedChange={(c) => setReminders(r => ({ ...r, daily_care: !!c }))}
                  />
                  <div>
                    <span className="text-xs font-medium">Daily care</span>
                    <p className="text-[10px] text-muted-foreground">Between sessions</p>
                  </div>
                </label>
              </div>
              <p className="text-[10px] text-muted-foreground">AI-powered WhatsApp reminders will be used when available</p>
            </div>

            <div className="flex items-center gap-2">
              <Switch
                checked={formData.is_active}
                onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
              />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingPackage ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {packages.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Packages Yet</h3>
            <p className="text-muted-foreground mb-4">Create treatment packages to offer session-based pricing</p>
            <Button onClick={() => handleOpenDialog()}>
              <Plus className="mr-2 h-4 w-4" />
              Create First Package
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg) => (
            <Card key={pkg.id} className={!pkg.is_active ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{pkg.package_name}</CardTitle>
                    {pkg.package_code && (
                      <CardDescription>{pkg.package_code}</CardDescription>
                    )}
                  </div>
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <Badge
                      variant={pkg.is_active ? 'default' : 'secondary'}
                      className="cursor-pointer select-none text-xs"
                      onClick={() => handleToggleActive(pkg.id, !pkg.is_active)}
                    >
                      {pkg.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                    <Switch
                      checked={pkg.is_active}
                      onCheckedChange={(checked) => handleToggleActive(pkg.id, checked)}
                      aria-label={`Toggle ${pkg.package_name} active status`}
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {pkg.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">{pkg.description}</p>
                  )}

                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1">
                      <Package className="h-4 w-4 text-muted-foreground" />
                      <span>{pkg.total_sessions} Sessions</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span>{pkg.session_duration_minutes} min</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Valid for {pkg.validity_days} days</span>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-bold">₹{pkg.selling_price.toLocaleString()}</span>
                    {pkg.mrp > pkg.selling_price && (
                      <>
                        <span className="text-sm text-muted-foreground line-through">₹{pkg.mrp.toLocaleString()}</span>
                        <Badge variant="secondary" className="text-scoring-excellent">
                          {pkg.discount_percent.toFixed(0)}% OFF
                        </Badge>
                      </>
                    )}
                  </div>

                  {Array.isArray(pkg.included_procedures) && pkg.included_procedures.length > 0 ? (
                    <div className="space-y-1">
                      <span className="text-xs font-medium text-muted-foreground">Procedures:</span>
                      {pkg.included_procedures.slice(0, 3).map((proc: any, i: number) => (
                        <div key={i} className="flex justify-between text-xs">
                          <span className="truncate">{proc.procedure_name}</span>
                          <span className="text-muted-foreground">
                            {proc.sessions}x {proc.session_frequency ? `(${proc.session_frequency})` : ''} ₹{(proc.price_per_session || 0).toLocaleString()}
                          </span>
                        </div>
                      ))}
                      {pkg.included_procedures.length > 3 && (
                        <span className="text-xs text-muted-foreground">+{pkg.included_procedures.length - 3} more</span>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenDialog(pkg)}
                      className="w-full text-left text-xs px-2 py-1.5 rounded-md bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
                    >
                      No procedures linked — sold as flat bundle. Tap to add procedures.
                    </button>
                  )}

                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="default"
                      size="sm"
                      className="flex-1"
                      disabled={!pkg.is_active}
                      title={!pkg.is_active ? 'Cannot sell an inactive package. Activate it first.' : 'Sell this package'}
                      onClick={() => {
                        if (!pkg.is_active) {
                          toast.error('Cannot sell an inactive package. Please activate it first.');
                          return;
                        }
                        setSellPackageId(pkg.id);
                        setSellDialogOpen(true);
                      }}
                    >
                      <ShoppingCart className="mr-1 h-3 w-3" />
                      Sell
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleOpenDialog(pkg)}>
                      <Edit className="mr-1 h-3 w-3" />
                      Edit
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleDelete(pkg.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <SellPackageDialog
        open={sellDialogOpen}
        onOpenChange={setSellDialogOpen}
        clinicId={effectiveClinicId || ''}
        doctorId={user?.id || ''}
        preselectedPackageId={sellPackageId}
        onSuccess={fetchPackages}
      />

      <BulkUploadDialog
        open={showBulkUpload}
        onClose={() => setShowBulkUpload(false)}
        entityType="package"
        clinicId={effectiveClinicId || undefined}
        onComplete={() => { setShowBulkUpload(false); fetchPackages(); }}
        templateColumns={bulkTemplateColumns}
        validateRow={validatePackageRow}
        importData={importPackageData}
      />
    </div>
  );
}
