import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useFinancialPermissions } from '@/hooks/useFinancialPermissions';
import { toast } from 'sonner';

interface CancelInvoiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber?: string;
  clinicId: string;
  onCancelled?: () => void;
}

export const CancelInvoiceDialog: React.FC<CancelInvoiceDialogProps> = ({
  open, onOpenChange, invoiceId, invoiceNumber, clinicId, onCancelled,
}) => {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { canVoidInvoices, roleTitle, loading: permLoading } = useFinancialPermissions(clinicId);

  const submit = async () => {
    if (!canVoidInvoices) {
      toast.error('Permission Denied: Only a Manager, Accountant, or Owner can void invoices.');
      return;
    }
    if (!reason.trim()) {
      toast.error('Please provide a mandatory cancellation reason.');
      return;
    }
    setSubmitting(true);
    try {
      const { data, error } = await supabase.rpc('void_invoice_with_audit', {
        p_invoice_id: invoiceId,
        p_reason: reason.trim(),
      });

      if (error) throw error;
      if (data && !(data as any).success) {
        throw new Error((data as any).message || 'Failed to void invoice');
      }

      // Move any pending commission_ledger rows to cancelled.
      supabase.functions.invoke('post-invoice-commissions', {
        body: { invoice_id: invoiceId, run_type: 'invoice_void' },
      }).catch((e) => console.warn('post-invoice-commissions void failed:', e));

      toast.success('Invoice voided and recorded in immutable financial audit trail.');
      onCancelled?.();
      onOpenChange(false);
      setReason('');
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Failed to cancel invoice');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            Cancel Invoice {invoiceNumber || ''}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {!canVoidInvoices && !permLoading && (
            <Alert variant="destructive" className="bg-destructive/10 border-destructive/20 text-destructive">
              <ShieldAlert className="h-4 w-4" />
              <AlertDescription className="text-xs">
                <strong>Access Restricted ({roleTitle}):</strong> Front-desk staff are not permitted to void or delete invoices. Only an Accountant, Clinic Manager, or Owner can void invoices to prevent financial manipulation.
              </AlertDescription>
            </Alert>
          )}

          <p className="text-sm text-muted-foreground">
            Cancelling this invoice will permanently mark it as voided. The action, reason, and your employee ID will be sealed in the immutable audit trail.
          </p>

          <div>
            <Label className="text-xs">Mandatory reason for cancellation *</Label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Accidental duplicate invoice, billed wrong patient, treatment canceled..."
              className="mt-1 text-xs"
              rows={3}
              disabled={!canVoidInvoices || submitting}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Keep Invoice
          </Button>
          <Button
            variant="destructive"
            onClick={submit}
            disabled={submitting || !reason.trim() || !canVoidInvoices}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
            Void Invoice
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
