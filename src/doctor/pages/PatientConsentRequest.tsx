import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PatientConsentApprovalDialog } from '@/components/patient/PatientConsentApprovalDialog';
import { Card } from '@/components/ui/card';
import { Loader2, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function PatientConsentRequest() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const consentId = searchParams.get('id');
  const [approved, setApproved] = useState(false);

  const { data: consentData, isLoading } = useQuery({
    queryKey: ['consent-request', consentId],
    queryFn: async () => {
      if (!consentId) throw new Error('No consent ID provided');

      const { data, error } = await supabase
        .from('patient_marketing_consent')
        .select(`
          *,
          patient:profiles!patient_id (
            id,
            full_name,
            email
          ),
          doctor:profiles!doctor_id (
            id,
            full_name
          )
        `)
        .eq('id', consentId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!consentId
  });

  if (!consentId) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center p-4">
        <Card className="p-6 text-center">
          <p className="text-muted-foreground">Invalid consent request</p>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!consentData) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center p-4">
        <Card className="p-6 text-center">
          <p className="text-muted-foreground">Consent request not found</p>
        </Card>
      </div>
    );
  }

  if (consentData.consent_given) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center p-4">
        <Card className="p-6 text-center space-y-4 max-w-md">
          <div className="mx-auto w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center">
            <CheckCircle className="h-8 w-8 text-green-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold mb-2">Already Approved</h2>
            <p className="text-sm text-muted-foreground">
              You have already approved this consent request.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (approved) {
    return (
      <div className="min-h-[100dvh] bg-background flex items-center justify-center p-4">
        <Card className="p-6 text-center space-y-4 max-w-md">
          <div className="mx-auto w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center">
            <CheckCircle className="h-8 w-8 text-green-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold mb-2">Consent Approved!</h2>
            <p className="text-sm text-muted-foreground">
              Thank you for approving the marketing consent request.
            </p>
          </div>
          <Button onClick={() => window.close()}>Close</Button>
        </Card>
      </div>
    );
  }

  return (
    <PatientConsentApprovalDialog
      consent={consentData}
      doctorName={consentData.doctor.full_name || 'Your Doctor'}
      patientName={consentData.patient.full_name || 'Patient'}
      onApprove={() => setApproved(true)}
      onDecline={() => navigate('/doctor')}
    />
  );
}
