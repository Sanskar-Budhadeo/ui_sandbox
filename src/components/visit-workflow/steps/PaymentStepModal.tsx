import React from 'react';
import { QuickCollectSheet } from '@/components/billing/QuickCollectSheet';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

/**
 * Bespoke Payment modal — uses the same QuickCollectSheet shown by the calendar
 * header, pre-filtered to this patient's open invoices.
 */
const PaymentStepModal: React.FC<StepModalProps> = ({
  open, onClose, patientId, onCompleted, clinicId,
}) => {
  return (
    <QuickCollectSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCompleted();
          onClose();
        }
      }}
      patientId={patientId}
      clinicId={clinicId || undefined}
      onCollected={() => {
        onCompleted();
        onClose();
      }}
    />
  );
};

export default PaymentStepModal;
