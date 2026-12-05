import { loadClinicDoctors } from '@/lib/clinicDoctors';
import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { commissionSplitError } from '@/lib/billing/commissionValidation';

interface Share {
  staff_id: string;
  share_percent: number;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  invoiceId: string;
  invoiceLineId: string;
  clinicId: string;
  lineAmount: number;
  itemName?: string;
  onSaved?: () => void;
}

interface StaffOption {
  id: string;
  name: string;
}

export const SplitCommissionModal: React.FC<Props> = ({
  open, onOpenChange, invoiceId, invoiceLineId, clinicId, lineAmount, itemName, onSaved,
}) => {
  const [shares, setShares] = useState<Share[]>([{ staff_id: '', share_percent: 100 }]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setShares([{ staff_id: '', share_percent: 100 }]);
    const load = async () => {
      setLoading(true);
      try {
        const [{ data: doctors }, { data: staffRows }, { data: existing }] = await Promise.all([
          loadClinicDoctors(clinicId).then(data => ({ data })),
          supabase
            .from('staff_members')
            .select('id, user_id, full_name, role')
            .eq('clinic_id', clinicId)
            .eq('is_active', true)
            .order('full_name'),
          supabase
            .from('invoice_line_commissions')
            .select('staff_id, share_percent')
            .eq('clinic_id', clinicId)
            .eq('invoice_line_id', invoiceLineId),
        ]);

        const merged = new Map<string, StaffOption>();
        for (const d of (doctors ?? []) as any[]) {
          if (d?.id) merged.set(d.id, { id: d.id, name: d.full_name || 'Doctor' });
        }
        for (const m of (staffRows ?? []) as any[]) {
          const key = m.user_id || m.id;
          if (!key || merged.has(key)) continue;
          const label = m.role ? `${m.full_name} (${m.role})` : m.full_name;
          merged.set(key, { id: key, name: label || 'Staff' });
        }
        setStaff(Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name)));

        if (existing && existing.length > 0) {
          setShares(existing.map((e: any) => ({
            staff_id: e.staff_id,
            share_percent: Number(e.share_percent),
          })));
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [open, clinicId, invoiceLineId]);

  const totalPercent = shares.reduce((s, x) => s + (Number(x.share_percent) || 0), 0);
  const validationError = commissionSplitError(shares);

  const updateShare = (idx: number, patch: Partial<Share>) => {
    setShares(prev => prev.map((s, i) => i === idx ? { ...s, ...patch } : s));
  };

  const handleSave = async () => {
    if (saving) return;
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setSaving(true);
    try {
      // Replace existing shares
      const { error: delErr } = await supabase
        .from('invoice_line_commissions')
        .delete()
        .eq('clinic_id', clinicId)
        .eq('invoice_line_id', invoiceLineId);
      if (delErr) throw delErr;

      const rows = shares.map(s => ({
        invoice_id: invoiceId,
        invoice_line_id: invoiceLineId,
        clinic_id: clinicId,
        staff_id: s.staff_id,
        share_percent: s.share_percent,
        amount: Number(((lineAmount * s.share_percent) / 100).toFixed(2)),
      }));
      const { error: insErr } = await supabase.from('invoice_line_commissions').insert(rows);
      if (insErr) throw insErr;

      toast.success('Commission split saved');
      onSaved?.();
      onOpenChange(false);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || 'Failed to save split');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Split Commission{itemName ? ` — ${itemName}` : ''}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="text-xs text-muted-foreground">
            Line amount: <span className="font-semibold text-foreground">₹{lineAmount.toFixed(2)}</span>
          </div>

          {loading ? (
            <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : (
            <div className="space-y-2">
              {shares.map((s, idx) => (
                <div key={idx} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Label className="text-xs">Staff</Label>
                    <Select value={s.staff_id} onValueChange={v => updateShare(idx, { staff_id: v })}>
                      <SelectTrigger className="h-9"><SelectValue placeholder="Select staff" /></SelectTrigger>
                      <SelectContent>
                        {staff.map(st => (
                          <SelectItem key={st.id} value={st.id}>{st.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-24">
                    <Label className="text-xs">Share %</Label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      step={0.01}
                      value={s.share_percent}
                      onChange={e => updateShare(idx, { share_percent: parseFloat(e.target.value) || 0 })}
                      className="h-9"
                    />
                  </div>
                  <div className="w-24 text-right text-xs text-muted-foreground pb-2">
                    ₹{((lineAmount * s.share_percent) / 100).toFixed(2)}
                  </div>
                  {shares.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setShares(prev => prev.filter((_, i) => i !== idx))}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              ))}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShares(prev => [...prev, { staff_id: '', share_percent: 0 }])}
              >
                <Plus className="h-3 w-3 mr-1" /> Add staff
              </Button>

              <div className={`text-xs font-medium ${Math.abs(totalPercent - 100) < 0.01 ? 'text-scoring-excellent' : 'text-scoring-poor'}`}>
                Total: {totalPercent.toFixed(2)}% {Math.abs(totalPercent - 100) < 0.01 ? '✓' : '(must be 100%)'}
              </div>
              {validationError && <p role="alert" className="text-xs text-destructive">{validationError}</p>}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || loading || !!validationError}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
            Save split
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SplitCommissionModal;
