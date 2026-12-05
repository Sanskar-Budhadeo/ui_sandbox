import { useEffect, useState } from 'react';
import { Pencil, Undo2 } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { ClinicSettings } from '@/hooks/useClinicSettings';

export type PriceEditResult = {
  basePrice: number;
  enteredPrice: number;
  mode: 'inclusive' | 'exclusive';
  reason: string;
  editedBy: string;
  editedByName: string;
  editedAt: string;
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Converts a typed amount to the pre-GST base price. */
export const toBasePrice = (entered: number, mode: 'inclusive' | 'exclusive', ratePct: number) =>
  round2(mode === 'inclusive' && ratePct > 0 ? entered / (1 + ratePct / 100) : entered);

const BILLING_ROLES = ['billing_staff', 'front_desk', 'receptionist', 'accountant', 'manager', 'branch_admin', 'counsellor'];

/** Who the signed-in person is and whether they may edit bill prices at this clinic. */
export const useBillPriceEditor = (clinicId: string | null, settings: ClinicSettings) => {
  const { user } = useAuth();
  const [state, setState] = useState({ canEdit: false, isAdmin: false, name: '' });
  useEffect(() => {
    if (!user?.id || !clinicId) return;
    let cancelled = false;
    (async () => {
      const [{ data: admin }, { data: staff }, { data: prof }] = await Promise.all([
        supabase.from('clinic_admins').select('id').eq('user_id', user.id).eq('clinic_id', clinicId).maybeSingle(),
        (supabase as any).from('branch_staff').select('staff_role').eq('user_id', user.id).eq('clinic_id', clinicId).eq('is_active', true),
        supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
      ]);
      const isAdmin = !!admin;
      const isBilling = (staff || []).some((s: any) => BILLING_ROLES.includes(s.staff_role));
      const canEdit = settings.allow_bill_price_edit &&
        (isAdmin || (settings.bill_price_edit_roles === 'admins_billing' && isBilling));
      if (!cancelled) setState({ canEdit, isAdmin, name: (prof as any)?.full_name || user.email || 'Staff' });
    })();
    return () => { cancelled = true; };
  }, [user?.id, user?.email, clinicId, settings.allow_bill_price_edit, settings.bill_price_edit_roles]);
  return { ...state, userId: user?.id || '' };
};

interface Props {
  listPrice: number;
  taxRate: number;
  settings: ClinicSettings;
  editor: { isAdmin: boolean; name: string; userId: string };
  onSave: (r: PriceEditResult) => void;
  onUndo?: () => void;
  edited: boolean;
}

export const PriceEditPopover = ({ listPrice, taxRate, settings, editor, onSave, onUndo, edited }: Props) => {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState<'inclusive' | 'exclusive'>(settings.bill_price_edit_tax_inclusive ? 'inclusive' : 'exclusive');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) { setAmount(''); setReason(''); setError(''); setMode(settings.bill_price_edit_tax_inclusive ? 'inclusive' : 'exclusive'); }
  }, [open, settings.bill_price_edit_tax_inclusive]);

  const entered = parseFloat(amount);
  const valid = Number.isFinite(entered) && entered >= 0;
  const base = valid ? toBasePrice(entered, mode, taxRate) : 0;
  const tax = round2(base * taxRate / 100);

  const save = () => {
    if (!valid) return setError('Enter a valid amount (0 or more).');
    if (base === 0 && !editor.isAdmin) return setError('Only a clinic admin can set a price to ₹0.');
    const needReason = settings.bill_price_edit_require_reason || base === 0;
    if (needReason && !reason.trim()) return setError('Please add a reason.');
    const limit = settings.bill_price_edit_max_reduction_pct;
    if (!editor.isAdmin && limit != null && listPrice > 0 && base < listPrice * (1 - limit / 100)) {
      return setError(`Reductions over ${limit}% need a clinic admin.`);
    }
    onSave({ basePrice: base, enteredPrice: round2(entered), mode, reason: reason.trim().slice(0, 300),
      editedBy: editor.userId, editedByName: editor.name, editedAt: new Date().toISOString() });
    setOpen(false);
  };

  return (
    <span className="inline-flex items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="Edit price" className="rounded p-1 text-muted-foreground hover:text-foreground">
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 space-y-3" align="end">
          <div className="space-y-1">
            <Label className="text-xs">New amount (₹)</Label>
            <Input autoFocus type="number" min={0} step="0.01" inputMode="decimal" value={amount}
              onChange={(e) => { setAmount(e.target.value); setError(''); }} placeholder={listPrice ? String(listPrice) : '0'} />
          </div>
          {taxRate > 0 && (
            <div className="grid grid-cols-2 gap-1">
              {(['inclusive', 'exclusive'] as const).map((m) => (
                <Button key={m} type="button" size="sm" variant={mode === m ? 'default' : 'outline'} onClick={() => setMode(m)}>
                  {m === 'inclusive' ? 'Incl. GST' : 'Excl. GST'}
                </Button>
              ))}
            </div>
          )}
          <div className="space-y-1">
            <Label className="text-xs">Reason{settings.bill_price_edit_require_reason ? '' : ' (optional)'}</Label>
            <Input value={reason} maxLength={300} onChange={(e) => { setReason(e.target.value); setError(''); }} placeholder="e.g. Doctor approved concession" />
          </div>
          {valid && (
            <div className="rounded-md bg-muted p-2 text-xs space-y-0.5">
              <div className="flex justify-between"><span>Base price</span><span>₹{base.toFixed(2)}</span></div>
              <div className="flex justify-between"><span>GST {taxRate}%</span><span>₹{tax.toFixed(2)}</span></div>
              <div className="flex justify-between font-medium"><span>Line total</span><span>₹{(base + tax).toFixed(2)}</span></div>
            </div>
          )}
          {error && <p className="text-xs text-destructive">{error}</p>}
          <Button type="button" className="w-full" size="sm" onClick={save}>Save price</Button>
        </PopoverContent>
      </Popover>
      {edited && onUndo && (
        <button type="button" aria-label="Undo price edit" onClick={onUndo} className="rounded p-1 text-muted-foreground hover:text-foreground">
          <Undo2 className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
  );
};
