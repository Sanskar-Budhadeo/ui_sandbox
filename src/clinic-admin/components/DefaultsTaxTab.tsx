import { useState, useEffect } from 'react';
import { useClinic } from '@/hooks/useClinic';
import { useClinicTaxMode } from '@/hooks/useClinicTaxMode';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Loader2, Save, DollarSign, Percent, Clock, Plus, Pencil, Trash2, Users } from 'lucide-react';
import { CLINIC_DEFAULTS } from '@/hooks/useClinicSettings';
import { useClinicTaxRates, type TaxRateFormData } from '@/hooks/useClinicTaxRates';
import { useDoctorBranchFees, type FeeFormData } from '@/hooks/useDoctorConsultationFee';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';
import { MasterBulkImportButton } from '@/components/bulk-upload';

interface DefaultsTaxTabProps {
  clinicId: string;
  section?: 'pricing' | 'tax' | 'fees' | 'payment-timing' | 'pos';
}

const APPLIES_TO_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'procedure', label: 'Procedure' },
  { value: 'product', label: 'Product' },
  { value: 'consultation', label: 'Consultation' },
  { value: 'lab', label: 'Lab' },
];

export function DefaultsTaxTab({ clinicId, section }: DefaultsTaxTabProps) {
  const queryClient = useQueryClient();
  const { clinic, refetch } = useClinic();
  const { isNoGst } = useClinicTaxMode(clinicId);
  const [isSaving, setIsSaving] = useState(false);
  const [settings, setSettings] = useState({
    default_consultation_price: CLINIC_DEFAULTS.default_consultation_price,
    default_follow_up_price: CLINIC_DEFAULTS.default_follow_up_price,
    default_consultation_duration: CLINIC_DEFAULTS.default_consultation_duration,
    default_procedure_duration: CLINIC_DEFAULTS.default_procedure_duration,
    procedure_tax_percent: CLINIC_DEFAULTS.procedure_tax_percent,
    procedure_tax_name: CLINIC_DEFAULTS.procedure_tax_name,
    product_tax_percent: CLINIC_DEFAULTS.product_tax_percent,
    product_tax_name: CLINIC_DEFAULTS.product_tax_name,
    consultation_tax_percent: CLINIC_DEFAULTS.consultation_tax_percent,
    consultation_tax_name: CLINIC_DEFAULTS.consultation_tax_name,
    default_inventory_gst: CLINIC_DEFAULTS.default_inventory_gst,
    allow_bill_price_edit: false,
    bill_price_edit_roles: 'admins' as 'admins' | 'admins_billing',
    bill_price_edit_tax_inclusive: true,
    default_price_tax_mode: 'exclusive' as string,
    bill_price_edit_require_reason: true,
    bill_price_edit_max_reduction_pct: null as number | null,
    procedure_payment_timing: 'post' as 'pre' | 'post',
  });

  // Custom tax rates
  const { taxRates, isLoading: taxLoading, addTaxRate, updateTaxRate, deleteTaxRate, refetch: refetchTaxRates } = useClinicTaxRates(clinicId);
  const [taxDialog, setTaxDialog] = useState(false);
  const [editingTax, setEditingTax] = useState<string | null>(null);
  const [taxForm, setTaxForm] = useState<TaxRateFormData>({ tax_name: '', tax_percent: 0, applies_to: 'all', hsn_sac_code: '', is_default: false, is_active: true });

  // Doctor-branch fees
  const { fees, isLoading: feesLoading, upsertFee, deleteFee } = useDoctorBranchFees(clinicId);
  const [feeDialog, setFeeDialog] = useState(false);
  const [feeForm, setFeeForm] = useState<FeeFormData>({ doctor_id: '', branch_id: null, consultation_fee: 0, follow_up_fee: null, emergency_fee: null });

  // Fetch doctors and branches
  const { data: doctors = [] } = useQuery({
    queryKey: ['clinic-doctors-for-fees', clinicId],
    queryFn: async () => {
      const { data } = await supabase
        .from('doctor_profiles')
        .select('user_id, profiles!doctor_profiles_user_id_fkey(full_name)')
        .eq('clinic_id', clinicId);
      return (data || []).map((d: any) => ({ id: d.user_id, name: d.profiles?.full_name || 'Unknown' }));
    },
    enabled: !!clinicId,
  });

  const { data: branches = [] } = useQuery({
    queryKey: ['clinic-branches-for-fees', clinicId],
    queryFn: async () => {
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      return data || [];
    },
    enabled: !!clinicId,
  });

  useEffect(() => {
    if (clinic?.settings) {
      const s = clinic.settings as Record<string, any>;
      setSettings(prev => ({
        ...prev,
        default_consultation_price: s.default_consultation_price ?? prev.default_consultation_price,
        default_follow_up_price: s.default_follow_up_price ?? null,
        default_consultation_duration: s.default_consultation_duration ?? prev.default_consultation_duration,
        default_procedure_duration: s.default_procedure_duration ?? prev.default_procedure_duration,
        procedure_tax_percent: s.procedure_tax_percent ?? s.tax_percent ?? prev.procedure_tax_percent,
        procedure_tax_name: s.procedure_tax_name ?? s.tax_name ?? prev.procedure_tax_name,
        product_tax_percent: s.product_tax_percent ?? s.default_inventory_gst ?? prev.product_tax_percent,
        product_tax_name: s.product_tax_name ?? prev.product_tax_name,
        consultation_tax_percent: s.consultation_tax_percent ?? s.tax_percent ?? prev.consultation_tax_percent,
        consultation_tax_name: s.consultation_tax_name ?? s.tax_name ?? prev.consultation_tax_name,
        default_inventory_gst: s.default_inventory_gst ?? prev.default_inventory_gst,
        allow_bill_price_edit: s.allow_bill_price_edit ?? prev.allow_bill_price_edit,
        bill_price_edit_roles: s.bill_price_edit_roles ?? prev.bill_price_edit_roles,
        bill_price_edit_tax_inclusive: s.bill_price_edit_tax_inclusive ?? prev.bill_price_edit_tax_inclusive,
        default_price_tax_mode: s.default_price_tax_mode ?? prev.default_price_tax_mode,
        bill_price_edit_require_reason: s.bill_price_edit_require_reason ?? prev.bill_price_edit_require_reason,
        bill_price_edit_max_reduction_pct: s.bill_price_edit_max_reduction_pct ?? prev.bill_price_edit_max_reduction_pct,
        procedure_payment_timing: s.procedure_payment_timing === 'pre' ? 'pre' : 'post',
      }));
    }
  }, [clinic]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const existing = (clinic?.settings as Record<string, any>) || {};
      const { error } = await supabase
        .from('clinics')
        .update({
          settings: { ...existing, ...settings, tax_percent: settings.procedure_tax_percent, tax_name: settings.procedure_tax_name },
          updated_at: new Date().toISOString(),
        })
        .eq('id', clinicId);
      if (error) throw error;
      toast.success('Settings saved!');
      await invalidateClinicState(queryClient, clinicId);
      refetch();
    } catch (e: any) {
      toast.error(e.message || 'Failed to save');
    } finally {
      setIsSaving(false);
    }
  };

  const update = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  // Tax dialog handlers
  const openAddTax = () => {
    setEditingTax(null);
    setTaxForm({ tax_name: '', tax_percent: 0, applies_to: 'all', hsn_sac_code: '', is_default: false, is_active: true });
    setTaxDialog(true);
  };

  const openEditTax = (t: any) => {
    setEditingTax(t.id);
    setTaxForm({ tax_name: t.tax_name, tax_percent: t.tax_percent, applies_to: t.applies_to, hsn_sac_code: t.hsn_sac_code || '', is_default: t.is_default, is_active: t.is_active });
    setTaxDialog(true);
  };

  const saveTax = async () => {
    if (!taxForm.tax_name.trim()) { toast.error('Tax name required'); return; }
    if (editingTax) {
      await updateTaxRate(editingTax, taxForm);
    } else {
      await addTaxRate(taxForm);
    }
    await invalidateClinicState(queryClient, clinicId);
    setTaxDialog(false);
  };

  // Fee dialog handlers
  const openAddFee = () => {
    setFeeForm({ doctor_id: doctors[0]?.id || '', branch_id: null, consultation_fee: 0, follow_up_fee: null, emergency_fee: null });
    setFeeDialog(true);
  };

  const saveFee = async () => {
    if (!feeForm.doctor_id) { toast.error('Select a doctor'); return; }
    if (feeForm.consultation_fee <= 0) { toast.error('Fee must be > 0'); return; }
    await upsertFee(feeForm);
    await invalidateClinicState(queryClient, clinicId);
    setFeeDialog(false);
  };

  const getDoctorName = (id: string) => doctors.find((d: any) => d.id === id)?.name || 'Unknown';
  const getBranchName = (id: string | null) => id ? branches.find((b: any) => b.id === id)?.branch_name || 'Unknown' : 'All Branches (Default)';

  return (
    <div className="space-y-6">
      {(!section || section === 'pricing') && <>
      {/* Consultation Pricing */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Consultation Pricing</CardTitle>
              <CardDescription>Default consultation price and duration for new appointments</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Default Consultation Price (₹)</Label>
            <Input type="number" min={0} value={settings.default_consultation_price} onChange={e => update('default_consultation_price', Number(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="default_follow_up_price">Default Follow-up Price (₹)</Label>
            <Input id="default_follow_up_price" type="number" min={0} value={settings.default_follow_up_price ?? ''} onChange={e => update('default_follow_up_price', e.target.value === '' ? null : Number(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label>Default Consultation Duration (min)</Label>
            <Input type="number" min={5} value={settings.default_consultation_duration} onChange={e => update('default_consultation_duration', Number(e.target.value))} />
          </div>
        </CardContent>
      </Card>

      </>}

      {(!section || section === 'tax') && <>
      {/* Tax Settings — 3 categories */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Default Tax Settings</CardTitle>
              <CardDescription>Fallback tax rates for procedures, products, and consultations</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <h4 className="text-sm font-semibold mb-3 flex items-center gap-2"><Badge variant="outline">Procedure Tax</Badge></h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Tax Name</Label>
                <Input value={settings.procedure_tax_name} onChange={e => update('procedure_tax_name', e.target.value)} placeholder="GST" />
              </div>
              <div className="space-y-2">
                <Label>Tax Rate (%)</Label>
                <Input type="number" min={0} max={100} value={settings.procedure_tax_percent} onChange={e => update('procedure_tax_percent', Number(e.target.value))} />
              </div>
            </div>
          </div>
          <Separator />
          <div>
            <h4 className="text-sm font-semibold mb-3 flex items-center gap-2"><Badge variant="outline">Product Tax</Badge></h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Tax Name</Label>
                <Input value={settings.product_tax_name} onChange={e => update('product_tax_name', e.target.value)} placeholder="GST" />
              </div>
              <div className="space-y-2">
                <Label>Tax Rate (%)</Label>
                <Input type="number" min={0} max={100} value={settings.product_tax_percent} onChange={e => update('product_tax_percent', Number(e.target.value))} />
              </div>
            </div>
          </div>
          <Separator />
          <div>
            <h4 className="text-sm font-semibold mb-3 flex items-center gap-2"><Badge variant="outline">Consultation Tax</Badge></h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Tax Name</Label>
                <Input value={settings.consultation_tax_name} onChange={e => update('consultation_tax_name', e.target.value)} placeholder="GST" />
              </div>
              <div className="space-y-2">
                <Label>Tax Rate (%)</Label>
                <Input type="number" min={0} max={100} value={settings.consultation_tax_percent} onChange={e => update('consultation_tax_percent', Number(e.target.value))} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      </>}

      {(!section || section === 'tax') && <>
      {/* Custom Tax Rates */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Percent className="h-5 w-5 text-primary" />
              <div>
                <CardTitle>Custom Tax Rates</CardTitle>
                <CardDescription>Add additional tax types (e.g. Cess, Service Tax, HSN-based slabs) for line-item overrides during billing</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <MasterBulkImportButton
                entity="clinic_tax_rate"
                clinicId={clinicId}
                onComplete={refetchTaxRates}
              />
              <Button size="sm" onClick={openAddTax}><Plus className="h-4 w-4 mr-1" />Add Tax Rate</Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {taxLoading ? (
            <div className="flex items-center justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : taxRates.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No custom tax rates configured. The default category rates above will be used.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tax Name</TableHead>
                  <TableHead>Rate %</TableHead>
                  <TableHead>Applies To</TableHead>
                  <TableHead>HSN/SAC</TableHead>
                  <TableHead>Default</TableHead>
                  <TableHead>Active</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {taxRates.map(t => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.tax_name}</TableCell>
                    <TableCell>{t.tax_percent}%</TableCell>
                    <TableCell><Badge variant="outline" className="capitalize">{t.applies_to}</Badge></TableCell>
                    <TableCell className="text-muted-foreground">{t.hsn_sac_code || '—'}</TableCell>
                    <TableCell>{t.is_default ? <Badge>Default</Badge> : '—'}</TableCell>
                    <TableCell>
                      <Switch checked={t.is_active} onCheckedChange={val => updateTaxRate(t.id, { is_active: val })} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEditTax(t)}><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteTaxRate(t.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      </>}

      {(!section || section === 'fees') && <>
      {/* Doctor Consultation Fees by Branch */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              <div>
                <CardTitle>Doctor Consultation Fees by Branch</CardTitle>
                <CardDescription>Set per-doctor, per-branch consultation fees. Empty = falls back to clinic default (₹{settings.default_consultation_price})</CardDescription>
              </div>
            </div>
            <Button size="sm" onClick={openAddFee}><Plus className="h-4 w-4 mr-1" />Add Fee</Button>
          </div>
        </CardHeader>
        <CardContent>
          {feesLoading ? (
            <div className="flex items-center justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
          ) : fees.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No doctor-specific fees configured. Clinic default of ₹{settings.default_consultation_price} will be used for all doctors.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Doctor</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Consultation ₹</TableHead>
                  <TableHead>Follow-up ₹</TableHead>
                  <TableHead>Emergency ₹</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fees.map(f => (
                  <TableRow key={f.id}>
                    <TableCell className="font-medium">{getDoctorName(f.doctor_id)}</TableCell>
                    <TableCell>
                      {f.branch_id ? (
                        <Badge variant="outline">{getBranchName(f.branch_id)}</Badge>
                      ) : (
                        <Badge variant="secondary">All Branches</Badge>
                      )}
                    </TableCell>
                    <TableCell>₹{f.consultation_fee}</TableCell>
                    <TableCell className="text-muted-foreground">{f.follow_up_fee != null ? `₹${f.follow_up_fee}` : '—'}</TableCell>
                    <TableCell className="text-muted-foreground">{f.emergency_fee != null ? `₹${f.emergency_fee}` : '—'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => deleteFee(f.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      </>}

      {(!section || section === 'pricing') && <>
      {/* Procedure Defaults */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            <div>
              <CardTitle>Procedure Defaults</CardTitle>
              <CardDescription>Default settings for new procedures</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Default Procedure Duration (minutes)</Label>
            <Input type="number" min={5} value={settings.default_procedure_duration} onChange={e => update('default_procedure_duration', Number(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label>Default Inventory GST (%)</Label>
            <Input type="number" min={0} max={100} value={settings.default_inventory_gst} onChange={e => update('default_inventory_gst', Number(e.target.value))} />
          </div>
          <div className="space-y-2">
            <Label>Lab & product prices are</Label>
            <Select value={settings.default_price_tax_mode} onValueChange={v => update('default_price_tax_mode' as any, v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="exclusive">Exclusive — GST added on top</SelectItem>
                <SelectItem value="inclusive">Inclusive — price already includes GST</SelectItem>
                <SelectItem value="none">No GST</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Used when a lab test or product has no Price GST set in the Masters.</p>
          </div>
        </CardContent>
      </Card>

      </>}

      {(!section || section === 'payment-timing') && <>
      {/* Procedure payment timing */}
      <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <CardHeader>
          <CardTitle>Procedure Payment Timing</CardTitle>
          <CardDescription>Choose when staff collect payment for a procedure. After procedure is the default.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-4 rounded-md border border-stone-200 bg-[#FCFCFB] px-3.5 py-3">
            <div>
              <Label className="text-sm font-medium text-slate-800">Collect payment before the procedure</Label>
              <p className="text-xs text-muted-foreground mt-1">
                {settings.procedure_payment_timing === 'pre'
                  ? 'Before: dues must be collected at check-in before the procedure starts.'
                  : 'After: check-in goes ahead; payment and receipt are taken once the procedure is signed off.'}
              </p>
            </div>
            <Switch checked={settings.procedure_payment_timing === 'pre'}
              onCheckedChange={v => update('procedure_payment_timing', v ? 'pre' : 'post')} className="shrink-0" />
          </div>
        </CardContent>
      </Card>

      </>}

      {(!section || section === 'pos') && <>
      {/* Bill price editing */}
      <Card className="border-stone-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <CardHeader>
          <CardTitle>Editing Prices at Billing</CardTitle>
          <CardDescription>Let staff change an item's price on a bill. Every change is recorded with who made it and why.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-4 rounded-md border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5">
            <Label className="text-sm font-medium text-slate-800">Allow editing item prices at billing</Label>
            <Switch checked={settings.allow_bill_price_edit} onCheckedChange={v => update('allow_bill_price_edit', v)} className="shrink-0" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Who can edit</Label>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={!settings.allow_bill_price_edit}
                value={settings.bill_price_edit_roles} onChange={e => update('bill_price_edit_roles', e.target.value as any)}>
                <option value="admins">Clinic admins only</option>
                <option value="admins_billing">Admins, billing and front desk staff</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Maximum reduction without approval (%)</Label>
              <Input type="number" min={0} max={100} placeholder="No limit" disabled={!settings.allow_bill_price_edit}
                value={settings.bill_price_edit_max_reduction_pct ?? ''}
                onChange={e => update('bill_price_edit_max_reduction_pct', e.target.value === '' ? null : Math.min(100, Math.max(0, Number(e.target.value))))} />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {!isNoGst && (
            <div className="flex items-center justify-between gap-3 rounded-md border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5">
              <Label className="text-sm font-medium text-slate-800">Edited amount includes GST by default</Label>
              <Switch disabled={!settings.allow_bill_price_edit} checked={settings.bill_price_edit_tax_inclusive} onCheckedChange={v => update('bill_price_edit_tax_inclusive', v)} className="shrink-0" />
            </div>
            )}
            <div className="flex items-center justify-between gap-3 rounded-md border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5">
              <Label className="text-sm font-medium text-slate-800">Require a reason when editing</Label>
              <Switch disabled={!settings.allow_bill_price_edit} checked={settings.bill_price_edit_require_reason} onCheckedChange={v => update('bill_price_edit_require_reason', v)} className="shrink-0" />
            </div>
          </div>
        </CardContent>
      </Card>

      </>}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FEFEFD] px-5 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <p className="text-xs text-stone-600">Save billing defaults, payment timing, and POS editing policies.</p>
        <Button onClick={handleSave} disabled={isSaving} className="bg-slate-900 hover:bg-slate-800 text-white">
          {isSaving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving...</> : <><Save className="h-4 w-4 mr-2" />Save Changes</>}
        </Button>
      </div>

      {/* Tax Rate Add/Edit Dialog */}
      <Dialog open={taxDialog} onOpenChange={setTaxDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingTax ? 'Edit Tax Rate' : 'Add Custom Tax Rate'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tax Name</Label>
              <Input value={taxForm.tax_name} onChange={e => setTaxForm(p => ({ ...p, tax_name: e.target.value }))} placeholder="e.g. Cess, Service Tax" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Rate (%)</Label>
                <Input type="number" min={0} max={100} step={0.01} value={taxForm.tax_percent} onChange={e => setTaxForm(p => ({ ...p, tax_percent: Number(e.target.value) }))} />
              </div>
              <div className="space-y-2">
                <Label>Applies To</Label>
                <Select value={taxForm.applies_to} onValueChange={val => setTaxForm(p => ({ ...p, applies_to: val }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {APPLIES_TO_OPTIONS.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>HSN/SAC Code (optional)</Label>
              <Input value={taxForm.hsn_sac_code} onChange={e => setTaxForm(p => ({ ...p, hsn_sac_code: e.target.value }))} placeholder="e.g. 9993" />
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Switch checked={taxForm.is_default} onCheckedChange={val => setTaxForm(p => ({ ...p, is_default: val }))} />
                <Label>Default</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={taxForm.is_active} onCheckedChange={val => setTaxForm(p => ({ ...p, is_active: val }))} />
                <Label>Active</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTaxDialog(false)}>Cancel</Button>
            <Button onClick={saveTax}>{editingTax ? 'Update' : 'Add'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Fee Add Dialog */}
      <Dialog open={feeDialog} onOpenChange={setFeeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Doctor Consultation Fee</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Doctor</Label>
              <Select value={feeForm.doctor_id} onValueChange={val => setFeeForm(p => ({ ...p, doctor_id: val }))}>
                <SelectTrigger><SelectValue placeholder="Select doctor" /></SelectTrigger>
                <SelectContent>
                  {doctors.map((d: any) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Branch</Label>
              <Select value={feeForm.branch_id || '__all__'} onValueChange={val => setFeeForm(p => ({ ...p, branch_id: val === '__all__' ? null : val }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Branches (Default)</SelectItem>
                  {branches.map((b: any) => <SelectItem key={b.id} value={b.id}>{b.branch_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Consultation ₹</Label>
                <Input type="number" min={0} value={feeForm.consultation_fee} onChange={e => setFeeForm(p => ({ ...p, consultation_fee: Number(e.target.value) }))} />
              </div>
              <div className="space-y-2">
                <Label>Follow-up ₹</Label>
                <Input type="number" min={0} value={feeForm.follow_up_fee ?? ''} onChange={e => setFeeForm(p => ({ ...p, follow_up_fee: e.target.value ? Number(e.target.value) : null }))} placeholder="Optional" />
              </div>
              <div className="space-y-2">
                <Label>Emergency ₹</Label>
                <Input type="number" min={0} value={feeForm.emergency_fee ?? ''} onChange={e => setFeeForm(p => ({ ...p, emergency_fee: e.target.value ? Number(e.target.value) : null }))} placeholder="Optional" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFeeDialog(false)}>Cancel</Button>
            <Button onClick={saveFee}>Save Fee</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
