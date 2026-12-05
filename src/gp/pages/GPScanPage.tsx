import React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { UnifiedScanRouter } from '@/shared/components/scan/UnifiedScanRouter';
import { useGPAuth } from '../hooks/useGPAuth';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LeprosyScreeningWizard } from '@/components/leprosy/LeprosyScreeningWizard';

export const GPScanPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useGPAuth();
  
  const patientId = searchParams.get('patientId');
  const sessionId = searchParams.get('sessionId');
  const analysisType = searchParams.get('type');

  const handleScanComplete = (analysisId: string) => {
    let reportUrl = '';
    
    if (analysisType === 'facial') {
      reportUrl = `/gp/report/facial/${analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
    } else if (analysisType === 'hair') {
      reportUrl = `/gp/report/hair/${analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
    } else if (analysisType === 'skin') {
      reportUrl = `/gp/report/skin/${analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
    }
    
    if (reportUrl) {
      navigate(reportUrl);
    } else {
      navigate('/gp');
    }
  };

  const handleCancel = () => {
    navigate('/gp');
  };

  if (!patientId || !sessionId) {
    return (
      <div className="min-h-[350px] flex items-center justify-center py-12 p-4">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Missing session parameters</p>
          <Button onClick={() => navigate('/gp')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  if (analysisType === 'leprosy') {
    return (
      <div className="w-full bg-background">
        <LeprosyScreeningWizard
          patientId={patientId}
          doctorId={user?.id}
          sessionId={sessionId}
          view="doctor"
          source="gp"
          onCancel={handleCancel}
          onDone={() => navigate('/gp')}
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
        isDermatoscopeMode={false}
        onScanComplete={handleScanComplete}
        onCancel={handleCancel}
      />
    </div>
  );
};

export default GPScanPage;
