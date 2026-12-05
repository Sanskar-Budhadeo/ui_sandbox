import React from 'react';
import { SessionWizard } from '@/components/doctor/SessionWizard';

export default function DoctorNewSession() {
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <SessionWizard />
    </div>
  );
}