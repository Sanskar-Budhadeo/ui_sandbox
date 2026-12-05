/**
 * InlineVoucherRedemption — compact selector to redeem from an active voucher
 * during invoice creation. Behaves like InlineWalletRedemption: caller controls
 * { voucherId, amount } and the host posts a voucher_redemptions row + updates
 * vouchers.redeemed_amount after the invoice is created.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Ticket, Loader2 } from 'lucide-react';

export interface VoucherRedeemSelection {
  voucherId: string | null;
  amount: number;
}

interface Props {
  patientId: string;
  clinicId: string;
  /** Cap (typically invoiceTotal - walletRedeem) */
  maxAmount: number;
  value: VoucherRedeemSelection;
  onChange: (sel: VoucherRedeemSelection) => void;
  className?: string;
}

export const InlineVoucherRedemption: React.FC<Props> = ({
  patientId, clinicId, maxAmount, value, onChange, className = '',
}) => {
  const [enabled, setEnabled] = useState(false);

  const { data: vouchers = [], isLoading } = useQuery({
    queryKey: ['active-vouchers', patientId, clinicId],
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from('vouchers')
        .select('id, code, amount, balance_amount, valid_to')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId)
        .eq('status', 'active')
        .gt('balance_amount', 0)
        .or(`valid_to.is.null,valid_to.gte.${today}`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const selected = useMemo(
    () => vouchers.find((v: any) => v.id === value.voucherId),
    [vouchers, value.voucherId],
  );

  const cap = useMemo(() => {
    const bal = selected ? Number(selected.balance_amount) : 0;
    return Math.max(0, Math.min(bal, maxAmount));
  }, [selected, maxAmount]);

  // Auto-cap when total/balance changes
  useEffect(() => {
    if (!enabled) return;
    if (value.amount > cap) onChange({ voucherId: value.voucherId, amount: Math.max(0, cap) });
  }, [enabled, cap]);

  // Auto-pick first voucher when enabled
  useEffect(() => {
    if (enabled && !value.voucherId && vouchers.length > 0) {
      const first = vouchers[0] as any;
      const initCap = Math.min(Number(first.balance_amount), maxAmount);
      onChange({ voucherId: first.id, amount: Math.max(0, initCap) });
    }
  }, [enabled, vouchers]);

  const handleToggle = (v: boolean) => {
    setEnabled(v);
    if (!v) onChange({ voucherId: null, amount: 0 });
  };

  if (isLoading) {
    return (
      <div className={`flex items-center gap-2 text-xs text-muted-foreground p-2 ${className}`}>
        <Loader2 className="h-3 w-3 animate-spin" /> Checking vouchers…
      </div>
    );
  }

  if (vouchers.length === 0) {
    return (
      <div className={`flex items-center gap-2 p-2 rounded-md border border-dashed border-border text-xs text-muted-foreground ${className}`}>
        <Ticket className="h-3.5 w-3.5 shrink-0" /> No active vouchers for this patient
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2 p-2 rounded-md border border-border bg-muted/20 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs flex-1 min-w-0">
          <Ticket className="h-3.5 w-3.5 text-primary shrink-0" />
          <Label htmlFor="redeem-voucher" className="text-xs cursor-pointer truncate">
            Redeem voucher
            <span className="text-muted-foreground ml-1">({vouchers.length} active)</span>
          </Label>
        </div>
        <Switch id="redeem-voucher" checked={enabled} onCheckedChange={handleToggle} />
      </div>

      {enabled && (
        <div className="flex items-center gap-2">
          <Select
            value={value.voucherId || ''}
            onValueChange={(id) => {
              const v = vouchers.find((x: any) => x.id === id) as any;
              const newCap = v ? Math.min(Number(v.balance_amount), maxAmount) : 0;
              onChange({ voucherId: id, amount: Math.max(0, newCap) });
            }}
          >
            <SelectTrigger className="h-7 text-xs flex-1">
              <SelectValue placeholder="Select voucher" />
            </SelectTrigger>
            <SelectContent>
              {vouchers.map((v: any) => (
                <SelectItem key={v.id} value={v.id} className="text-xs">
                  <span className="font-mono">{v.code}</span>
                  <span className="text-muted-foreground ml-2">
                    Bal ₹{Number(v.balance_amount).toFixed(0)}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="number"
            min={0}
            max={cap}
            value={value.amount || ''}
            onChange={(e) => onChange({
              voucherId: value.voucherId,
              amount: Math.min(Number(e.target.value) || 0, cap),
            })}
            className="h-7 text-xs w-24"
            placeholder="₹"
          />
        </div>
      )}
    </div>
  );
};
