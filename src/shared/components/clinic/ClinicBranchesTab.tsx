import React from 'react';
import { BranchManagementModule } from '@/shared/components/branch/BranchManagementModule';

export interface ClinicBranchesTabProps {
  clinicId: string;
}

export const ClinicBranchesTab: React.FC<ClinicBranchesTabProps> = ({ clinicId }) => {
  return <BranchManagementModule clinicId={clinicId} />;
};

export default ClinicBranchesTab;
