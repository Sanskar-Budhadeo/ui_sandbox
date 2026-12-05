import { useState, useEffect } from 'react';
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
import { Package, Plus, Edit, Trash2, Loader2, Clock, Calendar, ShoppingCart, ExternalLink, MapPin, Tag, Bell, Percent } from 'lucide-react';
import { useHeaderActionsSafe } from '@/hooks/useHeaderActionsSafe';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { PackageProcedureSelector, type IncludedProcedure, calculateSuggestedValidity } from '@/shared/components/packages/PackageProcedureSelector';
import type { ClinicProcedure } from '@/hooks/useProcedures';
import { SellPackageDialog } from '@/shared/components/packages/SellPackageDialog';
import { BranchSelect } from '@/clinic-admin/components/BranchSelect';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ServiceGroupBuilder, type ServiceGroup } from '@/clinic-admin/components/packages/ServiceGroupBuilder';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';

interface TreatmentPackage {
  id: string;
  package_name: string;
  package_code: string | null;
  description: string | null;
  package_category: string;
  treatment_category_id: string | null;
  service_area_id: string | null;
  total_sessions: number;
  session_duration_minutes: number;
  mrp: number;
  selling_price: number;
  discount_percent: number;
  validity_days: number;
  is_active: boolean;
  included_procedures?: any;
  reminders_config?: any;
  link_type?: string | null;
  link_id?: string | null;
  tax_enabled?: boolean;
  tax_phase?: string | null;
  tax_mode?: string | null;
  tax_type?: string | null;
  group_mode?: string;
  service_groups?: any;
}

