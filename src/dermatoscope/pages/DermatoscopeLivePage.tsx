import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Camera, Sparkles, User, ArrowRight, Scan, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { DermatoscopeLayout } from '../components/DermatoscopeLayout';
import { PatientQuickSelect } from '../components/PatientQuickSelect';
import { LiveCaptureSession } from '../components/LiveCaptureSession';
import { SESSION_TYPE_BASELINE, SESSION_TYPE_FOLLOW_UP, type SessionType } from '../lib/sessionTypes';

interface SelectedPatient {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  appointmentId?: string;
  isWalkIn?: boolean;
}

type LiveType = 'skin' | 'hair';

export const DermatoscopeLivePage: React.FC = () => {
  const navigate = useNavigate();
  const { doctorProfile, user } = useDoctorAuth();
  const { toast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [patient, setPatient] = useState<SelectedPatient | null>(null);
  const [type, setType] = useState<LiveType | null>(null);
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => {
    if (doctorProfile?.clinic_id) setClinicId(doctorProfile.clinic_id);
    if (doctorProfile?.default_branch_id) setBranchId(doctorProfile.default_branch_id);
  }, [doctorProfile]);

  const startLive = async () => {
    if (!patient || !type) return;
    setPreparing(true);
    try {
      // Decide baseline vs follow_up safely: only mark follow_up when a prior
      // baseline of the same scan type exists for this patient. Otherwise the
      // row would be an orphan follow_up.
      let sessionType: SessionType = SESSION_TYPE_BASELINE;
      let baselineSessionId: string | null = null;
      if (!patient.isWalkIn) {
        const { data: priorBaseline } = await supabase
          .from('patient_scan_sessions')
          .select('id')
          .eq('patient_id', patient.id)
          .eq('session_type', SESSION_TYPE_BASELINE)
          .contains('required_analyses', [type])
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (priorBaseline?.id) {
          sessionType = SESSION_TYPE_FOLLOW_UP;
          baselineSessionId = priorBaseline.id;
        }
      }

      const { data: session, error } = await supabase
        .from('patient_scan_sessions')
        .insert({
          patient_id: patient.id,
          doctor_id: user?.id,
          branch_id: branchId,
          session_type: sessionType,
          baseline_session_id: baselineSessionId,
          session_status: 'active',
          required_analyses: [type],
          session_category: 'clinical',
          appointment_id: patient.appointmentId ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      setSessionId(session.id);
      setStep(3);
    } catch (e: any) {
      console.error('Could not start session:', {
        code: e?.code,
        message: e?.message,
        details: e?.details,
        hint: e?.hint,
      });
      toast({
        title: 'Could not start session',
        description: e?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setPreparing(false);
    }
  };

  const handleComplete = (analysisId: string) => {
    if (!type) return;
    navigate(`/dermatoscope/report/${type}/${analysisId}?patientId=${patient?.id}&sessionId=${sessionId}`);
  };

  if (step === 3 && sessionId && patient && type) {
    return (
      <LiveCaptureSession
        type={type}
        patientId={patient.id}
        doctorId={user?.id || ''}
        sessionId={sessionId}
        onComplete={handleComplete}
        onCancel={() => {
          setStep(2);
          setSessionId(null);
        }}
      />
    );
  }

  return (
    <DermatoscopeLayout title="Live Scan">
      <div className="p-3 pb-6 space-y-3 max-w-lg mx-auto w-full">
        {/* Step 1 - Patient */}
        <Card className={cn(step !== 1 && 'opacity-60')}>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">1</span>
              <h2 className="text-sm font-semibold">Select Patient</h2>
            </div>
            {step === 1 ? (
              <>
                <PatientQuickSelect
                  doctorId={user?.id || ''}
                  clinicId={clinicId}
                  branchId={branchId}
                  selectedPatient={patient}
                  onPatientSelect={setPatient}
                />
                <Button
                  className="w-full"
                  disabled={!patient}
                  onClick={() => setStep(2)}
                >
                  Continue <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{patient?.full_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {patient?.isWalkIn ? 'Walk-in' : 'Scheduled'}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => { setStep(1); setType(null); }}>
                  Change
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Step 2 - Type */}
        <Card className={cn(step < 2 && 'opacity-40 pointer-events-none')}>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">2</span>
              <h2 className="text-sm font-semibold">Choose Live Type</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(['skin', 'hair'] as LiveType[]).map((t) => {
                const isActive = type === t;
                return (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    className={cn(
                      'relative rounded-2xl p-4 border-2 transition-all text-left',
                      isActive
                        ? 'border-primary bg-primary/5 shadow-md'
                        : 'border-border bg-card hover:border-primary/40'
                    )}
                  >
                    <div
                      className={cn(
                        'w-12 h-12 rounded-xl flex items-center justify-center mb-2',
                        'bg-primary/10'
                      )}
                    >
                      {t === 'skin' ? (
                        <Scan className={cn('w-6 h-6', 'text-primary')} />
                      ) : (
                        <Sparkles className={cn('w-6 h-6', 'text-primary')} />
                      )}
                    </div>
                    <p className="font-semibold text-sm">{t === 'skin' ? 'Skin' : 'Hair'}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {t === 'skin' ? 'Lesion / patch analysis' : 'Scalp & follicle scan'}
                    </p>
                    {isActive && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-primary flex items-center justify-center">
                        <svg className="w-3 h-3 text-primary-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <Button
              className="w-full h-12"
              disabled={!type || preparing}
              onClick={startLive}
            >
              {preparing ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Preparing...</>
              ) : (
                <><Camera className="w-4 h-4 mr-2" /> Start Live Capture</>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </DermatoscopeLayout>
  );
};

export default DermatoscopeLivePage;
