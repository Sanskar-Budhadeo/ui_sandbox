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
      <DialogContent className="max-w-4xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-5 py-4 bg-[#0a0a0a] text-white border-b border-emerald-500/20 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <ScanLine className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-base font-semibold text-white">
                Upload Scanned Case Sheet (AI OCR)
              </DialogTitle>
              <DialogDescription className="text-xs text-white/65">
                Upload historical case sheets (PDF or image). AI extracts patient demographics,
                diagnosis, medications, and visit dates to file directly into the patient's record.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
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
