import React from 'react';
import { DoctorManagementModule } from '@/shared/components/doctor/DoctorManagementModule';
import { useAdminAuth } from '@/hooks/useAdminAuth';

export const DoctorManagement = () => {
  const { isSuperAdmin, isDeploymentOfficer } = useAdminAuth();
  return (
    <DoctorManagementModule
      isSuperAdmin={isSuperAdmin}
      canResetPassword={isSuperAdmin || isDeploymentOfficer}
      baseDetailPath="/admin/doctors"
    />
  );
};

export default DoctorManagement;
