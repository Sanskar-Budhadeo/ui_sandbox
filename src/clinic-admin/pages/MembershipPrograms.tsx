import React, { useState, useEffect } from 'react';
import { appointmentRef } from '@/lib/displayRef';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { Crown, Plus, Users, Edit, Trash2, Percent, Upload, Smartphone, CreditCard } from 'lucide-react';
import { AiGenerateButton } from '@/components/ui/AiGenerateButton';
import { BulkUploadDialog, ColumnMapping, ValidationResult } from '@/components/bulk-upload';
import { DigitalPassModal, DigitalPassData } from '@/shared/components/wallet/DigitalPassModal';
import { SubscriptionAutopayDialog } from '@/shared/components/memberships/SubscriptionAutopayDialog';
import { useQuery } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { MembershipApplicabilityBuilder } from '../components/memberships/MembershipApplicabilityBuilder';
import type { ApplicabilityItem, MembershipKind } from '@/components/billing/core/membershipRules';

interface MembershipProgram {
  id: string;
  program_name: string;
  description: string | null;
  membership_fee: number;
  validity_months: number;
  discount_percent: number;
  applicable_categories: string[];
  max_discount_amount: number | null;
  is_active: boolean;
  created_at: string;
}

interface PatientMembership {
  id: string;
  patient_id: string;
  program_id: string;
  start_date: string;
  end_date: string;
  status: string;
  patient: { full_name: string; phone: string };
}

