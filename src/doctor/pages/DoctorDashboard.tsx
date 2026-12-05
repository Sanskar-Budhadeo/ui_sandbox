import React, { useEffect } from 'react';
import { useDoctorAuth } from '../hooks/useDoctorAuth';
import { DoctorShiftCockpit } from '@/doctor/components/dashboard/DoctorShiftCockpit';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { MediKnoAssistant } from '@/components/doctor/MediKnoAssistant';
import { useBranchContext } from '@/contexts/BranchContext';
import { MyRemindersCard } from '@/components/team/MyRemindersCard';

export default function DoctorDashboard() {
  const { isDoctor, loading, doctorProfile, user } = useDoctorAuth();
  const { setActions, clearActions } = useDoctorHeaderActions();
  const { selectedBranchId } = useBranchContext();

  const doctorName = doctorProfile?.clinic_name || user?.email?.split('@')[0] || 'Doctor';

  useEffect(() => {
    setActions(
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground hidden sm:inline-block">
          {new Date().toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric'
          })}
        </span>
      </div>
    );
    return () => clearActions();
  }, [setActions, clearActions]);

  if (loading) {
    return (
      <div className="p-4 animate-pulse space-y-4">
        <div className="h-20 bg-muted rounded-lg"></div>
        <div className="h-28 bg-muted rounded-lg"></div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-80 bg-muted rounded-lg"></div>
          <div className="h-80 bg-muted rounded-lg"></div>
        </div>
      </div>
    );
  }

  if (!isDoctor) {
    return null;
  }

  return (
    <div className="space-y-4 tablet-safe-surface">
      <MyRemindersCard patientPath={(id) => `/doctor/patient/${id}`} allPath={null} />
      <DoctorShiftCockpit selectedBranchId={selectedBranchId} />
      <MediKnoAssistant />
    </div>
  );
}