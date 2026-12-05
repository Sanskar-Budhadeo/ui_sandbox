import React, { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Pencil, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface Props {
  invoiceLineId: string;
  unitPrice: number;
  quantity: number;
  taxPercent?: number;
  currentDiscount: number;
  onUpdated?: () => void;
}

export const LineDiscountEditor: React.FC<Props> = ({
  invoiceLineId, unitPrice, quantity, taxPercent = 0, currentDiscount, onUpdated,
}) => {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'percentage' | 'flat'>('flat');
  const [value, setValue] = useState<number>(currentDiscount || 0);
  const [reason, setReason] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const subtotal = unitPrice * quantity;
  const discountAmount = type === 'percentage' ? (subtotal * value) / 100 : value;
  const taxedBase = Math.max(subtotal - discountAmount, 0);
  const taxAmount = (taxedBase * taxPercent) / 100;
  const newTotal = taxedBase + taxAmount;

  const handleSave = async () => {
    if (discountAmount > subtotal) {
      toast.error('Discount cannot exceed line subtotal');
      return;
    }
    setSaving(true);
    try {
      const { error } = await supabase
        .from('invoice_items')
        .update({
          discount_amount: Number(discountAmount.toFixed(2)),
          tax_amount: Number(taxAmount.toFixed(2)),
          total_amount: Number(newTotal.toFixed(2)),
        })
        .eq('id', invoiceLineId);
      if (error) throw error;

      // Log discount adjustment to financial audit trail
      try {
        const { data: item } = await supabase
          .from('invoice_items')
          .select('invoice_id, invoices(clinic_id)')
          .eq('id', invoiceLineId)
          .single();

        if (item?.invoice_id) {
          const clinicId = (item as any).invoices?.clinic_id;
          await supabase.rpc('log_discount_override', {
            p_clinic_id: clinicId,
            p_invoice_id: item.invoice_id,
            p_item_id: invoiceLineId,
            p_old_discount: currentDiscount || 0,
            p_new_discount: Number(discountAmount.toFixed(2)),
            p_line_total: Number(newTotal.toFixed(2)),
            p_reason: reason.trim() || 'Line discount adjusted',
          });
        }
      } catch (auditErr) {
        console.warn('Could not record discount audit:', auditErr);
      }

      toast.success('Discount updated and audited');
      setOpen(false);
      onUpdated?.();
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || 'Failed to update discount');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="text-muted-foreground hover:text-foreground" title="Edit discount">
          <Pencil className="h-3 w-3" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64" align="end">
        <div className="space-y-3">
          <Label className="text-xs">Line discount</Label>
          <div className="flex gap-1">
            <Button
              size="sm"
              variant={type === 'flat' ? 'default' : 'outline'}
              className="flex-1 h-7 text-xs"
              onClick={() => setType('flat')}
            >₹ Flat</Button>
            <Button
              size="sm"
              variant={type === 'percentage' ? 'default' : 'outline'}
              className="flex-1 h-7 text-xs"
              onClick={() => setType('percentage')}
            >% Off</Button>
          </div>
          <Input
            type="number"
            value={value || ''}
            onChange={e => setValue(parseFloat(e.target.value) || 0)}
            className="h-8 text-sm"
            placeholder={type === 'flat' ? '₹ off' : '% off'}
          />
          <Input
            type="text"
            value={reason}
            onChange={e => setReason(e.target.value)}
            className="h-7 text-xs"
            placeholder="Discount reason (optional)"
          />
          <div className="text-xs text-muted-foreground space-y-0.5 border-t pt-2">
            <div className="flex justify-between"><span>Discount</span><span>-₹{discountAmount.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>New total</span><span className="font-semibold text-foreground">₹{newTotal.toFixed(2)}</span></div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" className="flex-1 h-7 text-xs" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Save & Audit'}
            </Button>
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default LineDiscountEditor;
