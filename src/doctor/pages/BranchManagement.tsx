import React from 'react';
import { useDoctorAuth } from '../hooks/useDoctorAuth';
import { BranchManagementModule } from '@/shared/components/branch';

export const BranchManagement = () => {
  const { user } = useDoctorAuth();

  return (
    <div className="space-y-6 max-w-6xl">
      <BranchManagementModule
        doctorId={user?.id}
        showBulkImport={false}
        subtitle="Manage your clinic branches, active locations, and branch contacts"
      />
    </div>
  );
};

export default BranchManagement;
