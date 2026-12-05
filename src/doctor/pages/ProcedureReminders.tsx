import React from 'react';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { ProcedureRemindersModule } from '@/shared/components/procedures';

export default function ProcedureReminders() {
  const { user } = useDoctorAuth();

  return (
    <div className="space-y-6">
      <ProcedureRemindersModule
        doctorId={user?.id}
        subtitle="Manage upcoming and delivered reminders for your scheduled procedures"
      />
    </div>
  );
}
