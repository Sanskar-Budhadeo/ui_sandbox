import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ExternalLink } from 'lucide-react';
import { ProcedureBookingWizard } from '@/doctor/components/procedures/booking/ProcedureBookingWizard';
import { targetRoute } from '@/lib/visitWorkflow';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

/**
 * Inline Procedure Booking modal. Mounts the wizard directly inside the parent
 * React tree so it reuses the existing auth/BranchContext/QueryClient instead
 * of cold-booting a second React app inside an iframe.
 */
const ProcedureStepModal: React.FC<StepModalProps> = ({
  open, onClose, patientId, appointmentId, onCompleted,
}) => {
  const url = targetRoute('patient_procedure', { patientId, appointmentId });

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      onCompleted();
      onClose();
    }
  };

  const handleDone = () => {
    onCompleted();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-w-6xl w-[95vw] h-[88vh] p-0 flex flex-col gap-0 z-popup"
        overlayClassName="z-popup"
      >
        <DialogHeader className="px-4 py-3 border-b flex flex-row items-center justify-between space-y-0">
          <DialogTitle className="text-base">Procedure Booking</DialogTitle>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 mr-8"
            onClick={() => window.open(url, '_blank', 'noopener')}
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open in new tab
          </Button>
        </DialogHeader>
        <div className="flex-1 min-h-0 overflow-hidden">
          <ProcedureBookingWizard
            initialPatientId={patientId}
            onDone={handleDone}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProcedureStepModal;
