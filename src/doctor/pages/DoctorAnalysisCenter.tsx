import React from 'react';
import { useDoctorAuth } from '../hooks/useDoctorAuth';
import { PatientAnalysisCenter } from '@/components/doctor/analysis/PatientAnalysisCenter';

export default function DoctorAnalysisCenter() {
  const { isDoctor, loading } = useDoctorAuth();

  if (loading) {
    return (
      <div className="w-full space-y-6">
        <div className="animate-pulse space-y-6">
          <div className="h-16 bg-muted rounded-lg"></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-48 bg-muted rounded-lg"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!isDoctor) {
    return null;
  }

  return (
    <div className="w-full space-y-6">
      <PatientAnalysisCenter />
    </div>
  );
}