export const MembershipPrograms = () => {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const [programs, setPrograms] = useState<MembershipProgram[]>([]);
  const [members, setMembers] = useState<PatientMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState<MembershipProgram | null>(null);
  const [selectedProgram, setSelectedProgram] = useState<string | null>(null);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [selectedPassData, setSelectedPassData] = useState<DigitalPassData | null>(null);
  const [autopayOpen, setAutopayOpen] = useState(false);

  const openDigitalPass = (program: MembershipProgram) => {
    setSelectedPassData({
      tierName: program.program_name,
      patientName: 'Kavita Sharma (Sample Member)',
      memberId: 'MED-SAMPLE',
      validUntil: '31 Dec 2026',
      discountPercent: program.discount_percent || 15,
      clinicName: 'Aurora Aesthetics',
      benefits: [
        `${program.discount_percent}% off all procedure visits`,
        'Priority Saturday appointment bookings',
        'Complimentary quarterly skin barrier review',
      ],
    });
    setPassModalOpen(true);
  };

  // Fetch categories from procedure_categories table
  const { data: categories = [] } = useQuery({
    queryKey: ['procedure-categories-membership'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_categories')
        .select('category_code, category_name')
        .eq('is_active', true)
        .order('display_order');
      if (error) throw error;
      return data.map(c => c.category_code);
    },
  });

  // Fallback categories if none loaded
  const CATEGORIES = categories.length > 0 
    ? categories 
    : ['skin', 'hair', 'body', 'laser', 'consultation', 'procedure'];

  // Form state
  const [formData, setFormData] = useState({
    program_name: '',
    description: '',
    membership_fee: '',
    validity_months: '12',
    discount_percent: '',
    applicable_categories: [] as string[],
    max_discount_amount: '',
    is_active: true,
    // Extended fields
    weekday_discount_percent: '',
    weekend_discount_percent: '',
    initial_points: '',
    point_percent: '',
    point_value: '1',
    point_duration_days: '365',
    applies_to: [] as MembershipKind[],
    discount_type: 'percent' as 'percent' | 'flat',
    min_bill_amount: '',
    benefit_interval_days: '',
    link_type: '' as '' | 'package' | 'prepaid' | 'voucher',
    link_id: '' as string,
    tax_inclusive: true,
    applicability_items: [] as ApplicabilityItem[],
  });

  // Load linked-entity options
  const { data: packages = [] } = useQuery({
    queryKey: ['memb-link-packages', clinicId],
    enabled: !!clinicId && formData.link_type === 'package',
    queryFn: async () => {
      const { data } = await supabase
        .from('treatment_packages' as any).select('id, package_name').eq('clinic_id', clinicId!).limit(500);
      return (data || []) as any[];
    },
  });
  const { data: vouchers = [] } = useQuery({
    queryKey: ['memb-link-vouchers', clinicId, formData.link_type],
    enabled: !!clinicId && (formData.link_type === 'prepaid' || formData.link_type === 'voucher'),
    queryFn: async () => {
      const { data } = await supabase
        .from('voucher_templates' as any).select('id, name, voucher_type')
        .eq('clinic_id', clinicId!)
        .eq('voucher_type', formData.link_type)
        .limit(500);
      return (data || []) as any[];
    },
  });

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <Button 
          variant="outline"
          className="border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 gap-1.5"
          onClick={() => setAutopayOpen(true)}
        >
          <CreditCard className="h-4 w-4" />
          <span>Autopay Subscriptions</span>
        </Button>
        <Button variant="outline" onClick={() => setShowBulkUpload(true)}>
          <Upload className="h-4 w-4 mr-2" />Bulk Upload
        </Button>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          Create Program
        </Button>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  useEffect(() => {
    if (clinicId) {
      fetchPrograms();
    }
  }, [clinicId]);

  useEffect(() => {
    if (selectedProgram) {
      fetchMembers(selectedProgram);
    }
  }, [selectedProgram]);

  const fetchPrograms = async () => {
    const { data, error } = await supabase
      .from('membership_programs')
      .select('*')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: false });

    if (error) {
      toast.error('Error fetching membership programs');
    } else {
      setPrograms(data || []);
    }
    setLoading(false);
  };

  const fetchMembers = async (programId: string) => {
    const { data, error } = await supabase
      .from('patient_memberships')
      .select(`
        *,
        patient:profiles!patient_memberships_patient_id_fkey(full_name, phone)
      `)
      .eq('program_id', programId)
      .eq('status', 'active');

    if (!error) {
      setMembers(data || []);
    }
  };

  const resetForm = () => {
    setFormData({
      program_name: '',
      description: '',
      membership_fee: '',
      validity_months: '12',
      discount_percent: '',
      applicable_categories: [],
      max_discount_amount: '',
      is_active: true,
      weekday_discount_percent: '',
      weekend_discount_percent: '',
      initial_points: '',
      point_percent: '',
      point_value: '1',
      point_duration_days: '365',
      applies_to: [],
      discount_type: 'percent',
      min_bill_amount: '',
      benefit_interval_days: '',
      link_type: '',
      link_id: '',
      tax_inclusive: true,
      applicability_items: [],
    });
    setEditingProgram(null);
  };

  const openEditDialog = (program: any) => {
    setEditingProgram(program);
    setFormData({
      program_name: program.program_name,
      description: program.description || '',
      membership_fee: program.membership_fee.toString(),
      validity_months: program.validity_months.toString(),
      discount_percent: program.discount_percent?.toString() || '',
      applicable_categories: program.applicable_categories || [],
      max_discount_amount: program.max_discount_amount?.toString() || '',
      is_active: program.is_active,
      weekday_discount_percent: program.weekday_discount_percent?.toString() || '',
      weekend_discount_percent: program.weekend_discount_percent?.toString() || '',
      initial_points: program.initial_points?.toString() || '',
      point_percent: program.point_percent?.toString() || '',
      point_value: program.point_value?.toString() || '1',
      point_duration_days: program.point_duration_days?.toString() || '365',
      applies_to: (program.applies_to || []) as MembershipKind[],
      discount_type: program.discount_type || 'percent',
      min_bill_amount: program.min_bill_amount?.toString() || '',
      benefit_interval_days: program.benefit_interval_days?.toString() || '',
      link_type: program.link_type || '',
      link_id: program.link_id || '',
      tax_inclusive: program.tax_inclusive ?? true,
      applicability_items: Array.isArray(program.applicability_items) ? program.applicability_items : [],
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicId) return;

    const payload: any = {
      clinic_id: clinicId,
      program_name: formData.program_name,
      description: formData.description || null,
      membership_fee: parseFloat(formData.membership_fee) || 0,
      validity_months: parseInt(formData.validity_months) || 12,
      discount_percent: parseFloat(formData.discount_percent) || 0,
      applicable_categories: formData.applicable_categories,
      max_discount_amount: formData.max_discount_amount ? parseFloat(formData.max_discount_amount) : null,
      is_active: formData.is_active,
      weekday_discount_percent: parseFloat(formData.weekday_discount_percent) || 0,
      weekend_discount_percent: parseFloat(formData.weekend_discount_percent) || 0,
      initial_points: parseFloat(formData.initial_points) || 0,
      point_percent: parseFloat(formData.point_percent) || 0,
      point_value: parseFloat(formData.point_value) || 1,
      point_duration_days: parseInt(formData.point_duration_days) || 365,
      applies_to: formData.applies_to,
      discount_type: formData.discount_type,
      min_bill_amount: parseFloat(formData.min_bill_amount) || 0,
      benefit_interval_days: formData.benefit_interval_days ? parseInt(formData.benefit_interval_days) : null,
      link_type: formData.link_type || null,
      link_id: formData.link_type ? (formData.link_id || null) : null,
      tax_inclusive: formData.tax_inclusive,
      applicability_items: formData.applicability_items,
    };

    try {
      if (editingProgram) {
        const { error } = await supabase
          .from('membership_programs')
          .update(payload)
          .eq('id', editingProgram.id);

        if (error) throw error;
        toast.success('Program updated successfully');
      } else {
        const { error } = await supabase
          .from('membership_programs')
          .insert(payload);

        if (error) throw error;
        toast.success('Program created successfully');
      }

      setDialogOpen(false);
      resetForm();
      fetchPrograms();
    } catch (error) {
      console.error('Error saving program:', error);
      toast.error('Failed to save program');
    }
  };

  const toggleCategory = (category: string) => {
    setFormData((prev) => ({
      ...prev,
      applicable_categories: prev.applicable_categories.includes(category)
        ? prev.applicable_categories.filter((c) => c !== category)
        : [...prev.applicable_categories, category]
    }));
  };

  const deleteProgram = async (id: string) => {
    if (!confirm('Are you sure you want to delete this program?')) return;

    const { error } = await supabase
      .from('membership_programs')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error('Failed to delete program');
    } else {
      toast.success('Program deleted');
      fetchPrograms();
    }
  };

  const getTierColor = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('platinum') || lower.includes('diamond')) return 'bg-slate-200 text-slate-800';
    if (lower.includes('gold')) return 'bg-amber-100 text-amber-800';
    if (lower.includes('silver')) return 'bg-gray-100 text-gray-800';
    return 'bg-primary/10 text-primary';
  };

  return (
    <div className="space-y-6">
      {/* Inline header with action buttons */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Membership Programs</h2>
          <p className="text-sm text-muted-foreground">Create and manage membership tiers</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setAutopayOpen(true)} className="gap-1.5 text-xs">
            <CreditCard className="h-4 w-4" /> Autopay Subscriptions
          </Button>
          <Button variant="outline" onClick={() => setShowBulkUpload(true)} className="text-xs">
            <Upload className="h-4 w-4 mr-2" />Bulk Upload
          </Button>
          <Button onClick={() => { resetForm(); setDialogOpen(true); }} className="text-xs">
            <Plus className="h-4 w-4 mr-2" />Create Program
          </Button>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingProgram ? 'Edit' : 'Create'} Membership Program</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <AiGenerateButton
                masterType="membership_program"
                placeholder="e.g., Premium annual skin care membership"
                onGenerated={(data) => setFormData(prev => ({
                  ...prev,
                  program_name: data.program_name || prev.program_name,
                  description: data.description || prev.description,
                  membership_fee: data.membership_fee?.toString() || prev.membership_fee,
                  validity_months: data.validity_months?.toString() || prev.validity_months,
                  discount_percent: data.discount_percent?.toString() || prev.discount_percent,
                  applicable_categories: data.applicable_categories || prev.applicable_categories,
                  max_discount_amount: data.max_discount_amount?.toString() || prev.max_discount_amount,
                  is_active: data.is_active ?? prev.is_active,
                }))}
              />
              <div className="space-y-2">
                <Label>Program Name</Label>
                <Input
                  placeholder="e.g., Gold Membership"
                  value={formData.program_name}
                  onChange={(e) => setFormData({ ...formData, program_name: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea
                  placeholder="Describe the benefits..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Membership Fee (₹)</Label>
                  <Input
                    type="number"
                    placeholder="0"
                    value={formData.membership_fee}
                    onChange={(e) => setFormData({ ...formData, membership_fee: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Validity (Months)</Label>
                  <Input
                    type="number"
                    value={formData.validity_months}
                    onChange={(e) => setFormData({ ...formData, validity_months: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Discount (%)</Label>
                  <Input
                    type="number"
                    placeholder="10"
                    value={formData.discount_percent}
                    onChange={(e) => setFormData({ ...formData, discount_percent: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Max Discount (₹)</Label>
                  <Input
                    type="number"
                    placeholder="No limit"
                    value={formData.max_discount_amount}
                    onChange={(e) => setFormData({ ...formData, max_discount_amount: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Applicable Categories</Label>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((cat) => (
                    <Badge
                      key={cat}
                      variant={formData.applicable_categories.includes(cat) ? 'default' : 'outline'}
                      className="cursor-pointer capitalize"
                      onClick={() => toggleCategory(cat)}
                    >
                      {cat}
                    </Badge>
                  ))}
                </div>
              </div>
              <Separator />

              {/* Discounts */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Weekday Discount (%)</Label>
                  <Input type="number" value={formData.weekday_discount_percent}
                    onChange={(e) => setFormData({ ...formData, weekday_discount_percent: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Weekend Discount (%)</Label>
                  <Input type="number" value={formData.weekend_discount_percent}
                    onChange={(e) => setFormData({ ...formData, weekend_discount_percent: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Discount Type</Label>
                  <Select value={formData.discount_type} onValueChange={(v) => setFormData({ ...formData, discount_type: v as any })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Percent</SelectItem>
                      <SelectItem value="flat">Flat</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Min Bill Amount (₹)</Label>
                  <Input type="number" value={formData.min_bill_amount}
                    onChange={(e) => setFormData({ ...formData, min_bill_amount: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Interval (days)</Label>
                  <Input type="number" placeholder="No limit" value={formData.benefit_interval_days}
                    onChange={(e) => setFormData({ ...formData, benefit_interval_days: e.target.value })} />
                </div>
              </div>

              <Separator />

              {/* Points */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Initial Points</Label>
                  <Input type="number" value={formData.initial_points}
                    onChange={(e) => setFormData({ ...formData, initial_points: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Point % (per ₹100)</Label>
                  <Input type="number" value={formData.point_percent}
                    onChange={(e) => setFormData({ ...formData, point_percent: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Point Value (₹)</Label>
                  <Input type="number" value={formData.point_value}
                    onChange={(e) => setFormData({ ...formData, point_value: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Point Duration (days)</Label>
                  <Input type="number" value={formData.point_duration_days}
                    onChange={(e) => setFormData({ ...formData, point_duration_days: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Calculate Points / Apply On</Label>
                <div className="flex flex-wrap gap-3">
                  {(['service','product','package','prepaid','voucher'] as MembershipKind[]).map((k) => (
                    <label key={k} className="flex items-center gap-2 text-sm capitalize">
                      <Checkbox checked={formData.applies_to.includes(k)} onCheckedChange={(c) => {
                        setFormData((p) => ({ ...p, applies_to: c ? [...p.applies_to, k] : p.applies_to.filter((x) => x !== k) }));
                      }} />
                      {k}
                    </label>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Applicability builder */}
              {clinicId && (
                <MembershipApplicabilityBuilder
                  clinicId={clinicId}
                  value={formData.applicability_items}
                  onChange={(items) => setFormData({ ...formData, applicability_items: items })}
                />
              )}

              {/* Connect With */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Connect With</Label>
                  <Select value={formData.link_type || 'none'} onValueChange={(v) =>
                    setFormData({ ...formData, link_type: v === 'none' ? '' : (v as any), link_id: '' })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      <SelectItem value="package">Package</SelectItem>
                      <SelectItem value="prepaid">Prepaid</SelectItem>
                      <SelectItem value="voucher">Voucher</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {formData.link_type && (
                  <div className="space-y-2">
                    <Label>Select</Label>
                    <Select value={formData.link_id} onValueChange={(v) => setFormData({ ...formData, link_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Choose..." /></SelectTrigger>
                      <SelectContent>
                        {(formData.link_type === 'package' ? packages : vouchers).map((o: any) => (
                          <SelectItem key={o.id} value={o.id}>{o.package_name || o.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between">
                <Label>Tax Inclusive</Label>
                <Switch checked={formData.tax_inclusive}
                  onCheckedChange={(c) => setFormData({ ...formData, tax_inclusive: c })} />
              </div>

              <div className="flex items-center justify-between">
                <Label>Active</Label>
                <Switch
                  checked={formData.is_active}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                />
              </div>
              <Button type="submit" className="w-full">
                {editingProgram ? 'Update' : 'Create'} Program
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading...</div>
      ) : programs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Crown className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No membership programs yet</p>
            <p className="text-sm text-muted-foreground">Create your first program to start enrolling members</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {programs.map((program) => (
            <Card
              key={program.id}
              className={`cursor-pointer transition-all ${selectedProgram === program.id ? 'ring-2 ring-primary' : ''}`}
              onClick={() => setSelectedProgram(program.id)}
            >
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <Badge className={getTierColor(program.program_name)}>
                    {program.program_name}
                  </Badge>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); openEditDialog(program); }}>
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); deleteProgram(program.id); }}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                  {program.description || 'No description'}
                </p>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <p className="text-muted-foreground">Fee</p>
                    <p className="font-semibold">₹{program.membership_fee.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Validity</p>
                    <p className="font-semibold">{program.validity_months} months</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Discount</p>
                    <p className="font-semibold text-green-600 flex items-center gap-1">
                      <Percent className="h-3 w-3" />
                      {program.discount_percent}%
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Status</p>
                    <Badge variant={program.is_active ? 'default' : 'secondary'} className="text-xs">
                      {program.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                </div>
                {program.applicable_categories.length > 0 && (
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-xs text-muted-foreground mb-1">Applies to:</p>
                    <div className="flex flex-wrap gap-1">
                      {program.applicable_categories.map((cat) => (
                        <Badge key={cat} variant="outline" className="text-xs capitalize">{cat}</Badge>
                      ))}
                    </div>
                  </div>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full mt-3 text-xs gap-1.5 border-primary/30 text-primary hover:bg-primary/5"
                  onClick={(e) => {
                    e.stopPropagation();
                    openDigitalPass(program);
                  }}
                >
                  <Smartphone className="h-3.5 w-3.5" /> Preview Digital Pass
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Members List */}
      {selectedProgram && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="h-5 w-5" />
              Active Members
            </CardTitle>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No active members in this program</p>
            ) : (
              <div className="divide-y">
                {members.map((member) => (
                  <div key={member.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{member.patient?.full_name}</p>
                      <p className="text-sm text-muted-foreground">{member.patient?.phone}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right text-sm">
                        <p className="text-muted-foreground">Valid until</p>
                        <p className="font-medium">{new Date(member.end_date).toLocaleDateString()}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 text-xs"
                        onClick={() => {
                          const prog = programs.find(p => p.id === member.program_id);
                          setSelectedPassData({
                            tierName: prog?.program_name || 'VIP Member',
                            patientName: member.patient?.full_name || 'Patient',
                            patientPhone: member.patient?.phone || '',
                            memberId: (member.patient as any)?.clinic_patient_id || (member.patient as any)?.patient_code || appointmentRef((member as any).start_date || member.end_date, 'MED'),
                            validUntil: new Date(member.end_date).toLocaleDateString(),
                            discountPercent: prog?.discount_percent || 10,
                            clinicName: 'Aurora Aesthetics',
                            benefits: [
                              `${prog?.discount_percent || 10}% tier discount applied across procedures`,
                              'Priority check-in & express waiting room queue',
                              'Digital pass verified for Apple/Google Wallet',
                            ],
                          });
                          setPassModalOpen(true);
                        }}
                      >
                        <Smartphone className="h-3.5 w-3.5 text-primary" />
                        <span>Pass</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {clinicId && (
        <BulkUploadDialog
          open={showBulkUpload}
          onClose={() => setShowBulkUpload(false)}
          entityType="membership_program"
          clinicId={clinicId}
          branchId={null}
          onComplete={fetchPrograms}
          templateColumns={[
            { templateColumn: 'Program Name', required: true },
            { templateColumn: 'Description', required: false },
            { templateColumn: 'Membership Fee', required: true, description: 'Fee in INR' },
            { templateColumn: 'Validity Months', required: false, description: 'Default 12' },
            { templateColumn: 'Discount %', required: false },
            { templateColumn: 'Categories', required: false, description: 'Comma-separated: skin, hair, body' },
            { templateColumn: 'Max Discount', required: false, description: 'Max discount per visit in INR' },
          ]}
          validateRow={(row, idx) => {
            if (!row['Program Name']?.trim()) return { row: idx, status: 'error' as const, message: 'Program Name required', data: row };
            return { row: idx, status: 'valid' as const, data: row };
          }}
          importData={async (rows) => {
            const records = rows.map(r => ({
              clinic_id: clinicId,
              program_name: r['Program Name']?.trim(),
              description: r['Description']?.trim() || null,
              membership_fee: parseFloat(r['Membership Fee']) || 0,
              validity_months: parseInt(r['Validity Months']) || 12,
              discount_percent: parseFloat(r['Discount %']) || 0,
              applicable_categories: r['Categories'] ? r['Categories'].split(',').map((s: string) => s.trim().toLowerCase()) : [],
              max_discount_amount: r['Max Discount'] ? parseFloat(r['Max Discount']) : null,
              is_active: true,
            }));
            const { error } = await supabase.from('membership_programs').insert(records);
            if (error) throw error;
            return { success: records.length, failed: 0 };
          }}
        />
      )}

      {/* Digital Apple & Google Wallet Pass Preview */}
      <DigitalPassModal
        open={passModalOpen}
        onOpenChange={setPassModalOpen}
        passData={selectedPassData}
      />

      {/* Recurring Membership Autopay Subscriptions */}
      <SubscriptionAutopayDialog
        open={autopayOpen}
        onOpenChange={setAutopayOpen}
      />
    </div>
  );
};
