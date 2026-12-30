import React from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { PatientBillingSheet } from '@/components/billing/PatientBillingSheet';

const PatientBillingPage: React.FC = () => {
  const { patientId } = useParams<{ patientId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const caseSheetId = searchParams.get('caseSheetId') || undefined;

  if (!patientId) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Patient ID not provided</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <PatientBillingSheet
        patientId={patientId}
        caseSheetId={caseSheetId}
        onBack={() => navigate(-1)}
      />
    </div>
  );
};

export default PatientBillingPage;
