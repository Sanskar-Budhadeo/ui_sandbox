import React from 'react';
import { useClinic } from '@/hooks/useClinic';
import { BranchManagementModule } from '@/shared/components/branch';

export default function BranchManagement() {
  const { clinic } = useClinic();

  return (
    <div className="space-y-6">
      <BranchManagementModule
        clinicId={clinic?.id}
        manageWorkforceRoute={(branchId) => `/clinic-admin/workforce?branch=${branchId}`}
        subtitle="Import branches in bulk, set operational status, and manage branch workforce."
      />
    </div>
  );
}
