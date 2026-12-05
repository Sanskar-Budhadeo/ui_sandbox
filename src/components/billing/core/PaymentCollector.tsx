/**
 * Unified Payment Collector UI
 * Supports split payments (cash, card, UPI, wallet, points),
 * promo code input, partial payment toggle.
 */
import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import {
  Banknote,
  CreditCard,
  Smartphone,
  Gift,
  Wallet,
  Ticket,
  X,
  Loader2,
  Tag,
  AlertCircle,
  Percent,
  CheckCircle,
} from 'lucide-react';
import { PaymentSplit, PaymentMethod, PromoCode } from './types';
import { supabase } from '@/integrations/supabase/client';

const PAYMENT_ICONS: Record<PaymentMethod, React.ElementType> = {
  cash: Banknote,
  card: CreditCard,
  upi: Smartphone,
  online: Smartphone,
  custom: Tag,
  petty_cash: Banknote,
  due: AlertCircle,
  wallet: Wallet,
  points: Gift,
  voucher: Ticket,
  gift_card: Gift,
};

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  card: 'Card',
  upi: 'UPI',
  online: 'Online',
  custom: 'Custom',
  petty_cash: 'Petty Cash',
  due: 'Due',
  wallet: 'Wallet',
  points: 'Points',
  voucher: 'Voucher',
  gift_card: 'Gift Card',
};

const MANUAL_METHODS: PaymentMethod[] = ['cash', 'card', 'upi', 'online', 'custom', 'petty_cash', 'due'];
const REDEMPTION_METHODS: PaymentMethod[] = ['wallet', 'points', 'voucher', 'gift_card'];
const PAYMENT_METHODS: PaymentMethod[] = [...MANUAL_METHODS, ...REDEMPTION_METHODS];

interface PaymentCollectorProps {
  payments: PaymentSplit[];
  amountDueNow: number;
  paidAmount: number;
  remaining: number;
  processing: boolean;
  allowPartialPayment: boolean;
  canSubmit: boolean;

  // Promo
  promoCodeInput: string;
  promoCodeApplied: PromoCode | null;
  validatingPromo: boolean;

  // Discount (non-promo)
  discountType?: 'none' | 'percentage' | 'flat';
  discountValue?: number;
  onDiscountTypeChange?: (type: 'none' | 'percentage' | 'flat') => void;
  onDiscountValueChange?: (value: number) => void;

  // Callbacks
  onAddMethod: (method: PaymentMethod) => void;
  onUpdateAmount: (method: string, amount: number) => void;
  onRemoveMethod: (method: string) => void;
  onAllowPartialChange: (allow: boolean) => void;
  onPromoCodeChange: (code: string) => void;
  onValidatePromo: () => void;
  onClearPromo: () => void;
  onSubmit: () => void;

  /** Patient ID for wallet balance lookup */
  patientId?: string;
  /** Clinic ID for wallet balance lookup */
  clinicId?: string;
  /** Available payment methods (default: all) */
  availableMethods?: PaymentMethod[];
  /** Custom submit label */
  submitLabel?: string;
  /** Hide discount section */
  hideDiscount?: boolean;
  /** Optional slot rendered above the Submit button (e.g., TipBlock + Email/SMS) */
  extraSlot?: React.ReactNode;
  /** Optional per-payment note callback */
  onUpdateNote?: (method: string, note: string) => void;
  /** Optional per-payment gateway/transaction reference callback */
  onUpdateReference?: (method: string, reference: string) => void;

  /** Fired the first time the cashier edits the split, so the caller can stop
   * re-initialising the payment amount and wiping the split (issue #30). */
  onPaymentsTouched?: () => void;
  className?: string;
  /** When true, the internal Submit button is not rendered — the caller renders its own (e.g. in a fixed footer). */
  hideSubmitButton?: boolean;
}

