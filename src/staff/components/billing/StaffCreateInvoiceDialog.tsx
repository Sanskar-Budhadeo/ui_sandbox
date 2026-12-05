import { QuickInvoiceSheet } from '@/components/billing/QuickInvoiceSheet';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchId?: string | null;
  clinicId: string;
  patientId?: string;
  patientName?: string;
  appointmentId?: string;
  onInvoiceCreated: () => void;
}

export const StaffCreateInvoiceDialog = ({ open, onOpenChange, branchId, clinicId, patientId, patientName, appointmentId, onInvoiceCreated }: Props) => {
  // Sanitize branchId: empty string or falsy must be null to prevent Postgres type error (invalid input syntax for type uuid: "")
  const sanitizedBranchId = (branchId && branchId.trim() !== '') ? branchId : null;

  return (
    <QuickInvoiceSheet
      open={open}
      onOpenChange={onOpenChange}
      clinicId={clinicId}
      branchId={sanitizedBranchId}
      patientId={patientId}
      patientName={patientName}
      appointmentId={appointmentId}
      showAttribution={false}
      onInvoiceCreated={() => onInvoiceCreated()}
    />
  );
};
