import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useKioskAuth } from '@/hooks/useKioskAuth';
import { PredictionScanCapture } from '@/components/scans/PredictionScanCapture';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2 } from 'lucide-react';

export const KioskPredictionScanPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { kioskSession } = useKioskAuth();

  const patientId = params.get('patientId');
  const [patient, setPatient] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!patientId) { setLoading(false); return; }
      const { data } = await supabase.from('profiles').select('id, full_name').eq('id', patientId).single();
      setPatient(data);
      setLoading(false);
    })();
  }, [patientId]);

  if (loading) return <div className="py-12 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></div>;
  if (!patientId) {
    return (
      <div className="min-h-[350px] flex items-center justify-center py-12 p-4">
        <div className="text-center">
          <p className="text-muted-foreground mb-4">Select a patient from the kiosk dashboard first.</p>
          <Button onClick={() => navigate('/kiosk/dashboard')}><ArrowLeft className="w-4 h-4 mr-2" /> Back</Button>
        </div>
      </div>
    );
  }

  const kd: any = (kioskSession as any) || {};

  return (
    <div className="w-full bg-background p-4">
      <Button variant="ghost" size="sm" onClick={() => navigate('/kiosk/dashboard')} className="mb-2">
        <ArrowLeft className="w-4 h-4 mr-2" /> Back
      </Button>
      <PredictionScanCapture
        patientId={patientId}
        patientName={patient?.full_name}
        doctorId={null}
        clinicId={kd?.clinic_id || null}
        branchId={kd?.branch_id || null}
        source="kiosk"
        onCreated={(scanId) => navigate(`/kiosk/prediction/report/${scanId}`)}
        onCancel={() => navigate('/kiosk/dashboard')}
      />
    </div>
  );
};

export default KioskPredictionScanPage;
