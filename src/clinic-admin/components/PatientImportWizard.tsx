import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Upload } from 'lucide-react';
import BulkImportPatientsDialog from '@/components/doctor/BulkImportPatientsDialog';
import { useAuth } from '@/contexts/AuthContext';

export const PatientImportWizard: React.FC<{ onDone?: () => void }> = ({ onDone }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen(true)}>
        <Upload className="h-4 w-4" /> Import
      </Button>
      <BulkImportPatientsDialog
        open={open}
        onOpenChange={setOpen}
        doctorId={user?.id}
        onCompleted={onDone}
      />
    </>
  );
};
export default PatientImportWizard;
