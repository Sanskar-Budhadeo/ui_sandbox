import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { toast } from 'sonner';
import { Loader2, Pencil, Trash2, Percent } from 'lucide-react';
import { ServiceCommissionsDialog } from '../hr/ServiceCommissionsDialog';

interface Props {
  branchStaff: any; // row from branch_staff
  clinicId: string;
}

type StaffMember = {
  id: string;
  clinic_id: string;
  user_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: string;
  salary_type: string | null;
  base_salary: number | null;
  paid_leave_per_period: number | null;
  commission_type: string | null;
  commission_profile_id: string | null;
  service_commission_pct: number | null;
  product_commission_pct: number | null;
  membership_commission_pct: number | null;
  package_commission_pct: number | null;
  voucher_commission_pct: number | null;
  sales_target: number | null;
  sales_target_duration_days: number | null;
  previous_balance: number | null;
};

const DEFAULTS = {
  salary_type: 'monthly',
  base_salary: '',
  paid_leave_per_period: '0',
  commission_type: 'fixed',
  commission_profile_id: '',
  service_commission_pct: '',
  product_commission_pct: '',
  membership_commission_pct: '',
  package_commission_pct: '',
  voucher_commission_pct: '',
  sales_target: '',
  sales_target_duration_days: '30',
  previous_balance: '',
};

