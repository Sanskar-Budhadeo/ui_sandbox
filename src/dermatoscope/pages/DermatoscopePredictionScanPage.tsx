import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { PredictionScanCapture } from '@/components/scans/PredictionScanCapture';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { DermatoscopeLayout } from '../components/DermatoscopeLayout';

export const DermatoscopePredictionScanPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { doctorProfile, user } = useDoctorAuth();

  const patientId = params.get('patientId');
  const [patient, setPatient] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      if (!patientId) { setLoading(false); return; }
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('id', patientId)
        .single();
      setPatient(data);
      setLoading(false);
    })();
  }, [patientId]);

  const headerLeft = (
    <div className="flex items-center gap-2 min-w-0">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => navigate('/dermatoscope')}
        className="h-8 w-8 text-white/80 hover:text-white hover:bg-white/10"
        aria-label="Back"
      >
        <ArrowLeft className="w-4 h-4" />
      </Button>
      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400/90 leading-none">
          Prediction Scan
        </p>
        <p className="text-sm font-semibold text-white truncate leading-tight">
          {patient?.full_name ?? 'Patient'}
        </p>
      </div>
    </div>
  );

  if (loading) {
    return (
      <DermatoscopeLayout title="Prediction Scan">
        <div className="flex-1 flex items-center justify-center p-8">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      </DermatoscopeLayout>
    );
  }

  if (!patientId) {
    return (
      <DermatoscopeLayout title="Prediction Scan">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="text-center">
            <p className="text-muted-foreground mb-4">
              Missing patient. Select a patient from the dashboard first.
            </p>
            <Button onClick={() => navigate('/dermatoscope')}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
          </div>
        </div>
      </DermatoscopeLayout>
    );
  }

  return (
    <DermatoscopeLayout title="Prediction Scan" headerLeft={headerLeft}>
      <div className="p-3 pb-24 max-w-lg mx-auto w-full">
        <PredictionScanCapture
          patientId={patientId}
          patientName={patient?.full_name}
          doctorId={user?.id}
          clinicId={doctorProfile?.clinic_id || null}
          branchId={doctorProfile?.default_branch_id || null}
          source="dermatoscope"
          onCreated={(scanId) => navigate(`/dermatoscope/prediction/report/${scanId}`)}
          onCancel={() => navigate('/dermatoscope')}
        />
      </div>
    </DermatoscopeLayout>
  );
};

export default DermatoscopePredictionScanPage;