export default function ClinicAdminPackages() {
  const { user } = useAuth();
  const { clinicId } = useClinicAdminAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [packages, setPackages] = useState<TreatmentPackage[]>([]);
  const [availableProcedures, setAvailableProcedures] = useState<ClinicProcedure[]>([]);
  const [proceduresLoading, setProceduresLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<TreatmentPackage | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedProcedures, setSelectedProcedures] = useState<IncludedProcedure[]>([]);
  const [sellingPriceOverridden, setSellingPriceOverridden] = useState(false);
  const [sellDialogOpen, setSellDialogOpen] = useState(false);
  const [sellPackageId, setSellPackageId] = useState<string | undefined>();
  const [discountInput, setDiscountInput] = useState('0');
  const [selectedCategoryParent, setSelectedCategoryParent] = useState('');
  const [serviceGroups, setServiceGroups] = useState<ServiceGroup[]>([]);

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
    service_area_id: '',
    total_sessions: 0,
    session_duration_minutes: 30,
    mrp: 0,
    selling_price: 0,
    validity_days: 365,
    is_active: true,
    link_type: '' as '' | 'membership' | 'prepaid_voucher',
    link_id: '',
    tax_enabled: false,
    tax_phase: 'on_sell' as 'on_sell' | 'on_redeem',
    tax_mode: 'exclusive' as 'inclusive' | 'exclusive',
    tax_type: '',
    group_mode: 'services' as 'services' | 'service_group',
  });

  const { setActions, clearActions } = useHeaderActionsSafe();

  // Fetch treatment categories
  const { data: treatmentCategories = [] } = useQuery({
    queryKey: ['treatment-categories-flat', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('treatment_categories')
        .select('*')
        .eq('is_active', true).or(`clinic_id.eq.${clinicId},clinic_id.is.null`)
        .order('level')
        .order('display_order');
      if (error) throw error;
      return data || [];
    },
  });

  const parentCategories = treatmentCategories.filter((c: any) => c.level === 1);
  const subcategories = treatmentCategories.filter((c: any) => c.parent_id === selectedCategoryParent && c.level === 2);

  const { data: memberships = [] } = useQuery({
    queryKey: ['membership-programs-lite', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('membership_programs').select('id,name').eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000');
      return (data as any[]) || [];
    },
  });

  const { data: voucherTemplates = [] } = useQuery({
    queryKey: ['voucher-templates-lite', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data } = await supabase.from('voucher_templates' as any).select('id,name').eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000');
      return (data as any[]) || [];
    },
  });

  // Fetch service areas
  const { data: serviceAreas = [] } = useQuery({
    queryKey: ['service-areas'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('service_areas' as any)
        .select('*')
        .order('display_order');
      if (error) throw error;
      return (data as any[]) || [];
    },
  });

  useEffect(() => {
    setActions(
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => navigate('/clinic-admin/master/treatment-categories')}>
          <Tag className="mr-1 h-3 w-3" /> Categories
        </Button>
        <Button size="sm" variant="outline" onClick={() => navigate('/clinic-admin/master/service-areas')}>
          <MapPin className="mr-1 h-3 w-3" /> Service Areas
        </Button>
        <Button size="sm" onClick={() => handleOpenDialog()}>
          <Plus className="mr-2 h-4 w-4" />
          Add Package
        </Button>
      </div>
    );
    return () => clearActions();
  }, []);

  // Fetch clinic procedures
  useEffect(() => {
    if (!clinicId) return;
    const fetchClinicProcedures = async () => {
      setProceduresLoading(true);
      try {
        const { data: doctors, error: docErr } = await supabase
          .from('doctor_profiles')
          .select('user_id')
          .eq('clinic_id', clinicId);
        if (docErr) throw docErr;
        const doctorIds = doctors?.map(d => d.user_id) || [];
        if (doctorIds.length === 0) { setAvailableProcedures([]); return; }

        const { data, error } = await supabase
          .from('clinic_procedures')
          .select('*')
          .eq('clinic_id', clinicId)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setAvailableProcedures((data as ClinicProcedure[]) || []);
      } catch (error) {
        console.error('Error fetching clinic procedures:', error);
      } finally {
        setProceduresLoading(false);
      }
    };
    fetchClinicProcedures();
  }, [clinicId]);

  useEffect(() => {
    if (clinicId) fetchPackages();
  }, [clinicId]);

  const fetchPackages = async () => {
    if (!clinicId) return;
    try {
      const { data, error } = await supabase
        .from('treatment_packages' as any)
        .select('*')
        .eq('clinic_id', clinicId)
        .order('display_order', { ascending: true });
      if (error) throw error;
      setPackages((data as unknown as TreatmentPackage[]) || []);
    } catch (error) {
      console.error('Error fetching packages:', error);
    } finally {
      setLoading(false);
    }
  };

  // Filter procedures based on selected category/service area
  const filteredProcedures = availableProcedures.filter(p => {
    if (formData.treatment_category_id && (p as any).treatment_category_id !== formData.treatment_category_id) return false;
    if (formData.service_area_id && (p as any).service_area_id !== formData.service_area_id) return false;
    return true;
  });

  // GST slab linked from the Procedure Master (largest share by value wins)
  const linkedGstSlab = (() => {
    const weight: Record<number, number> = {};
    selectedProcedures.forEach((sp: any) => {
      const m = availableProcedures.find((p: any) => p.id === sp.procedure_id) as any;
      const pct = Number(m?.gst_percent || 0);
      if (pct > 0) weight[pct] = (weight[pct] || 0) + Number(sp.total || 0);
    });
    const best = Object.entries(weight).sort((a, b) => b[1] - a[1])[0];
    return best ? Number(best[0]) : 0;
  })();

  useEffect(() => {
    if (linkedGstSlab > 0) {
      setFormData(prev => prev.tax_type === `GST_${linkedGstSlab}` && prev.tax_enabled
        ? prev
        : { ...prev, tax_enabled: true, tax_type: `GST_${linkedGstSlab}` });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkedGstSlab]);

  const previewPct = formData.tax_enabled && formData.tax_phase === 'on_sell'
    ? Number(String(formData.tax_type || '').replace(/\D/g, '')) || 0 : 0;
  const previewPrice = Number(formData.selling_price || 0);
  const previewTax = previewPct <= 0 ? 0 : formData.tax_mode === 'inclusive'
    ? previewPrice - previewPrice / (1 + previewPct / 100)
    : (previewPrice * previewPct) / 100;
  const previewBase = formData.tax_mode === 'inclusive' ? previewPrice - previewTax : previewPrice;
  const inr = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;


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
  const handleSubcategoryChange = (subcatId: string) => {
    setFormData(prev => ({ ...prev, treatment_category_id: subcatId, package_category: treatmentCategories.find((c: any) => c.id === subcatId)?.category_name || '' }));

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

      const cat = treatmentCategories.find((c: any) => c.id === pkg.treatment_category_id);
      setSelectedCategoryParent(cat?.parent_id || cat?.id || '');

      setServiceGroups(Array.isArray(pkg.service_groups) ? pkg.service_groups : []);
      setFormData({
        package_name: pkg.package_name,
        package_code: pkg.package_code || '',
        description: pkg.description || '',
        package_category: pkg.package_category,
        treatment_category_id: pkg.treatment_category_id || '',
        service_area_id: pkg.service_area_id || '',
        total_sessions: pkg.total_sessions,
        session_duration_minutes: pkg.session_duration_minutes,
        mrp: pkg.mrp,
        selling_price: pkg.selling_price,
        validity_days: pkg.validity_days,
        is_active: pkg.is_active,
        link_type: (pkg.link_type as any) || '',
        link_id: pkg.link_id || '',
        tax_enabled: !!pkg.tax_enabled,
        tax_phase: (pkg.tax_phase as any) || 'on_sell',
        tax_mode: (pkg.tax_mode as any) || 'exclusive',
        tax_type: pkg.tax_type || '',
        group_mode: (pkg.group_mode as any) || 'services',
      });
    } else {
      setEditingPackage(null);
      setSelectedProcedures([]);
      setSellingPriceOverridden(false);
      setDiscountInput('0');
      setSelectedCategoryParent('');
      setReminders({ pre_session: false, post_session: false, daily_care: false });
      setServiceGroups([]);
      setFormData({
        package_name: '',
        package_code: '',
        description: '',
        package_category: '',
        treatment_category_id: '',
        service_area_id: '',
        total_sessions: 0,
        session_duration_minutes: 30,
        mrp: 0,
        selling_price: 0,
        validity_days: 365,
        is_active: true,
        link_type: '',
        link_id: '',
        tax_enabled: false,
        tax_phase: 'on_sell',
        tax_mode: 'exclusive',
        tax_type: '',
        group_mode: 'services',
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
    if (!formData.package_name || !formData.selling_price || formData.selling_price <= 0) {
      toast.error('Please fill required fields with a positive selling price');
      return;
    }
    if (formData.group_mode === 'services' && !formData.total_sessions) {
      toast.error('Please add procedures or set total sessions');
      return;
    }

    const selectedCat = treatmentCategories.find((c: any) => c.id === formData.treatment_category_id);
    const isGroupMode = formData.group_mode === 'service_group';
    const derivedSessions = isGroupMode
      ? serviceGroups.filter(g => g.type === 'count').reduce((s, g) => s + (g.value || 0), 0) || 1
      : formData.total_sessions;

    setSaving(true);
    try {
      const packageData: any = {
        clinic_id: clinicId,
        doctor_id: user?.id,
        package_name: formData.package_name,
        package_code: formData.package_code || null,
        description: formData.description || null,
        package_category: selectedCat?.category_name || formData.package_category || 'General',
        treatment_category_id: formData.treatment_category_id || null,
        service_area_id: formData.service_area_id || null,
        total_sessions: derivedSessions,
        session_duration_minutes: formData.session_duration_minutes,
        mrp: formData.mrp || formData.selling_price,
        selling_price: formData.selling_price,
        validity_days: formData.validity_days,
        is_active: formData.is_active,
        included_procedures: isGroupMode ? [] : selectedProcedures,
        reminders_config: reminders,
        link_type: formData.link_type || null,
        link_id: formData.link_type && formData.link_id ? formData.link_id : null,
        tax_enabled: !!formData.tax_enabled,
        tax_phase: formData.tax_enabled ? formData.tax_phase : null,
        tax_mode: formData.tax_enabled && formData.tax_phase === 'on_sell' ? formData.tax_mode : null,
        tax_type: formData.tax_enabled ? (formData.tax_type || null) : null,
        group_mode: formData.group_mode,
        service_groups: isGroupMode ? serviceGroups : [],
      };

      if (editingPackage) {
        const { error } = await supabase
          .from('treatment_packages' as any)
          .update(packageData)
          .eq('id', editingPackage.id).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000');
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
      toast.error('Failed to save package: ' + ((error as any)?.message || 'unknown error'));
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
        .eq('id', id).eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000');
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
        .eq('id', id)
        .eq('clinic_id', clinicId || '00000000-0000-0000-0000-000000000000');

      if (error) throw error;
      toast.success(nextActive ? 'Package activated' : 'Package deactivated');
    } catch (error: any) {
      console.error('Error toggling package active status:', error);
      setPackages(prev =>
        prev.map(p => (p.id === id ? { ...p, is_active: !nextActive } : p))
      );
      toast.error('Failed to update package status: ' + (error.message || 'Unknown error'));
    }
  };

  const getCategoryName = (id: string | null) => treatmentCategories.find((c: any) => c.id === id)?.category_name;
  const getServiceAreaName = (id: string | null) => serviceAreas.find((a: any) => a.id === id)?.area_name;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-sm text-muted-foreground">Bundle procedures into sellable packages with sessions, validity and pricing.</p>
        <div className="flex items-center gap-2">
          <BranchSelect value={selectedBranchId} onChange={setSelectedBranchId} />
          <Button size="sm" onClick={() => handleOpenDialog()}>
            <Plus className="mr-2 h-4 w-4" /> New Package
          </Button>
        </div>
      </div>
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <DialogTitle>{editingPackage ? 'Edit Package' : 'Create Package'}</DialogTitle>
            <AiGenerateButton
              masterType="treatment_package"
              placeholder="e.g. 6-session hydra-facial with peel and LED"
              buttonLabel="Generate Package with AI"
              onGenerated={(data) => {
                setFormData(prev => ({
                  ...prev,
                  package_name: data.package_name || prev.package_name,
                  description: data.description || prev.description,
                  total_sessions: Number(data.sessions) || prev.total_sessions,
                  mrp: Number(data.mrp) || prev.mrp,
                  selling_price: Number(data.selling_price) || Math.round((Number(data.mrp) || prev.mrp) * (1 - (Number(data.discount_percent) || 0) / 100)),
                  validity_days: Number(data.validity_days) || prev.validity_days,
                }));
                if (data.discount_percent) {
                  setDiscountInput(String(data.discount_percent));
                }
              }}
            />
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

            {/* Category → Subcategory */}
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

            <div className="space-y-2">
              <Label>Service Area (Zone)</Label>
              <Select
                value={formData.service_area_id}
                onValueChange={(value) => setFormData({ ...formData, service_area_id: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select area" />
                </SelectTrigger>
                <SelectContent>
                  {serviceAreas.map((area: any) => (
                    <SelectItem key={area.id} value={area.id}>
                      {area.area_name} ({area.body_region})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {(formData.treatment_category_id || formData.service_area_id) && (
              <p className="text-xs text-muted-foreground">
                Procedures filtered by {formData.treatment_category_id ? 'subcategory' : ''}{formData.treatment_category_id && formData.service_area_id ? ' & ' : ''}{formData.service_area_id ? 'service area' : ''}
                {' · '}{filteredProcedures.length} matching
              </p>
            )}

            {/* Category: Services vs Service Group */}
            <div className="space-y-2 rounded-lg border p-3">
              <Label className="text-sm font-semibold">Select Category</Label>
              <RadioGroup
                className="flex gap-6"
                value={formData.group_mode}
                onValueChange={(v) => setFormData({ ...formData, group_mode: v as any })}
              >
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="services" id="cat-services" />
                  <Label htmlFor="cat-services" className="cursor-pointer">Services</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="service_group" id="cat-service-group" />
                  <Label htmlFor="cat-service-group" className="cursor-pointer">Service Group (Count / Time / Money)</Label>
                </div>
              </RadioGroup>

              {formData.group_mode === 'services' ? (
                <PackageProcedureSelector
                  availableProcedures={formData.treatment_category_id || formData.service_area_id ? filteredProcedures : availableProcedures}
                  selectedProcedures={selectedProcedures}
                  onProceduresChange={handleProceduresChange}
                  isLoading={proceduresLoading}
                />
              ) : (
                <ServiceGroupBuilder
                  procedures={availableProcedures as any}
                  groups={serviceGroups}
                  onChange={setServiceGroups}
                />
              )}
            </div>

            {/* Connect With */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Connect With</Label>
                <Select
                  value={formData.link_type || 'none'}
                  onValueChange={(v) => setFormData({ ...formData, link_type: v === 'none' ? '' : (v as any), link_id: '' })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    <SelectItem value="membership">Membership</SelectItem>
                    <SelectItem value="prepaid_voucher">Prepaid / Voucher</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Select</Label>
                <Select
                  value={formData.link_id}
                  onValueChange={(v) => setFormData({ ...formData, link_id: v })}
                  disabled={!formData.link_type}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={formData.link_type ? 'Choose...' : 'Select link type first'} />
                  </SelectTrigger>
                  <SelectContent>
                    {(formData.link_type === 'membership' ? memberships : formData.link_type === 'prepaid_voucher' ? voucherTemplates : []).map((o: any) => (
                      <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Apply Tax */}
            <div className="rounded-lg border p-3 space-y-3">
              <div className="flex items-center gap-3">
                <Checkbox
                  id="pkg_tax_enabled"
                  checked={!!formData.tax_enabled}
                  onCheckedChange={(c) => setFormData({ ...formData, tax_enabled: !!c })}
                />
                <Label htmlFor="pkg_tax_enabled" className="cursor-pointer font-medium">Apply Tax</Label>
              </div>
              {formData.tax_enabled && (
                <div className="space-y-3 pl-7">
                  <div>
                    <Label className="text-xs">When?</Label>
                    <RadioGroup
                      className="flex gap-6 mt-1"
                      value={formData.tax_phase}
                      onValueChange={(v) => setFormData({ ...formData, tax_phase: v as any })}
                    >
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="on_sell" id="pkg_on_sell" />
                        <Label htmlFor="pkg_on_sell" className="cursor-pointer">On Sell</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <RadioGroupItem value="on_redeem" id="pkg_on_redeem" />
                        <Label htmlFor="pkg_on_redeem" className="cursor-pointer">On Redeem</Label>
                      </div>
                    </RadioGroup>
                  </div>
                  {formData.tax_phase === 'on_sell' && (
                    <div>
                      <Label className="text-xs">Pricing</Label>
                      <RadioGroup
                        className="flex gap-6 mt-1"
                        value={formData.tax_mode}
                        onValueChange={(v) => setFormData({ ...formData, tax_mode: v as any })}
                      >
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="inclusive" id="pkg_inc" />
                          <Label htmlFor="pkg_inc" className="cursor-pointer">Tax Inclusive</Label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="exclusive" id="pkg_exc" />
                          <Label htmlFor="pkg_exc" className="cursor-pointer">Tax Exclusive</Label>
                        </div>
                      </RadioGroup>
                    </div>
                  )}
                  <div className="space-y-1 max-w-xs">
                    <Label className="text-xs">Tax Type</Label>
                    <Select value={formData.tax_type} onValueChange={(v) => setFormData({ ...formData, tax_type: v })}>
                      <SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GST_5">GST 5%</SelectItem>
                        <SelectItem value="GST_12">GST 12%</SelectItem>
                        <SelectItem value="GST_18">GST 18%</SelectItem>
                        <SelectItem value="GST_28">GST 28%</SelectItem>
                      </SelectContent>
                    </Select>
                    {linkedGstSlab > 0 && (
                      <p className="text-xs text-muted-foreground">Linked from Procedure Master: GST {linkedGstSlab}%</p>
                    )}
                  </div>
                  {previewPrice > 0 && (
                    <div className="rounded-md bg-muted p-2 text-xs space-y-1">
                      {previewPct > 0 ? (
                        <>
                          <div className="flex justify-between"><span>Taxable value</span><span>{inr(previewBase)}</span></div>
                          <div className="flex justify-between"><span>CGST {previewPct / 2}%</span><span>{inr(previewTax / 2)}</span></div>
                          <div className="flex justify-between"><span>SGST {previewPct / 2}%</span><span>{inr(previewTax / 2)}</span></div>
                          <div className="flex justify-between font-medium border-t border-border pt-1"><span>Patient pays</span><span>{inr(previewBase + previewTax)}</span></div>
                        </>
                      ) : (
                        <div className="text-muted-foreground">
                          {formData.tax_phase === 'on_redeem' ? 'No GST at sale — tax is charged on each redemption.' : 'Choose a tax type to see the breakdown.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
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
              <div className="space-y-2">
                <Label>Session Duration (mins)</Label>
                <Input
                  type="number"
                  min={15}
                  value={formData.session_duration_minutes}
                  onChange={(e) => setFormData({ ...formData, session_duration_minutes: parseInt(e.target.value) || 30 })}
                />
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
                <div className="flex flex-wrap gap-1 mt-1">
                  {pkg.treatment_category_id && (
                    <Badge variant="outline" className="text-xs cursor-pointer hover:bg-accent"
                      onClick={() => navigate('/clinic-admin/master/treatment-categories')}>
                      <Tag className="h-3 w-3 mr-1" />
                      {getCategoryName(pkg.treatment_category_id) || 'Category'}
                    </Badge>
                  )}
                  {pkg.service_area_id && (
                    <Badge variant="outline" className="text-xs cursor-pointer hover:bg-accent"
                      onClick={() => navigate('/clinic-admin/master/service-areas')}>
                      <MapPin className="h-3 w-3 mr-1" />
                      {getServiceAreaName(pkg.service_area_id) || 'Area'}
                    </Badge>
                  )}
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
                      <ShoppingCart className="mr-1 h-3 w-3" /> Sell
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleOpenDialog(pkg)}>
                      <Edit className="mr-1 h-3 w-3" /> Edit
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
        clinicId={clinicId || ''}
        doctorId={user?.id || ''}
        preselectedPackageId={sellPackageId}
        onSuccess={fetchPackages}
      />
    </div>
  );
}
