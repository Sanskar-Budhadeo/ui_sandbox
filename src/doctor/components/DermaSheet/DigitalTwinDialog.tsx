import React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { DigitalTwinViewer } from '@/components/digital-twin/DigitalTwinViewer';

interface DigitalTwinDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  doctorId: string;
  clinicId?: string;
}

export const DigitalTwinDialog: React.FC<DigitalTwinDialogProps> = ({
  open,
  onOpenChange,
  patientId,
  doctorId,
  clinicId
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] max-h-[95vh] w-full h-[90vh] p-0 overflow-hidden">
        <div className="h-full w-full overflow-auto">
          <DigitalTwinViewer
            patientId={patientId}
            doctorId={doctorId}
            clinicId={clinicId}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};
