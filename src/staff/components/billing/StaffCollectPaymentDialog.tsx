import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: {
    id: string;
    invoice_number: string;
    total_amount: number;
    paid_amount: number;
    clinic_id?: string;
    patient_name?: string;
  } | null;
  onPaymentCollected: () => void;
}

/** Compatibility adapter: reception uses the same collector as all other portals. */
export const StaffCollectPaymentDialog = ({ open, onOpenChange, invoice, onPaymentCollected }: Props) => {
  if (!invoice) return null;
  return <QuickCollectSheet open={open} onOpenChange={onOpenChange} invoiceId={invoice.id}
    clinicId={invoice.clinic_id} onCollected={onPaymentCollected} />;
};
