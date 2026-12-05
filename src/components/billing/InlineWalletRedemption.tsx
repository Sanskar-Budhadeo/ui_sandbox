/**
 * InlineWalletRedemption — compact toggle to redeem from patient wallet at invoice creation.
 * Reuses the existing usePaymentProcessor wallet payment flow (debits patient_wallets +
 * inserts wallet_transactions on createInvoiceWithPayment).
 */
import React, { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Wallet, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface InlineWalletRedemptionProps {
  patientId: string;
  clinicId: string;
  /** Total invoice amount; capped redemption to min(balance, total). */
  invoiceTotal: number;
  /** Current redemption amount (controlled). */
  amount: number;
  onChange: (amount: number) => void;
  className?: string;
}

export const InlineWalletRedemption: React.FC<InlineWalletRedemptionProps> = ({
  patientId,
  clinicId,
  invoiceTotal,
  amount,
  onChange,
  className = '',
}) => {
  const [balance, setBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from('patient_wallets')
        .select('balance')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId)
        .maybeSingle();
      if (!cancelled) {
        setBalance(data ? Number((data as any).balance) : 0);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [patientId, clinicId]);

  // Auto-cap when total or balance changes
  useEffect(() => {
    if (!enabled) return;
    const cap = Math.min(balance || 0, invoiceTotal);
    if (amount > cap) onChange(Math.max(0, cap));
  }, [enabled, balance, invoiceTotal]);

  const handleToggle = (v: boolean) => {
    setEnabled(v);
    if (!v) onChange(0);
    else onChange(Math.min(balance || 0, invoiceTotal));
  };

  if (loading) {
    return (
      <div className={`flex items-center gap-2 text-xs text-muted-foreground p-2 ${className}`}>
        <Loader2 className="h-3 w-3 animate-spin" /> Checking wallet…
      </div>
    );
  }

  if ((balance || 0) <= 0) {
    return (
      <div className={`flex items-center gap-2 p-2 rounded-md border border-dashed border-border text-xs text-muted-foreground ${className}`}>
        <Wallet className="h-3.5 w-3.5 shrink-0" /> Wallet balance ₹0 — top up from the patient's Wallet tab
      </div>
    );
  }

  const cap = Math.min(balance || 0, invoiceTotal);

  return (
    <div className={`flex items-center justify-between gap-2 p-2 rounded-md border border-border bg-muted/20 ${className}`}>
      <div className="flex items-center gap-2 text-xs flex-1 min-w-0">
        <Wallet className="h-3.5 w-3.5 text-primary shrink-0" />
        <Label htmlFor="redeem-wallet" className="text-xs cursor-pointer truncate">
          Redeem wallet
          <span className="text-muted-foreground ml-1">(Bal ₹{(balance || 0).toFixed(0)})</span>
        </Label>
      </div>
      <Switch
        id="redeem-wallet"
        checked={enabled}
        onCheckedChange={handleToggle}
        disabled={cap <= 0}
      />
      {enabled && (
        <Input
          type="number"
          min={0}
          max={cap}
          value={amount || ''}
          onChange={(e) => onChange(Math.min(Number(e.target.value) || 0, cap))}
          className="h-7 text-xs w-24"
          placeholder="₹"
        />
      )}
    </div>
  );
};
