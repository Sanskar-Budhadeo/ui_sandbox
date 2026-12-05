/**
 * InlineGiftCardRedemption — mirror of InlineVoucherRedemption but
 * scoped to gift cards (vouchers.voucher_type = 'gift_card'). Behaves
 * identically: caller controls { giftCardId, amount } and the host posts
 * a voucher_redemptions row + updates vouchers.redeemed_amount after the
 * invoice is created.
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
import { Gift, Loader2 } from 'lucide-react';

export interface GiftCardRedeemSelection {
  giftCardId: string | null;
  amount: number;
}

interface Props {
  patientId: string;
  clinicId: string;
  /** Cap (typically invoiceTotal - walletRedeem - voucherRedeem) */
  maxAmount: number;
  value: GiftCardRedeemSelection;
  onChange: (sel: GiftCardRedeemSelection) => void;
  className?: string;
}

export const InlineGiftCardRedemption: React.FC<Props> = ({
  patientId, clinicId, maxAmount, value, onChange, className = '',
}) => {
  const [enabled, setEnabled] = useState(false);

  const { data: cards = [], isLoading } = useQuery({
    queryKey: ['active-gift-cards', patientId, clinicId],
    queryFn: async () => {
      const today = new Date().toISOString().slice(0, 10);
      const { data, error } = await supabase
        .from('gift_cards' as any)
        .select('id, code, amount, balance, valid_to, status')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId)
        .gt('balance', 0)
        .or(`valid_to.is.null,valid_to.gte.${today}`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return ((data || []) as any[])
        .filter((c: any) => !c.status || c.status === 'active')
        .map((c: any) => ({ ...c, balance_amount: Number(c.balance) }));
    },
  });

  const selected = useMemo(
    () => cards.find((v: any) => v.id === value.giftCardId),
    [cards, value.giftCardId],
  );

  const cap = useMemo(() => {
    const bal = selected ? Number(selected.balance_amount) : 0;
    return Math.max(0, Math.min(bal, maxAmount));
  }, [selected, maxAmount]);

  useEffect(() => {
    if (!enabled) return;
    if (value.amount > cap) onChange({ giftCardId: value.giftCardId, amount: Math.max(0, cap) });
  }, [enabled, cap]);

  useEffect(() => {
    if (enabled && !value.giftCardId && cards.length > 0) {
      const first = cards[0] as any;
      const initCap = Math.min(Number(first.balance_amount), maxAmount);
      onChange({ giftCardId: first.id, amount: Math.max(0, initCap) });
    }
  }, [enabled, cards]);

  const handleToggle = (v: boolean) => {
    setEnabled(v);
    if (!v) onChange({ giftCardId: null, amount: 0 });
  };

  if (isLoading) {
    return (
      <div className={`flex items-center gap-2 text-xs text-muted-foreground p-2 ${className}`}>
        <Loader2 className="h-3 w-3 animate-spin" /> Checking gift cards…
      </div>
    );
  }

  if (cards.length === 0) {
    return (
      <div className={`flex items-center gap-2 p-2 rounded-md border border-dashed border-border text-xs text-muted-foreground ${className}`}>
        <Gift className="h-3.5 w-3.5 shrink-0" /> No active gift cards for this patient
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-2 p-2 rounded-md border border-border bg-muted/20 ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs flex-1 min-w-0">
          <Gift className="h-3.5 w-3.5 text-primary shrink-0" />
          <Label htmlFor="redeem-giftcard" className="text-xs cursor-pointer truncate">
            Redeem gift card
            <span className="text-muted-foreground ml-1">({cards.length} active)</span>
          </Label>
        </div>
        <Switch id="redeem-giftcard" checked={enabled} onCheckedChange={handleToggle} />
      </div>

      {enabled && (
        <div className="flex items-center gap-2">
          <Select
            value={value.giftCardId || ''}
            onValueChange={(id) => {
              const v = cards.find((x: any) => x.id === id) as any;
              const newCap = v ? Math.min(Number(v.balance_amount), maxAmount) : 0;
              onChange({ giftCardId: id, amount: Math.max(0, newCap) });
            }}
          >
            <SelectTrigger className="h-7 text-xs flex-1">
              <SelectValue placeholder="Select gift card" />
            </SelectTrigger>
            <SelectContent>
              {cards.map((v: any) => (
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
              giftCardId: value.giftCardId,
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

/** Deducts the redeemed amount from a gift card balance (marks it used when empty). */
export async function redeemGiftCard(giftCardId: string, amount: number) {
  const db = supabase as any;
  const { data: gc } = await db.from('gift_cards').select('balance').eq('id', giftCardId).maybeSingle();
  const newBal = Math.max(0, Number(gc?.balance || 0) - amount);
  await db.from('gift_cards').update({ balance: newBal, ...(newBal <= 0 ? { status: 'redeemed' } : {}) }).eq('id', giftCardId);
}
