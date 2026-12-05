import React from 'react';
import { useClinic } from '@/hooks/useClinic';
import { DoctorManagementModule } from '@/shared/components/doctor/DoctorManagementModule';

export default function DoctorManagement() {
  const { clinic, loading } = useClinic();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <DoctorManagementModule 
      clinicId={clinic?.id} 
      isSuperAdmin={false}
      baseDetailPath="/clinic-admin/doctors"
    />
  );
}
