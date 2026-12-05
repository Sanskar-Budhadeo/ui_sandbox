import React from 'react';
import { StaffManagementModule } from '@/shared/components/staff/StaffManagementModule';

export const StaffManagement = () => {
  return <StaffManagementModule isSuperAdmin={true} />;
};

export default StaffManagement;
