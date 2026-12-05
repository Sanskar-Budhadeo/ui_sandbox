/**
 * InvoiceRoleCredits — inline pickers to attribute an invoice's commission credit to
 * an optional Referrer and Closer alongside the main performer (doctor_id on the invoice).
 *
 * Saved values feed the post-invoice-commissions edge function, which splits each
 * line's commission across performer / referrer / closer using the percentages on
 * staff_commission_assignments.
 */
import React, { useEffect, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Users } from 'lucide-react';

interface Props {
  invoiceId: string;
  clinicId: string;
  referrerStaffId?: string | null;
  closerStaffId?: string | null;
  onChanged?: () => void;
}

interface StaffOpt { id: string; name: string }

const NONE = '__none__';

export const InvoiceRoleCredits: React.FC<Props> = ({
  invoiceId, clinicId, referrerStaffId, closerStaffId, onChanged,
}) => {
  const [staff, setStaff] = useState<StaffOpt[]>([]);
  const [referrer, setReferrer] = useState<string>(referrerStaffId || NONE);
  const [closer, setCloser] = useState<string>(closerStaffId || NONE);
  const [saving, setSaving] = useState<'referrer' | 'closer' | null>(null);

  useEffect(() => {
    setStaff([]);
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('staff_members')
        .select('id, full_name')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('full_name');
      if (cancelled) return;
      setStaff((data || []).map((s: any) => ({ id: s.id, name: s.full_name })));
    })();
    return () => { cancelled = true; };
  }, [clinicId]);

  useEffect(() => { setReferrer(referrerStaffId || NONE); }, [referrerStaffId]);
  useEffect(() => { setCloser(closerStaffId || NONE); }, [closerStaffId]);

  const save = async (field: 'referrer_staff_id' | 'closer_staff_id', value: string) => {
    const payload = { [field]: value === NONE ? null : value } as any;
    setSaving(field === 'referrer_staff_id' ? 'referrer' : 'closer');
    try {
      if (!clinicId) throw new Error('Select a clinic');
      if (value !== NONE) {
        const { data: owner, error: ownerError } = await supabase.from('staff_members').select('id').eq('id', value).eq('clinic_id', clinicId).single();
        if (ownerError || !owner) throw new Error('Staff unavailable in selected clinic');
      }
      const { error } = await supabase.from('invoices').update(payload).eq('id', invoiceId).eq('clinic_id', clinicId).select('id').single();
      if (error) throw error;
      onChanged?.();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update credits');
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="rounded-md border bg-muted/30 p-2 flex items-center gap-3 flex-wrap text-xs">
      <div className="flex items-center gap-1 text-muted-foreground">
        <Users className="h-3.5 w-3.5" />
        <span>Commission credits</span>
      </div>
      <div className="flex items-center gap-1">
        <span className="text-muted-foreground">Referred by</span>
        <Select
          value={referrer}
          onValueChange={(v) => { setReferrer(v); save('referrer_staff_id', v); }}
          disabled={saving === 'referrer'}
        >
          <SelectTrigger className="h-7 w-[160px] text-xs"><SelectValue placeholder="—" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>—</SelectItem>
            {staff.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-1">
        <span className="text-muted-foreground">Closed by</span>
        <Select
          value={closer}
          onValueChange={(v) => { setCloser(v); save('closer_staff_id', v); }}
          disabled={saving === 'closer'}
        >
          <SelectTrigger className="h-7 w-[160px] text-xs"><SelectValue placeholder="—" /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>—</SelectItem>
            {staff.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default InvoiceRoleCredits;
