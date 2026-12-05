/**
 * ReceiptPrintContent — thermal/compact receipt. Renders the SAME shared
 * invoice document (compact variant) so the printed receipt carries identical
 * information, spelling and amounts to the A4 invoice and the PDF.
 */
import React from 'react';
import { StandardInvoiceDocument } from '@/components/billing/invoice/StandardInvoiceDocument';
import { buildInvoiceDocumentModel } from '@/components/billing/invoice/buildInvoiceDocumentModel';

interface ReceiptItem {
  item_name: string;
  item_type?: string;
  quantity: number;
  unit_price: number;
  tax_percent?: number;
  tax_amount?: number;
  discount_amount?: number;
  hsn_code?: string | null;
  total_amount: number;
}

interface ReceiptPayment {
  payment_method: string;
  amount: number;
  payment_reference?: string | null;
}

interface ReceiptInvoice {
  id?: string;
  invoice_number: string;
  invoice_date?: string;
  created_at?: string;
  subtotal: number;
  discount_amount?: number;
  tax_amount: number;
  cgst_total?: number | null;
  sgst_total?: number | null;
  igst_total?: number | null;
  is_interstate?: boolean | null;
  total_amount: number;
  paid_amount: number;
  balance_amount?: number;
  status: string;
  notes?: string | null;
  patient?: { full_name: string; phone?: string; email?: string; age?: number | null; gender?: string | null; gid?: string | null };
  doctor?: { full_name: string };
  items?: ReceiptItem[];
  payments?: ReceiptPayment[];
}

interface ReceiptPrintContentProps {
  invoice: ReceiptInvoice;
  clinicName?: string;
  clinicGstin?: string;
  clinicAddress?: string;
  logoUrl?: string;
  doctorName?: string | null;
  generatedBy?: string | null;
  terms?: string | null;
}

export const ReceiptPrintContent = React.forwardRef<HTMLDivElement, ReceiptPrintContentProps>(
  ({ invoice, clinicName = 'Medikno Clinic', clinicGstin, clinicAddress, logoUrl, doctorName, generatedBy, terms }, ref) => {
    const model = buildInvoiceDocumentModel({
      invoice: { ...invoice, invoice_date: invoice.invoice_date || invoice.created_at },
      items: invoice.items || [],
      payments: invoice.payments || [],
      clinic: { name: clinicName, gstin: clinicGstin, address: clinicAddress, logoUrl },
      patient: invoice.patient as any,
      doctorName: doctorName || (invoice.doctor?.full_name ? `Dr. ${invoice.doctor.full_name}` : null),
      generatedBy,
      terms,
    });

    return (
      <div ref={ref} className="flex justify-center bg-background p-2">
        <StandardInvoiceDocument model={model} variant="compact" />
      </div>
    );
  },
);

ReceiptPrintContent.displayName = 'ReceiptPrintContent';
