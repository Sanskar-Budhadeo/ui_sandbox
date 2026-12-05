/**
 * FinalAmountField — shared "Final Amount (reverse-calculates GST)" input.
 * Used across all Take Payment dialogs so the cashier can type the amount
 * actually received (e.g. ₹200 instead of ₹215) and have GST + discount
 * adjusted to remain compliant.
 */
import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sparkles } from 'lucide-react';
import { SETTLEMENT_TOLERANCE } from './applyReverseGst';

const Row: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="flex items-center justify-between">
    <span>{label}</span>
    <span className="tabular-nums">
      {value < 0 ? '−' : ''}₹{Math.abs(value).toFixed(2)}
    </span>
  </div>
);


interface FinalAmountFieldProps {
  value: number | null;
  defaultAmount: number;
  onChange: (next: number | null) => void;
  reverseDiscount?: number;
  taxableAmount?: number;
  taxAmount?: number;
  disabled?: boolean;
  compact?: boolean;
  hint?: string;
  /** Amount the cashier is actually collecting (incl. previously paid). */
  settleAmount?: number;
  /** Called when the cashier wants the invoice settled at `settleAmount`. */
  onSettleAtCollected?: () => void;
}

export const FinalAmountField: React.FC<FinalAmountFieldProps> = ({
  value,
  defaultAmount,
  onChange,
  reverseDiscount = 0,
  taxableAmount = 0,
  taxAmount = 0,
  disabled,
  compact,
  hint,
  settleAmount,
  onSettleAtCollected,
}) => {
  return (
    <div className="space-y-2 rounded-lg border border-dashed border-primary/30 bg-primary/5 p-3">
      <div className="flex items-center gap-1.5">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        <Label className={compact ? 'text-xs font-medium' : 'text-sm font-medium'}>
          Final Amount — auto reverse-calculates GST
        </Label>
      </div>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₹</span>
        <Input
          type="number"
          min={0}
          step="0.01"
          disabled={disabled}
          value={value ?? ''}
          onChange={(e) => {
            const v = e.target.value;
            onChange(v === '' ? null : Number(v));
          }}
          placeholder={`${defaultAmount.toFixed(2)} (default)`}
          className={compact ? 'pl-7 h-9 text-sm font-medium' : 'pl-7 h-10 text-base font-semibold'}
        />
      </div>
      <p className="text-[11px] text-muted-foreground">
        {hint ?? 'Type the amount actually collected — GST, taxable & discount are recalculated to match.'}
      </p>
      {(() => {

        const effective = value ?? defaultAmount;
        const settled =
          settleAmount !== undefined && Math.abs(settleAmount - effective) <= SETTLEMENT_TOLERANCE;
        if (!onSettleAtCollected || settleAmount === undefined || settleAmount <= 0) return null;
        return settled ? (
          <p className="rounded-md bg-scoring-excellent/10 border border-scoring-excellent/20 px-2 py-1.5 text-[11px] font-medium text-scoring-excellent">
            ✓ Invoice will settle at ₹{settleAmount.toFixed(2)} — balance ₹0.00
          </p>
        ) : (
          <button
            type="button"
            onClick={onSettleAtCollected}
            disabled={disabled}
            className="w-full rounded-md border border-primary/40 bg-primary/10 px-2 py-1.5 text-[11px] font-medium text-primary hover:bg-primary/20 transition-colors disabled:opacity-50"
          >
            Settle invoice at ₹{settleAmount.toFixed(2)} collected — clears balance
          </button>
        );
      })()}
      {value !== null && (
        <div className="rounded-md bg-muted/60 border border-border p-2 space-y-1">
          <p className="text-[11px] font-medium text-foreground">How this is recalculated</p>
          <div className="space-y-0.5 text-[10px] text-muted-foreground">
            <Row label="Original invoice total" value={defaultAmount} />
            <Row label="Adjustment (extra discount)" value={-reverseDiscount} />
            <Row label="Taxable value (pre-GST)" value={taxableAmount} />
            <Row label="GST on taxable" value={taxAmount} />
          </div>
          <div className="flex items-center justify-between border-t border-border pt-1 text-[11px] font-semibold text-foreground">
            <span>New invoice total (= collected)</span>
            <span>₹{(taxableAmount + taxAmount).toFixed(2)}</span>
          </div>
          <p className="text-[10px] text-muted-foreground">
            Taxable + GST is snapped to the collected amount, so no ₹1–₹50 rounding balance is left behind.
          </p>
        </div>
      )}

    </div>
  );
};

export default FinalAmountField;
