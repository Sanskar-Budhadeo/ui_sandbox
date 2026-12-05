import React, { useState } from 'react';
import { DocumentCaptureDialog } from '@/doctor/components/DermaSheet/DocumentCaptureDialog';
import { useDocumentUpload } from '@/doctor/hooks/useDocumentUpload';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { bcaQueryKeys } from '@/doctor/hooks/useBcaReports';
import { bcaSource } from '@/lib/storage/bcaSource';

interface BcaUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  doctorId: string;
  clinicId?: string;
  caseSheetId?: string | null;
  sessionId?: string | null;
  appointmentId?: string | null;
  onComplete?: () => void;
}

/**
 * Shared dialog to capture or upload a BCA (Body Composition Analysis) report.
 * Wraps DocumentCaptureDialog and triggers the extract-bca-report edge function.
 * Can be used from a case sheet (case_sheet_id set) or from a calendar
 * appointment popup (appointment_id only — case_sheet_id null).
 */
export const BcaUploadDialog: React.FC<BcaUploadDialogProps> = ({
  open,
  onOpenChange,
  patientId,
  doctorId,
  clinicId,
  caseSheetId,
  sessionId,
  appointmentId,
  onComplete,
}) => {
  const { uploadDocument } = useDocumentUpload();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);

  const handleCapture = async (file: File) => {
    setBusy(true);
    try {
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const uploaded = await uploadDocument(
        file,
        { patientId, doctorId, sessionId: sessionId || undefined, caseSheetId: caseSheetId || undefined, clinicId },
        'bca_report'
      );
      if (!uploaded?.file_url) {
        toast.error('Upload failed');
        return;
      }
      const { error } = await supabase.functions.invoke('extract-bca-report', {
        body: {
          patient_id: patientId,
          doctor_id: doctorId,
          clinic_id: clinicId,
          case_sheet_id: caseSheetId || null,
          session_id: sessionId || null,
          appointment_id: appointmentId || null,
          document_id: uploaded.id,
          ...await bcaSource(uploaded.file_url),
          file_type: isPdf ? 'pdf' : 'image',
        },
      });
      if (error) throw error;
      toast.success('BCA report uploaded — extraction running');
      queryClient.invalidateQueries({ queryKey: bcaQueryKeys.byPatient(patientId) });
      if (caseSheetId) queryClient.invalidateQueries({ queryKey: bcaQueryKeys.byCaseSheet(caseSheetId) });
      onComplete?.();
    } catch (e: any) {
      console.error('BCA upload failed', e);
      toast.error(e?.message || 'BCA upload failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DocumentCaptureDialog
      open={open}
      onClose={() => !busy && onOpenChange(false)}
      onCapture={handleCapture}
      title="Capture / Upload BCA Report"
      allowPdf
    />
  );
};

export default BcaUploadDialog;
