import React, { useEffect } from 'react';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { ProcedureRemindersModule } from '@/shared/components/procedures';

const ProcedureReminders = () => {
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();

  useEffect(() => {
    setActions(null);
    return () => clearActions();
  }, []);

  return (
    <div className="space-y-6">
      <ProcedureRemindersModule
        clinicId={clinicId || undefined}
        selectedBranchId={selectedBranchId || undefined}
        subtitle="View and manage procedure follow-up reminders across all clinic branches"
      />
    </div>
  );
};

export default ProcedureReminders;