export function SalarySettingsForm({ branchStaff, clinicId }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [serviceCommStaff, setServiceCommStaff] = useState<any>(null);
  const [form, setForm] = useState({ ...DEFAULTS });

  // Resolve staff_members row matching this branch_staff
  const { data: member, isLoading } = useQuery({
    queryKey: ['staff-member-for-branch-staff', branchStaff.id, clinicId],
    queryFn: async () => {
      let q = supabase
        .from('staff_members')
        .select('*')
        .eq('clinic_id', clinicId)
;
      if (branchStaff.user_id) q = q.eq('user_id', branchStaff.user_id);
      else if (branchStaff.email) q = q.eq('email', branchStaff.email);
      else return null;
      const { data, error } = await q.maybeSingle();
      if (error) throw error;
      return data as StaffMember | null;
    },
  });

  useEffect(() => {
    if (member) {
      setForm({
        salary_type: member.salary_type || 'monthly',
        base_salary: member.base_salary?.toString() || '',
        paid_leave_per_period: (member.paid_leave_per_period ?? 0).toString(),
        commission_type: member.commission_type || 'fixed',
        commission_profile_id: member.commission_profile_id || '',
        service_commission_pct: member.service_commission_pct?.toString() || '',
        product_commission_pct: member.product_commission_pct?.toString() || '',
        membership_commission_pct: member.membership_commission_pct?.toString() || '',
        package_commission_pct: member.package_commission_pct?.toString() || '',
        voucher_commission_pct: member.voucher_commission_pct?.toString() || '',
        sales_target: member.sales_target?.toString() || '',
        sales_target_duration_days: (member.sales_target_duration_days ?? 30).toString(),
        previous_balance: member.previous_balance?.toString() || '',
      });
    }
  }, [member]);

  const { data: profiles } = useQuery({
    queryKey: ['commission-profiles', clinicId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('commission_profiles')
        .select('id, profile_name, is_active')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('profile_name');
      if (error) throw error;
      return data || [];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('Select a clinic');
      const { data: owner, error: ownerError } = await supabase.from('branch_staff').select('id').eq('id', branchStaff.id).eq('clinic_id', clinicId).maybeSingle();
      if (ownerError || !owner) throw new Error('Staff unavailable in selected clinic');
      const payload = {
        clinic_id: clinicId,
        user_id: branchStaff.user_id,
        full_name: branchStaff.full_name,
        email: branchStaff.email,
        phone: branchStaff.phone,
        role: branchStaff.staff_role,
        salary_type: form.salary_type,
        base_salary: parseFloat(form.base_salary) || 0,
        paid_leave_per_period: parseInt(form.paid_leave_per_period) || 0,
        commission_type: form.commission_type,
        commission_profile_id: form.commission_type === 'tiered' ? form.commission_profile_id || null : null,
        service_commission_pct: parseFloat(form.service_commission_pct) || 0,
        product_commission_pct: parseFloat(form.product_commission_pct) || 0,
        membership_commission_pct: parseFloat(form.membership_commission_pct) || 0,
        package_commission_pct: parseFloat(form.package_commission_pct) || 0,
        voucher_commission_pct: parseFloat(form.voucher_commission_pct) || 0,
        sales_target: parseFloat(form.sales_target) || 0,
        sales_target_duration_days: parseInt(form.sales_target_duration_days) || 30,
        previous_balance: parseFloat(form.previous_balance) || 0,
      };
      if (member) {
        const { error } = await supabase.from('staff_members').update(payload).eq('id', member.id).eq('clinic_id', clinicId).select('id').single();
        if (error) throw error;
      } else {
        const { error } = await supabase.from('staff_members').insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success('Salary settings saved');
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ['staff-member-for-branch-staff', branchStaff.id, clinicId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!member) return;
      const { error } = await supabase
        .from('staff_members')
        .update({
          salary_type: null,
          base_salary: 0,
          paid_leave_per_period: 0,
          commission_type: 'fixed',
          commission_profile_id: null,
          service_commission_pct: 0,
          product_commission_pct: 0,
          membership_commission_pct: 0,
          package_commission_pct: 0,
          voucher_commission_pct: 0,
          sales_target: 0,
          previous_balance: 0,
        })
        .eq('id', member.id).eq('clinic_id', clinicId).select('id').single();
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Salary settings cleared');
      queryClient.invalidateQueries({ queryKey: ['staff-member-for-branch-staff', branchStaff.id, clinicId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) {
    return <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto my-6" />;
  }

  const hasSettings = !!member && (member.base_salary || 0) > 0;

  if (!hasSettings && !editing) {
    return (
      <div className="text-center py-10 border-2 border-dashed rounded-lg">
        <p className="text-sm text-muted-foreground mb-3">No salary settings yet.</p>
        <Button variant="link" onClick={() => setEditing(true)}>
          Click to Add
        </Button>
      </div>
    );
  }

  if (!editing) {
    // Read-only summary
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Salary Settings</h3>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setServiceCommStaff(member)}>
              <Percent className="h-3 w-3 mr-1" /> Update Service Commissions
            </Button>
            <Button variant="ghost" size="icon" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (confirm('Clear all salary settings for this staff?')) deleteMutation.mutate();
              }}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Field label="Salary Type" value={member?.salary_type} capitalize />
          <Field label="Base Salary" value={`₹${Number(member?.base_salary || 0).toLocaleString()}`} />
          <Field label="Paid Leave" value={member?.paid_leave_per_period} />
          <Field label="Commission Type" value={member?.commission_type} capitalize />
          <Field label="Service %" value={`${member?.service_commission_pct || 0}%`} />
          <Field label="Product %" value={`${member?.product_commission_pct || 0}%`} />
          <Field label="Membership %" value={`${member?.membership_commission_pct || 0}%`} />
          <Field label="Package %" value={`${member?.package_commission_pct || 0}%`} />
          <Field label="Voucher %" value={`${member?.voucher_commission_pct || 0}%`} />
          <Field label="Sales Target" value={`₹${Number(member?.sales_target || 0).toLocaleString()}`} />
          <Field label="Target Duration" value={`${member?.sales_target_duration_days || 30} days`} />
          <Field label="Previous Balance" value={`₹${Number(member?.previous_balance || 0).toLocaleString()}`} />
        </div>
        <ServiceCommissionsDialog
          staff={serviceCommStaff}
          clinicId={clinicId}
          onOpenChange={(open) => !open && setServiceCommStaff(null)}
        />
      </div>
    );
  }

  // Edit form
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }}
      className="space-y-4"
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Salary Type *</Label>
          <Select value={form.salary_type} onValueChange={(v) => setForm({ ...form, salary_type: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="yearly">Yearly</SelectItem>
              <SelectItem value="hourly">Hourly Rate</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>Base Salary (₹) *</Label>
          <Input type="number" min="0" value={form.base_salary} onChange={(e) => setForm({ ...form, base_salary: e.target.value })} required />
        </div>
        <div className="space-y-1.5">
          <Label>Paid Leave</Label>
          <Input type="number" min="0" value={form.paid_leave_per_period} onChange={(e) => setForm({ ...form, paid_leave_per_period: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Commission Type</Label>
          <Select value={form.commission_type} onValueChange={(v) => setForm({ ...form, commission_type: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="fixed">Fixed</SelectItem>
              <SelectItem value="tiered">Tiered</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {form.commission_type === 'tiered' ? (
        <div className="space-y-1.5">
          <Label>Tiered Profile</Label>
          <Select value={form.commission_profile_id} onValueChange={(v) => setForm({ ...form, commission_profile_id: v })}>
            <SelectTrigger><SelectValue placeholder="Select a multi-tiered profile" /></SelectTrigger>
            <SelectContent>
              {(profiles || []).map((p: any) => (
                <SelectItem key={p.id} value={p.id}>{p.profile_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Manage profiles under Settings → Staff Commissions.</p>
        </div>
      ) : (
        <Card>
          <CardContent className="pt-4 grid grid-cols-2 md:grid-cols-5 gap-3">
            <PctInput label="Service %" value={form.service_commission_pct} onChange={(v) => setForm({ ...form, service_commission_pct: v })} />
            <PctInput label="Product %" value={form.product_commission_pct} onChange={(v) => setForm({ ...form, product_commission_pct: v })} />
            <PctInput label="Membership %" value={form.membership_commission_pct} onChange={(v) => setForm({ ...form, membership_commission_pct: v })} />
            <PctInput label="Package %" value={form.package_commission_pct} onChange={(v) => setForm({ ...form, package_commission_pct: v })} />
            <PctInput label="Voucher %" value={form.voucher_commission_pct} onChange={(v) => setForm({ ...form, voucher_commission_pct: v })} />
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label>Sales Target (₹)</Label>
          <Input type="number" min="0" value={form.sales_target} onChange={(e) => setForm({ ...form, sales_target: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Sales Target Duration (days)</Label>
          <Input type="number" min="1" value={form.sales_target_duration_days} onChange={(e) => setForm({ ...form, sales_target_duration_days: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label>Previous Balance (₹)</Label>
          <Input type="number" value={form.previous_balance} onChange={(e) => setForm({ ...form, previous_balance: e.target.value })} />
        </div>
      </div>

      <div className="flex justify-end gap-2">
        {hasSettings && (
          <Button type="button" variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
        )}
        <Button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
          Save
        </Button>
      </div>
    </form>
  );
}

function Field({ label, value, capitalize }: { label: string; value: any; capitalize?: boolean }) {
  return (
    <div className="border rounded-lg p-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-sm font-medium ${capitalize ? 'capitalize' : ''}`}>{value ?? '—'}</p>
    </div>
  );
}

function PctInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <Input type="number" min="0" max="100" step="0.1" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
