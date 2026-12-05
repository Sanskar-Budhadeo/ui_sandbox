import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Printer, Download, MessageCircle, Mail, Loader2, Pencil, Lock } from 'lucide-react';
import { DocLanguageSelect } from '@/components/shared/DocLanguageSelect';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { InvoiceEditDialog } from './InvoiceEditDialog';
import { StandardInvoiceDocument } from '@/components/billing/invoice/StandardInvoiceDocument';
import { useInvoiceDocument } from '@/components/billing/invoice/useInvoiceDocument';
import { printInvoice, downloadInvoicePdf } from '@/components/billing/invoice/invoiceOutput';
import { printBill, downloadBillPdf } from '@/components/billing/nonGst/billOutput';
import { useClinicTaxMode } from '@/hooks/useClinicTaxMode';
import { sendInvoice } from '@/components/billing/invoice/sendInvoice';

interface InvoiceItem {
  id?: string;
  item_type: 'service' | 'consumable';
  item_name: string;
  quantity: number;
  unit_price: number;
  tax_percent?: number;
  tax_amount?: number;
  total_amount: number;
}

interface Payment {
  payment_method: string;
  amount: number;
  status?: string;
}

interface InvoiceData {
  id: string;
  invoice_number: string;
  invoice_date: string;
  subtotal: number;
  discount_amount?: number;
  discount_percent?: number;
  tax_amount: number;
  total_amount: number;
  status: string;
  paid_amount?: number;
  patient?: {
    full_name: string;
    phone?: string;
    email?: string;
  };
  doctor?: {
    full_name: string;
  };
  items: InvoiceItem[];
  payments: Payment[];
}

interface ClinicInfo {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  logoUrl?: string;
}

interface InvoiceViewDialogProps {
  open: boolean;
  onClose: () => void;
  invoice: InvoiceData;
  clinic?: ClinicInfo;
  canEdit?: boolean;
  isCompletedAppointment?: boolean;
  onRequestUnlock?: () => void;
  onInvoiceUpdated?: () => void;
}

export const InvoiceViewDialog: React.FC<InvoiceViewDialogProps> = ({
  open,
  onClose,
  invoice,
  clinic = { name: 'Medikno Clinic' },
  canEdit = false,
  isCompletedAppointment = false,
  onRequestUnlock,
  onInvoiceUpdated,
}) => {
  const [sendingVia, setSendingVia] = useState<string | null>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);

  // Same model / markup as the billing preview, the PDF and the email copy.
  const { model, reconcileNow } = useInvoiceDocument({
    invoice,
    items: invoice.items,
    payments: invoice.payments,
    clinic: {
      name: clinic.name,
      address: clinic.address,
      phone: clinic.phone,
      email: clinic.email,
      gstin: clinic.gstin,
      logoUrl: clinic.logoUrl,
    },
  });

  const { isNoGst } = useClinicTaxMode();
  const [exporting, setExporting] = useState<'print' | 'pdf' | null>(null);

  /** Reconcile first so the printed/exported copy matches the settled totals. */
  const handleExport = async (kind: 'print' | 'pdf') => {
    setExporting(kind);
    try {
      await reconcileNow();
      if (kind === 'print') printBill(model, isNoGst, 'a4');
      else await downloadBillPdf(model, isNoGst, 'a4');
    } catch {
      toast.error(`Failed to ${kind === 'pdf' ? 'download PDF' : 'print'}`);
    } finally {
      setExporting(null);
    }
  };

  const handleSendInvoice = async (channel: 'email' | 'whatsapp') => {
    setSendingVia(channel);
    try {
      await sendInvoice(channel, invoice, clinic.name);
    } finally {
      setSendingVia(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onClose}>
        <DialogContent elevated className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center justify-between gap-2">
              <span>Invoice #{invoice.invoice_number}</span>
              <div className="flex flex-wrap gap-2">
                {canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowEditDialog(true)}
                    className="bg-accent hover:bg-accent/80 text-accent-foreground"
                  >
                    <Pencil className="h-4 w-4 mr-1" /> Edit
                  </Button>
                )}
                {!canEdit && isCompletedAppointment && onRequestUnlock && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={onRequestUnlock}
                    className="bg-primary/5 hover:bg-primary/10 text-primary border-primary/20"
                  >
                    <Lock className="h-4 w-4 mr-1" /> Unlock to Edit
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => handleSendInvoice('whatsapp')} disabled={!!sendingVia}>
                  {sendingVia === 'whatsapp' ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4 mr-1" />}
                  WhatsApp
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleSendInvoice('email')} disabled={!!sendingVia}>
                  {sendingVia === 'email' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4 mr-1" />}
                  Email
                </Button>
                <DocLanguageSelect />
                <Button variant="outline" size="sm" onClick={() => handleExport('print')} disabled={!!exporting}>
                  {exporting === 'print' ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Printer className="h-4 w-4 mr-1" />} Print
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('pdf')} disabled={!!exporting}>
                  {exporting === 'pdf' ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Download className="h-4 w-4 mr-1" />} PDF
                </Button>
              </div>
            </DialogTitle>
          </DialogHeader>

          <div className="p-2 overflow-x-auto bg-background">
            <StandardInvoiceDocument model={model} />
          </div>
        </DialogContent>
      </Dialog>

      <InvoiceEditDialog
        open={showEditDialog}
        onClose={() => setShowEditDialog(false)}
        invoice={invoice}
        onSaved={() => onInvoiceUpdated?.()}
      />
    </>
  );
};
