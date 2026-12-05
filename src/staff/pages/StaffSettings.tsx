import React, { useEffect } from 'react';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { useStaffHeaderActions } from '../components/StaffLayout';
import { StaffDefaultBranchSelector } from '../components/StaffDefaultBranchSelector';
import { Settings } from 'lucide-react';

const StaffSettings = () => {
  const { staffProfile } = useStaffAuth();
  const { setTitle } = useStaffHeaderActions();

  useEffect(() => {
    setTitle('Settings');
  }, [setTitle]);

  if (!staffProfile) return null;

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-2">
        <Settings className="h-5 w-5 text-muted-foreground" />
        <h2 className="text-lg font-semibold">Staff Settings</h2>
      </div>

      <StaffDefaultBranchSelector clinicId={staffProfile.clinic_id} />
    </div>
  );
};

export default StaffSettings;
