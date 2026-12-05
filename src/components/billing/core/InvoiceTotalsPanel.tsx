/**
 * Unified Invoice Totals Display Panel
 * Shows subtotal, discounts, taxable amount, CGST/SGST, and grand total.
 */
import React from 'react';
import { Separator } from '@/components/ui/separator';
import { IndianRupee } from 'lucide-react';
import { InvoiceTotals } from './types';
import { useClinicTaxMode } from '@/hooks/useClinicTaxMode';

interface InvoiceTotalsPanelProps {
  totals: InvoiceTotals;
  /** Previously paid amount (for supplementary payments) */
  previouslyPaid?: number;
  /** Compact display (no icons) */
  compact?: boolean;
  className?: string;
}

export const InvoiceTotalsPanel: React.FC<InvoiceTotalsPanelProps> = ({
  totals,
  previouslyPaid = 0,
  compact = false,
  className = '',
}) => {
  const { isNoGst } = useClinicTaxMode();
  const amountDueNow = previouslyPaid > 0 ? Math.max(totals.total - previouslyPaid, 0) : totals.total;

  return (
    <div className={`bg-muted/40 rounded-lg p-3 space-y-1 text-sm ${className}`}>
      {/* Subtotal */}
      <div className="flex justify-between text-muted-foreground">
        <span>Subtotal</span>
        <span>₹{totals.subtotal.toFixed(2)}</span>
      </div>

      {/* Item-level Discounts */}
      {totals.itemDiscounts > 0 && (
        <div className="flex justify-between text-muted-foreground">
          <span>Item Discounts</span>
          <span className="text-scoring-average">−₹{totals.itemDiscounts.toFixed(2)}</span>
        </div>
      )}

      {/* Additional Discount (invoice-level, pre-tax) */}
      {totals.invoiceDiscount > 0 && (
        <div className="flex justify-between text-muted-foreground">
          <span>{totals.reverseDiscount > 0 ? 'Discount (Reverse GST)' : 'Discount (Pre-Tax)'}</span>
          <span className="text-scoring-average">−₹{totals.invoiceDiscount.toFixed(2)}</span>
        </div>
      )}

      {/* Taxable Amount */}
      {totals.totalDiscount > 0 && (
        <div className="flex justify-between text-muted-foreground text-xs">
          <span>Taxable Amount</span>
          <span>₹{totals.taxableAmount.toFixed(2)}</span>
        </div>
      )}

      {/* GST split: IGST when interstate, otherwise CGST + SGST (hidden for No-GST clinics) */}
      {isNoGst ? null : totals.isInterstate ? (
        <div className="flex justify-between text-muted-foreground">
          <span>IGST</span>
          <span>₹{totals.igst.toFixed(2)}</span>
        </div>
      ) : (
        <>
          <div className="flex justify-between text-muted-foreground">
            <span>CGST</span>
            <span>₹{totals.cgst.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>SGST</span>
            <span>₹{totals.sgst.toFixed(2)}</span>
          </div>
        </>
      )}

      <Separator className="my-1" />

      {/* Subtotal incl. Tax (shown only when post-tax discount exists) */}
      {totals.postTaxDiscount > 0 && (
        <>
          <div className="flex justify-between text-muted-foreground">
            <span>Subtotal incl. Tax</span>
            <span>₹{totals.grandTotalBeforePostDisc.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Discount (Post-Tax)</span>
            <span className="text-scoring-average">−₹{totals.postTaxDiscount.toFixed(2)}</span>
          </div>
          <Separator className="my-1" />
        </>
      )}

      {/* Grand Total */}
      <div className="flex justify-between font-bold text-foreground">
        <span className="flex items-center gap-1">
          {!compact && <IndianRupee className="h-3.5 w-3.5" />}
          Final Amount
        </span>
        <span>₹{totals.total.toFixed(2)}</span>
      </div>

      {/* Previously Paid + Amount Due (for supplementary payments) */}
      {previouslyPaid > 0 && (
        <>
          <div className="flex justify-between text-muted-foreground">
            <span>Previously Paid</span>
            <span>−₹{previouslyPaid.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-bold text-primary">
            <span>Amount Due Now</span>
            <span>₹{amountDueNow.toFixed(2)}</span>
          </div>
        </>
      )}
    </div>
  );
};
