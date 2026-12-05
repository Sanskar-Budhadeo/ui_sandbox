import React from 'react';
import { useParams } from 'react-router-dom';
import { DigitalTwinViewer } from '@/components/digital-twin/DigitalTwinViewer';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';

export default function DigitalTwinPage() {
  const { patientId } = useParams();
  const { user, doctorProfile } = useDoctorAuth();

  if (!patientId || !user?.id) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Invalid patient or session</p>
      </div>
    );
  }

  return (
    <DigitalTwinViewer
      patientId={patientId}
      doctorId={user.id}
      clinicId={doctorProfile?.clinic_id || undefined}
    />
  );
}
