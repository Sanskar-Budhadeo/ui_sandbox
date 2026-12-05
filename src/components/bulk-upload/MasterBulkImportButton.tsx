/**
 * Drop-in "Bulk Import" button for configuration masters.
 * Reads its column definitions, validation and insert mapping from
 * MASTER_IMPORTERS so each screen only supplies its tenancy context.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Upload } from 'lucide-react';
import { BulkUploadDialog } from './BulkUploadDialog';
import { MASTER_IMPORTERS, type MasterImportKey } from './masterImporters';

interface MasterBulkImportButtonProps {
  entity: MasterImportKey;
  clinicId?: string | null;
  doctorId?: string | null;
  branchId?: string | null;
  onComplete: () => void;
  label?: string;
  size?: 'default' | 'sm' | 'lg' | 'icon';
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  className?: string;
  disabled?: boolean;
  /**
   * Allow importing into a clinic other than the active session's clinic
   * (Super Admin / deployment officer onboarding another clinic).
   */
  allowCrossClinic?: boolean;
}

export function MasterBulkImportButton({
  entity,
  clinicId,
  doctorId,
  branchId = null,
  onComplete,
  label = 'Bulk Import',
  size = 'sm',
  variant = 'outline',
  className,
  disabled,
  allowCrossClinic = false,
}: MasterBulkImportButtonProps) {

  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const spec = MASTER_IMPORTERS[entity];

  if (!spec) return null;

  return (
    <>
      <Button
        size={size}
        variant={variant}
        className={className}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Upload className="h-4 w-4 mr-1.5" />
        {label}
      </Button>

      {open && (
        <BulkUploadDialog
          open={open}
          onClose={() => setOpen(false)}
          entityType={spec.entityType}
          clinicId={clinicId ?? undefined}
          branchId={branchId}
          enforceTenancy={!spec.global && !allowCrossClinic}
          onComplete={() => {
            if (entity === 'branch_business_hours') {
              void queryClient.invalidateQueries({ queryKey: ['business-hours'] });
              void queryClient.invalidateQueries({ queryKey: ['branch-business-hours'] });
            }
            onComplete();
          }}
          templateColumns={spec.columns}
          validateRow={spec.validateRow}
          importData={(rows) => spec.importData(rows, { clinicId, doctorId, branchId })}
        />
      )}
    </>
  );
}
