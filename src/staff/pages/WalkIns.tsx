import React, { useEffect } from 'react';
import { BranchProvider, useBranchContext } from '@/contexts/BranchContext';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { useStaffHeaderActions } from '../components/StaffLayout';
import { WalkInTracker } from '../components/walkins/WalkInTracker';

const WalkInsInner = () => {
  const { staffProfile } = useStaffAuth();
  const { selectedBranchId } = useBranchContext();
  const { setTitle } = useStaffHeaderActions();

  useEffect(() => {
    setTitle('Walk-ins');
  }, [setTitle]);

  if (!staffProfile) return null;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Track every walk-in from arrival to booking. Call, register and book without leaving this screen.
      </p>
      <WalkInTracker clinicId={staffProfile.clinic_id} branchId={selectedBranchId} />
    </div>
  );
};

const WalkIns = () => (
  <BranchProvider>
    <WalkInsInner />
  </BranchProvider>
);

export default WalkIns;
