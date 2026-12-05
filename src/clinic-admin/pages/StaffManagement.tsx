import React from 'react';
import { useClinic } from '@/hooks/useClinic';
import { useBranchFilter } from '../hooks/useBranchFilter';
import { StaffManagementModule } from '@/shared/components/staff/StaffManagementModule';

export default function StaffManagement() {
  const { clinic, loading } = useClinic();
  const { selectedBranchId } = useBranchFilter();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <StaffManagementModule
      clinicId={clinic?.id}
      selectedBranchId={selectedBranchId}
      isSuperAdmin={false}
    />
  );
}