export const PaymentCollector: React.FC<PaymentCollectorProps> = ({
  payments,
  amountDueNow,
  paidAmount,
  remaining,
  processing,
  allowPartialPayment,
  canSubmit,
  promoCodeInput,
  promoCodeApplied,
  validatingPromo,
  discountType = 'none',
  discountValue = 0,
  onDiscountTypeChange,
  onDiscountValueChange,
  onAddMethod,
  onUpdateAmount,
  onRemoveMethod,
  onAllowPartialChange,
  onPromoCodeChange,
  onValidatePromo,
  onClearPromo,
  onSubmit,
  patientId,
  clinicId,
  availableMethods = PAYMENT_METHODS,
  submitLabel,
  hideDiscount = false,
  extraSlot,
  onUpdateNote,
  onUpdateReference,

  onPaymentsTouched,
  className = '',
  hideSubmitButton = false,
}) => {
  const [walletBalance, setWalletBalance] = useState<number | null>(null);

  // Fetch wallet balance
  useEffect(() => {
    if (!patientId || !clinicId) { setWalletBalance(null); return; }
    const fetch = async () => {
      const { data } = await supabase
        .from('patient_wallets')
        .select('balance')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId)
        .single();
      setWalletBalance(data ? Number(data.balance) : 0);
    };
    fetch();
  }, [patientId, clinicId]);

  const walletDisabled = walletBalance !== null && walletBalance <= 0;

  const effectiveSubmitLabel = submitLabel
    || (allowPartialPayment && remaining > 0.01
      ? `Collect ₹${paidAmount.toFixed(2)} (Partial)`
      : `Collect ₹${amountDueNow.toFixed(2)}`);

  const renderMethodButton = (method: PaymentMethod) => {
    const Icon = PAYMENT_ICONS[method];
    const isActive = payments.some(p => p.method === method);
    const isWalletMethod = method === 'wallet';
    const disabled = isWalletMethod && walletDisabled;
    return (
      <button
        key={method}
        onClick={() => { if (disabled) return; onPaymentsTouched?.(); if (isActive && payments.length > 1) onRemoveMethod(method); else onAddMethod(method); }}
        disabled={disabled}
        className={cn(
          'py-2 px-3 rounded-lg border text-xs font-medium transition-all flex flex-col items-center gap-1',
          disabled && 'opacity-40 cursor-not-allowed',
          isActive
            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary'
            : 'border-border hover:border-muted-foreground'
        )}
      >
        <Icon size={16} />
        <span>{PAYMENT_LABELS[method]}</span>
        {isWalletMethod && walletBalance !== null && (
          <span className="text-[10px] text-muted-foreground">₹{walletBalance.toFixed(0)}</span>
        )}
      </button>
    );
  };

  const manualMethods = availableMethods.filter(m => MANUAL_METHODS.includes(m));
  const redemptionMethods = availableMethods.filter(m => REDEMPTION_METHODS.includes(m));

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Payment Methods — split into Manual / Redemption */}
      <div className="space-y-3">
        {manualMethods.length > 0 && (
          <div>
            <Label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Manual Payment
            </Label>
            <p className="text-xs text-muted-foreground mb-2">Tap more than one to split, e.g. part Cash + part UPI. Tap again to remove.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {manualMethods.map(renderMethodButton)}
            </div>
          </div>
        )}
        {redemptionMethods.length > 0 && (
          <div>
            <Label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Redemption
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {redemptionMethods.map(renderMethodButton)}
            </div>
          </div>
        )}
      </div>

      {/* Payment Splits */}
      <div className="space-y-3">
        <Label className="block text-sm font-medium text-foreground">Payment Split</Label>
        {payments.map(payment => {
          const Icon = PAYMENT_ICONS[payment.method];
          return (
            <div
              key={payment.method}
              className="space-y-2 p-3 border rounded-lg bg-muted/30"
            >
              <div className="flex items-center gap-3">
                <Icon size={18} className="text-primary" />
                <span className="font-medium flex-1">{PAYMENT_LABELS[payment.method as PaymentMethod] || payment.method}</span>
                <div className="relative w-28">
                  <span className="absolute left-3 top-2 text-muted-foreground text-sm">₹</span>
                  <Input
                    type="number"
                    className="pl-7 text-right font-semibold h-9"
                    value={payment.amount || ''}
                    max={payment.method === 'wallet' && walletBalance !== null ? walletBalance : undefined}
                    onChange={(e) => {
                      let val = parseFloat(e.target.value) || 0;
                      if (payment.method === 'wallet' && walletBalance !== null) {
                        val = Math.min(val, walletBalance);
                      }
                      onPaymentsTouched?.();
                      onUpdateAmount(payment.method, val);
                    }}
                  />
                </div>
                {payments.length > 1 && (
                  <button
                    onClick={() => { onPaymentsTouched?.(); onRemoveMethod(payment.method); }}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
              {onUpdateNote && (
                <Input
                  className="h-7 text-xs"
                  placeholder="Note (optional)"
                  value={(payment as any).note || ''}
                  onChange={(e) => onUpdateNote(payment.method, e.target.value)}
                />
              )}
              {onUpdateReference && payment.method !== 'cash' && (
                <Input
                  className="h-7 text-xs"
                  placeholder="Gateway / transaction reference"
                  value={payment.reference || ''}
                  onChange={(e) => onUpdateReference(payment.method, e.target.value)}
                />
              )}

            </div>
          );
        })}
      </div>

      {/* Discount Section */}
      {!hideDiscount && onDiscountTypeChange && onDiscountValueChange && (
        <div className="space-y-3 border-t pt-4">
          <Label className="block text-sm font-medium text-foreground">Discount</Label>
          <div className="flex gap-2">
            {(['none', 'percentage', 'flat'] as const).map(type => (
              <Button
                key={type}
                variant={discountType === type && !promoCodeApplied ? 'default' : 'outline'}
                size="sm"
                onClick={() => onDiscountTypeChange(type)}
                disabled={!!promoCodeApplied}
              >
                {type === 'none' ? 'None' : type === 'percentage' ? <><Percent className="h-3 w-3 mr-1" />%</> : '₹ Flat'}
              </Button>
            ))}
          </div>

          {discountType !== 'none' && !promoCodeApplied && (
            <Input
              type="number"
              placeholder={discountType === 'percentage' ? '% off' : '₹ off'}
              value={discountValue || ''}
              onChange={(e) => onDiscountValueChange(parseFloat(e.target.value) || 0)}
              className="w-32"
            />
          )}

          {/* Promo Code */}
          <div className="flex gap-2">
            <Input
              placeholder="Promo code"
              value={promoCodeInput}
              onChange={(e) => onPromoCodeChange(e.target.value.toUpperCase())}
              disabled={!!promoCodeApplied}
              className="flex-1"
            />
            {promoCodeApplied ? (
              <Button variant="ghost" size="sm" onClick={onClearPromo}>
                <X className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={onValidatePromo} disabled={!promoCodeInput || validatingPromo} size="sm">
                {validatingPromo ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Apply'}
              </Button>
            )}
          </div>

          {promoCodeApplied && (
            <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
              <Tag className="h-3 w-3 mr-1" />
              {promoCodeApplied.code}: {promoCodeApplied.discount_type === 'percentage'
                ? `${promoCodeApplied.discount_value}% off`
                : `₹${promoCodeApplied.discount_value} off`}
            </Badge>
          )}
        </div>
      )}

      {/* Remaining / Partial Payment */}
      {remaining > 0.01 && (
        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
              Remaining: ₹{remaining.toFixed(2)}
            </p>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-amber-200 dark:border-amber-700">
            <div className="flex items-center gap-2">
              <AlertCircle size={14} className="text-amber-600" />
              <span className="text-xs text-amber-700 dark:text-amber-300">Accept partial payment?</span>
            </div>
            <Switch
              checked={allowPartialPayment}
              onCheckedChange={onAllowPartialChange}
            />
          </div>
          {allowPartialPayment && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Balance of ₹{remaining.toFixed(2)} will be saved for later collection.
            </p>
          )}
        </div>
      )}

      {/* Optional slot — TipBlock, Email/SMS checkboxes, etc. */}
      {extraSlot}

      {/* Submit Button */}
      {!hideSubmitButton && (
        <Button
          onClick={onSubmit}
          disabled={!canSubmit}
          className="w-full bg-green-600 hover:bg-green-700 text-white py-6 rounded-xl font-bold text-lg shadow-lg"
          size="lg"
        >
          {processing ? (
            <><Loader2 className="mr-2 animate-spin" size={20} /> Processing...</>
          ) : (
            <><CheckCircle className="mr-2" size={20} /> {effectiveSubmitLabel}</>
          )}
        </Button>
      )}
    </div>
  );
};
