import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CreditCard, Banknote, Smartphone, Plus, Loader2, CheckCircle, Calendar, User, MapPin, Users, RefreshCcw, MoreVertical, Ban, Pencil, Calculator } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { QuickCollectSheet } from './QuickCollectSheet';
import type { BillingInvoice } from './PatientBillingSheet';
import { ChangePaymentMethodDialog } from './ChangePaymentMethodDialog';
import { SplitCommissionModal } from './SplitCommissionModal';
import { LineDiscountEditor } from './LineDiscountEditor';
import { CancelInvoiceDialog } from './CancelInvoiceDialog';
import { InvoiceEditDialog } from '@/components/calendar/InvoiceEditDialog';
import { InvoiceRoleCredits } from './InvoiceRoleCredits';
import { reconcileInvoiceById } from './reconcileInvoice';
import { SETTLEMENT_TOLERANCE } from './applyReverseGst';
import { useClinicTaxMode } from '@/hooks/useClinicTaxMode';
import { useClinicActionPermissions } from '@/hooks/useClinicActionPermissions';
import { useClinic } from '@/hooks/useClinic';


interface InvoiceDetailPanelProps {
  invoice: BillingInvoice;
  onPaymentComplete: () => void;
  /** Increment to programmatically open the Register Payment form (e.g. clicking Pay in the list). */
  payTrigger?: number;
}

