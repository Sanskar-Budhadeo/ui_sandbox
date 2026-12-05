import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ProcedureBookingWizard } from '@/doctor/components/procedures/booking/ProcedureBookingWizard';

export default function ProcedureBooking() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefilledPatientId = searchParams.get('patientId');

  return (
    <ProcedureBookingWizard
      initialPatientId={prefilledPatientId}
      onDone={() => navigate('/doctor/calendar')}
    />
  );
}
