import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import CasesheetScanImport from './CasesheetScanImport';
import { ScanLine } from 'lucide-react';

export interface CasesheetScanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialPatientId?: string | null;
  initialPatientName?: string | null;
  onSaved?: (patientId: string) => void;
}

export const CasesheetScanDialog: React.FC<CasesheetScanDialogProps> = ({
  open,
  onOpenChange,
  initialPatientId,
  initialPatientName,
  onSaved,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-4 sm:p-6 overflow-hidden">
        <DialogHeader className="pb-2 border-b">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600">
              <ScanLine className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold">
                Upload Scanned Case Sheet (AI OCR)
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Upload historical case sheets (PDF or image). AI extracts patient demographics,
                diagnosis, medications, and visit dates to file directly into the patient's record.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-2 pr-1">
          <CasesheetScanImport
            initialPatientId={initialPatientId}
            initialPatientName={initialPatientName}
            onSaved={(pid) => {
              onSaved?.(pid);
            }}
            onClose={() => onOpenChange(false)}
            embedded
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CasesheetScanDialog;
