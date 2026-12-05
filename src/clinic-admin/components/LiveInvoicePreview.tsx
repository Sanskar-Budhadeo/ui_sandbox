import React from 'react';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { FileText } from 'lucide-react';

interface PreviewItem {
  item_name: string;
  item_type: string;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  tax_percent: number;
  total_amount: number;
  hsn_code?: string;
}

interface LiveInvoicePreviewProps {
  patientName: string;
  invoiceType: string;
  items: PreviewItem[];
  subtotal: number;
  totalDiscount: number;
  taxAmount: number;
  total: number;
  billDiscountPercent: number;
}

export const LiveInvoicePreview: React.FC<LiveInvoicePreviewProps> = ({
  patientName,
  invoiceType,
  items,
  subtotal,
  totalDiscount,
  taxAmount,
  total,
  billDiscountPercent,
}) => {
  const validItems = items.filter(i => i.item_name);
  const cgst = Math.round((taxAmount / 2) * 100) / 100;
  const sgst = cgst;
  const taxableAmount = Math.max(subtotal - totalDiscount, 0);

  const typeLabels: Record<string, string> = {
    mixed: 'Mixed',
    consultation: 'Consultation',
    procedure: 'Procedure',
    lab: 'Lab Test',
    pharmacy: 'Pharmacy',
  };

  return (
    <div className="bg-muted/30 border rounded-lg p-4 space-y-3 text-xs w-full max-w-full min-w-0 overflow-x-hidden overflow-y-auto">
      {/* Header */}
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 text-primary" />
        <span className="font-semibold text-sm">Invoice Preview</span>
        <Badge variant="secondary" className="text-[10px] ml-auto">
          {typeLabels[invoiceType] || invoiceType}
        </Badge>
      </div>

      <Separator />

      {/* Patient */}
      <div className="flex justify-between">
        <span className="text-muted-foreground">Patient</span>
        <span className="font-medium">{patientName || '—'}</span>
      </div>

      <Separator />

      {/* Items table */}
      {validItems.length === 0 ? (
        <p className="text-center text-muted-foreground py-4">No items added yet</p>
      ) : (
        <div className="space-y-0.5">
          <div className="grid grid-cols-[minmax(0,1fr)_28px_48px_36px_52px] gap-1 font-medium text-muted-foreground pb-1">
            <span>Item</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Rate</span>
            <span className="text-right">Tax%</span>
            <span className="text-right">Amt</span>
          </div>
          {validItems.map((item, i) => {
            const lineSubtotal = item.quantity * item.unit_price;
            const lineDiscount = lineSubtotal * (item.discount_percent / 100);
            const afterDiscount = lineSubtotal - lineDiscount;
            return (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_28px_48px_36px_52px] gap-1 py-0.5 border-t border-dashed border-border/50">
                <div className="min-w-0 break-words">
                  {item.item_name}
                  {item.discount_percent > 0 && (
                    <span className="text-muted-foreground ml-1">(-{item.discount_percent}%)</span>
                  )}
                </div>
                <span className="text-right">{item.quantity}</span>
                <span className="text-right">₹{item.unit_price.toFixed(0)}</span>
                <span className="text-right">{item.tax_percent}%</span>
                <span className="text-right font-medium">₹{afterDiscount.toFixed(0)}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Totals */}
      {validItems.length > 0 && (
        <>
          <Separator />
          <div className="space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            {totalDiscount > 0 && (
              <div className="flex justify-between text-muted-foreground">
                <span>Discount{billDiscountPercent > 0 ? ` (incl. ${billDiscountPercent}% bill)` : ''}</span>
                <span>-₹{totalDiscount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Taxable</span>
              <span>₹{taxableAmount.toFixed(2)}</span>
            </div>
            {taxAmount > 0 && (
              <>
                <div className="flex justify-between text-muted-foreground">
                  <span>CGST</span>
                  <span>+₹{cgst.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>SGST</span>
                  <span>+₹{sgst.toFixed(2)}</span>
                </div>
              </>
            )}
            <Separator />
            <div className="flex justify-between font-bold text-sm">
              <span>Total Payable</span>
              <span>₹{total.toFixed(2)}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