export const InvoiceDetailPanel: React.FC<InvoiceDetailPanelProps> = ({ invoice, onPaymentComplete, payTrigger }) => {
  const { clinic } = useClinic();
  const { isNoGst } = useClinicTaxMode();
  const permissions = useClinicActionPermissions(invoice.clinic_id);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [splitFor, setSplitFor] = useState<{ id: string; amount: number; name: string } | null>(null);
  const [methodChangeFor, setMethodChangeFor] = useState<{ paymentId?: string; method?: string | null } | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  // Edit allowed when draft, OR posted/paid AND created today
  const createdAt = (invoice as any).created_at ? new Date((invoice as any).created_at) : new Date(invoice.invoice_date);
  const isSameDay = createdAt.toDateString() === new Date().toDateString();
  const canEdit = permissions.canEditInvoice && invoice.status !== 'cancelled' && (invoice.status === 'draft' || isSameDay);

  const balance = invoice.total_amount - (invoice.paid_amount || 0);
  const items = invoice.invoice_items || [];
  const payments = invoice.payments || [];

  // Cumulative collection ledger: each collect/supplementary payment with a running total.
  const sortedPayments = [...payments].sort(
    (a: any, b: any) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
  );
  let running = 0;
  const collectionRows = sortedPayments.map((p: any, idx: number) => {
    const amt = Number(p.amount) || 0;
    running = Math.round((running + amt) * 100) / 100;
    return {
      key: p.id || idx,
      label: idx === 0 ? 'Collect #1' : `Supplementary #${idx}`,
      date: p.created_at ? format(new Date(p.created_at), 'dd MMM, HH:mm') : '-',
      method: p.payment_method,
      amount: amt,
      cumulative: running,
    };
  });
  const collectedTotal = running;
  const recordedPaid = Number(invoice.paid_amount) || 0;
  const paidMismatch = Math.abs(collectedTotal - recordedPaid) > 0.01;
  const phantomResidual = balance > 0 && balance <= SETTLEMENT_TOLERANCE;

  const handleRecalculateTotals = async () => {
    setRecalculating(true);
    try {
      const result = await reconcileInvoiceById(invoice.id, clinic?.id, 'invoice_detail_manual', { force: true });
      if (result.reconciled) {
        toast.success(
          `Totals recalculated — total ₹${(result.snappedTotal ?? 0).toFixed(2)}, balance ₹${(result.finalBalance ?? 0).toFixed(2)}`
        );
      } else if (result.reason === 'error') {
        toast.error('Could not recalculate totals');
      } else {
        toast.success('Invoice totals are already correct');
      }
      onPaymentComplete();
    } catch (e) {
      console.error(e);
      toast.error('Could not recalculate totals');
    } finally {
      setRecalculating(false);
    }
  };


  // External "Pay" trigger: open the form pre-filled with the balance
  useEffect(() => {
    if (payTrigger && balance > 0) {
      setShowPaymentForm(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payTrigger, invoice.id]);


  return (
    <Card className="h-full">
      <ScrollArea className="h-[600px]">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">Invoice Details</CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {invoice.invoice_number}
              </Badge>
              {invoice.status !== 'cancelled' && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button aria-label="More options" variant="ghost" size="icon" className="h-7 w-7">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {canEdit && (
                      <DropdownMenuItem onClick={() => setEditOpen(true)}>
                        <Pencil className="h-4 w-4 mr-2" /> Edit Invoice
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={handleRecalculateTotals} disabled={!permissions.canEditInvoice || recalculating}>
                      <Calculator className="h-4 w-4 mr-2" /> Recalculate totals
                    </DropdownMenuItem>

                    <DropdownMenuItem disabled={!permissions.canDeleteInvoice} onClick={() => setCancelOpen(true)} className="text-destructive">
                      <Ban className="h-4 w-4 mr-2" /> Cancel Invoice
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Invoice To + Overview */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Invoice To</p>
              <p className="text-sm font-semibold text-foreground">{invoice.patient?.full_name || 'Patient'}</p>
              {invoice.patient?.phone && (
                <p className="text-xs text-muted-foreground">{invoice.patient.phone}</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">Overview</p>
              <p className="text-sm text-foreground">
                <span className="text-muted-foreground">Amount:</span>{' '}
                <span className="font-semibold">₹{invoice.total_amount.toFixed(2)}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {format(new Date(invoice.invoice_date), 'dd MMM yyyy')}
              </p>
              {invoice.doctor && (
                <p className="text-xs text-muted-foreground flex items-center justify-end gap-1 mt-0.5">
                  <User className="h-3 w-3" /> Dr. {invoice.doctor.full_name}
                </p>
              )}
            </div>
          </div>

          {invoice.status !== 'cancelled' && (
            <InvoiceRoleCredits
              invoiceId={invoice.id}
              clinicId={invoice.clinic_id || ''}
              referrerStaffId={(invoice as any).referrer_staff_id}
              closerStaffId={(invoice as any).closer_staff_id}
              onChanged={onPaymentComplete}
            />
          )}

          <Separator />


          {/* Line Items */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs font-semibold text-foreground">Line Items</p>
              {(() => {
                const firstSplittable = items.find((item: any) => item?.id);
                if (!firstSplittable) return null;
                return (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1.5"
                    onClick={() =>
                      setSplitFor({
                        id: firstSplittable.id,
                        amount: firstSplittable.total_amount || 0,
                        name: firstSplittable.item_name,
                      })
                    }
                  >
                    <Users className="h-3.5 w-3.5" />
                    Split Commission
                  </Button>
                );
              })()}
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs h-8 w-8">Sl</TableHead>
                  <TableHead className="text-xs h-8">Item</TableHead>
                  <TableHead className="text-xs h-8 text-center w-10">Qty</TableHead>
                  <TableHead className="text-xs h-8 text-right">Unit Price</TableHead>
                  <TableHead className="text-xs h-8 text-center w-20">HSN/SAC</TableHead>
                  <TableHead className="text-xs h-8 text-right w-12">Disc</TableHead>
                  <TableHead className="text-xs h-8 text-right w-14">Tax %</TableHead>
                  <TableHead className="text-xs h-8 text-right w-16">Tax Amt</TableHead>
                  <TableHead className="text-xs h-8 text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item: any, idx: number) => (
                  <TableRow key={item.id || idx}>
                    <TableCell className="text-xs py-2">{idx + 1}</TableCell>
                    <TableCell className="text-xs py-2">
                      <span className="font-medium">{item.item_name}</span>
                      {item.item_type && (
                        <Badge variant="outline" className="ml-1.5 text-[9px] px-1 py-0">{item.item_type}</Badge>
                      )}
                      {item.price_edited_by_name && (
                        <div
                          className="mt-0.5 text-[10px] text-primary"
                          title={`List price ₹${item.original_unit_price ?? '-'}${item.price_edit_reason ? ` · Reason: ${item.price_edit_reason}` : ''}`}
                        >
                          ✎ Edited by {item.price_edited_by_name} · {item.price_entry_mode === 'inclusive' ? 'Incl.' : 'Excl.'} GST
                          {item.original_unit_price != null && ` · was ₹${Number(item.original_unit_price).toFixed(0)}`}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs py-2 text-center">{item.quantity || 1}</TableCell>
                    <TableCell className="text-xs py-2 text-right">₹{(item.unit_price || 0).toFixed(0)}</TableCell>
                    <TableCell className="text-xs py-2 text-center text-muted-foreground">{item.hsn_code || '-'}</TableCell>
                    <TableCell className="text-xs py-2 text-right text-scoring-excellent">
                      <div className="flex items-center justify-end gap-1">
                        <span>{(item.discount_amount || 0) > 0 ? `-₹${item.discount_amount.toFixed(0)}` : '-'}</span>
                        {item.id && (
                          <LineDiscountEditor
                            invoiceLineId={item.id}
                            unitPrice={item.unit_price || 0}
                            quantity={item.quantity || 1}
                            taxPercent={item.tax_percent || 0}
                            currentDiscount={item.discount_amount || 0}
                            onUpdated={onPaymentComplete}
                          />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs py-2 text-right text-muted-foreground">{item.tax_percent || 0}%</TableCell>
                    <TableCell className="text-xs py-2 text-right text-muted-foreground">₹{(item.tax_amount || 0).toFixed(0)}</TableCell>
                    <TableCell className="text-xs py-2 text-right font-medium">
                      <div className="flex items-center justify-end gap-1.5">
                        <span>₹{(item.total_amount || 0).toFixed(0)}</span>
                        {item.id && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-6 px-2 text-[11px] gap-1"
                            title="Split commission"
                            onClick={() => setSplitFor({ id: item.id, amount: item.total_amount || 0, name: item.item_name })}
                          >
                            <Users className="h-3 w-3" />
                            Split
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Summary */}
          <div className="flex justify-end">
            <div className="w-56 space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-foreground">₹{items.reduce((sum: number, item: any) => sum + ((item.unit_price || 0) * (item.quantity || 1)), 0).toFixed(2)}</span>
              </div>
              {(invoice.discount_amount || 0) > 0 && (
                <div className="flex justify-between text-xs text-scoring-excellent">
                  <span>Discount</span>
                  <span>-₹{invoice.discount_amount?.toFixed(2)}</span>
                </div>
              )}
              {!(isNoGst && !(invoice.tax_amount > 0)) && (<>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">CGST</span>
                <span className="text-foreground">₹{(invoice.tax_amount / 2).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">SGST</span>
                <span className="text-foreground">₹{(invoice.tax_amount / 2).toFixed(2)}</span>
              </div>
              </>)}
              <Separator />
              <div className="flex justify-between text-sm font-bold">
                <span className="text-foreground">Grand Total</span>
                <span className="text-foreground">₹{invoice.total_amount.toFixed(2)}</span>
              </div>
            </div>
          </div>

          <Separator />

          {/* Invoice Balance Ledger */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-foreground">Invoice Balance & Collection Breakdown</p>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-[11px] px-2"
                onClick={handleRecalculateTotals}
                disabled={recalculating}
              >
                {recalculating ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Calculator className="h-3 w-3 mr-1" />}
                Recalculate totals
              </Button>
            </div>
            <div className="border rounded-lg overflow-hidden">
              {/* Invoiced row */}
              <div className="flex items-center justify-between px-3 py-2 bg-muted/30 text-xs border-b">
                <div>
                  <span className="text-muted-foreground">{format(new Date(invoice.invoice_date), 'dd MMM')}</span>
                  <span className="ml-2 font-medium text-foreground">Invoiced</span>
                </div>
                <span className="font-semibold text-foreground">₹{invoice.total_amount.toFixed(2)}</span>
              </div>
              {/* Payment rows with running cumulative */}
              {collectionRows.map((row, idx) => {
                const p: any = sortedPayments[idx];
                return (
                  <div key={row.key} className="flex items-center justify-between px-3 py-2 text-xs border-b">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-muted-foreground whitespace-nowrap">{row.date}</span>
                      <span className="text-foreground whitespace-nowrap">{row.label}</span>
                      <Badge variant="outline" className="text-[9px] px-1 py-0 capitalize">{row.method}</Badge>
                      <button
                        className="text-muted-foreground hover:text-primary"
                        title="Change payment method"
                        onClick={() => setMethodChangeFor({ paymentId: p?.id, method: row.method })}
                      >
                        <RefreshCcw className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="text-right">
                      <span className="font-medium text-scoring-excellent">-₹{row.amount.toFixed(2)}</span>
                      <span className="ml-2 text-[10px] text-muted-foreground">cum. ₹{row.cumulative.toFixed(2)}</span>
                    </div>
                  </div>
                );
              })}
              {collectionRows.length === 0 && (
                <div className="px-3 py-2 text-xs text-muted-foreground border-b">No payments collected yet</div>
              )}
              {/* Total collected */}
              <div className="flex items-center justify-between px-3 py-2 text-xs border-b">
                <span className="text-muted-foreground">
                  Total collected ({collectionRows.length} {collectionRows.length === 1 ? 'payment' : 'payments'})
                </span>
                <span className="font-semibold text-scoring-excellent">₹{collectedTotal.toFixed(2)}</span>
              </div>
              {paidMismatch && (
                <div className="flex items-center justify-between px-3 py-2 text-[11px] bg-scoring-average/10 border-b">
                  <span className="text-scoring-average">
                    Recorded paid on invoice differs from payment rows — run Recalculate totals
                  </span>
                  <span className="font-semibold text-scoring-average">₹{recordedPaid.toFixed(2)}</span>
                </div>
              )}
              {/* Balance row */}
              <div className="flex items-center justify-between px-3 py-2 bg-muted/50 text-xs font-bold">
                <span className="text-foreground">Balance</span>
                <span className={balance > 0.01 ? 'text-scoring-average' : 'text-scoring-excellent'}>
                  ₹{balance.toFixed(2)}
                </span>
              </div>
            </div>
            {phantomResidual && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Residual ₹{balance.toFixed(2)} is within the ₹{SETTLEMENT_TOLERANCE} GST rounding tolerance —
                “Recalculate totals” will snap the invoice total to the collected amount and clear it.
              </p>
            )}


            {/* Register Payment */}
            {permissions.canCreateInvoice && balance > 0 && !showPaymentForm && (
              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full text-xs"
                onClick={() => {
                  setShowPaymentForm(true);
                }}
              >
                <Plus className="h-3 w-3 mr-1" /> Register Payment
              </Button>
            )}

          </div>
        </CardContent>
      </ScrollArea>
      <QuickCollectSheet open={showPaymentForm} onOpenChange={setShowPaymentForm}
        invoiceId={invoice.id} clinicId={invoice.clinic_id || undefined} patientId={invoice.patient_id}
        onCollected={() => { setShowPaymentForm(false); onPaymentComplete(); }} />

      {splitFor && (
        <SplitCommissionModal
          open={!!splitFor}
          onOpenChange={(v) => !v && setSplitFor(null)}
          invoiceId={invoice.id}
          invoiceLineId={splitFor.id}
          clinicId={invoice.clinic_id || ''}
          lineAmount={splitFor.amount}
          itemName={splitFor.name}
          onSaved={onPaymentComplete}
        />
      )}

      {methodChangeFor && (
        <ChangePaymentMethodDialog
          open={!!methodChangeFor}
          onOpenChange={(v) => !v && setMethodChangeFor(null)}
          invoiceId={invoice.id}
          clinicId={invoice.clinic_id || ''}
          paymentId={methodChangeFor.paymentId}
          currentMethod={methodChangeFor.method}
          onChanged={onPaymentComplete}
        />
      )}

      <CancelInvoiceDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        invoiceId={invoice.id}
        invoiceNumber={invoice.invoice_number}
        clinicId={invoice.clinic_id || ''}
        onCancelled={onPaymentComplete}
      />

      {editOpen && (
        <InvoiceEditDialog
          open={editOpen}
          onClose={() => setEditOpen(false)}
          invoice={{
            id: invoice.id,
            invoice_number: invoice.invoice_number,
            subtotal: (invoice as any).subtotal || 0,
            discount_amount: invoice.discount_amount,
            discount_percent: (invoice as any).discount_percent,
            tax_amount: invoice.tax_amount,
            total_amount: invoice.total_amount,
            paid_amount: invoice.paid_amount,
            items: (items || []).map((it: any) => ({
              id: it.id,
              item_type: it.item_type,
              item_name: it.item_name,
              quantity: it.quantity,
              unit_price: it.unit_price,
              tax_percent: it.tax_percent,
              tax_amount: it.tax_amount,
              total_amount: it.total_amount,
              discount_percent: it.discount_percent,
              discount_amount: it.discount_amount,
              ref_id: it.ref_id,
              inventory_item_id: it.inventory_item_id,
              hsn_code: it.hsn_code,
              sold_by: it.sold_by,
            })),
          }}
          onSaved={onPaymentComplete}
        />
      )}
    </Card>
  );
};
