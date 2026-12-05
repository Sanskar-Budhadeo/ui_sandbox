import React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { UnifiedScanRouter } from '@/components/doctor/UnifiedScanRouter';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { completeDermatoscopeScan } from '@/lib/remoteScan';
import { CancerScreeningCapture } from '@/components/cancer/CancerScreeningCapture';
import { ReferencePhotoCapture } from '@/dermatoscope/components/ReferencePhotoCapture';
import { LeprosyScreeningWizard } from '@/components/leprosy/LeprosyScreeningWizard';


export const DermatoscopeScanPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, doctorProfile } = useDoctorAuth();
  
  const patientId = searchParams.get('patientId');
  const sessionId = searchParams.get('sessionId');
  const analysisType = searchParams.get('type');
  const appointmentId = searchParams.get('appointmentId');
  const requestId = searchParams.get('requestId');
  const clinicId = doctorProfile?.clinic_id || sessionStorage.getItem('clinicId') || undefined;

  const handleScanComplete = (analysisId: string, analysisData: any) => {
    console.log('✅ Dermatoscope scan complete:', { analysisId, analysisType, appointmentId });
    
    // Navigate to DERMATOSCOPE report page (mobile-optimized, no dashboard wrapper)
    if (requestId) void completeDermatoscopeScan(requestId, analysisId);
    let reportUrl = '';
    
    if (analysisType === 'facial') {
      reportUrl = `/dermatoscope/report/facial/${analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
    } else if (analysisType === 'hair') {
      reportUrl = `/dermatoscope/report/hair/${analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
    } else if (analysisType === 'skin') {
      reportUrl = `/dermatoscope/report/skin/${analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
    }
    
    if (reportUrl) {
      navigate(reportUrl);
    } else {
      navigate('/dermatoscope');
    }
  };

  const handleCancel = () => {
    navigate('/dermatoscope');
  };

  if (!patientId || !sessionId) {
    return (
      <div className="min-h-[350px] flex items-center justify-center py-12 p-4">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Missing session parameters</p>
          <Button onClick={() => navigate('/dermatoscope')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  if (searchParams.get('mode') === 'reference') {
    return <ReferencePhotoCapture patientId={patientId} sessionId={sessionId} doctorId={user?.id} clinicId={clinicId}
      onDone={() => { if (requestId) void completeDermatoscopeScan(requestId); navigate('/dermatoscope'); }} />;
  }

  if (analysisType === 'leprosy') {
    return (
      <div className="w-full bg-background">
        <LeprosyScreeningWizard
          patientId={patientId}
          doctorId={user?.id}
          sessionId={sessionId}
          view="dermatoscope"
          source="dermatoscope"
          onCancel={handleCancel}
          onDone={() => { if (requestId) void completeDermatoscopeScan(requestId); navigate('/dermatoscope'); }}
        />
      </div>
    );
  }

  if (analysisType === 'cancer') {
    return (
      <div className="w-full bg-background p-4">
        <Button variant="ghost" size="sm" onClick={handleCancel} className="mb-2">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back
        </Button>
        <CancerScreeningCapture
          patientId={patientId}
          doctorId={user?.id}
          clinicId={clinicId}
          sessionId={sessionId}
          source="dermatoscope"
          onDone={() => { if (requestId) void completeDermatoscopeScan(requestId); navigate('/dermatoscope'); }}
        />
      </div>
    );
  }

  return (
    <div className="w-full bg-background">
      <UnifiedScanRouter
        patientId={patientId}
        sessionId={sessionId}
        analysisType={analysisType}
        isDermatoscopeMode={true}
        appointmentId={appointmentId}
        onScanComplete={handleScanComplete}
        onCancel={handleCancel}
      />
    </div>
  );
};

export default DermatoscopeScanPage;
