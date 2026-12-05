import { ScanReportLanguageSelect } from '@/shared/components/settings/ScanReportLanguageSelect';
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { PatientQuickSelect } from '../components/PatientQuickSelect';
import { AddPatientSheet } from '../components/AddPatientSheet';
import { UserPlus } from 'lucide-react';
import { ScanTypeSelector } from '../components/ScanTypeSelector';
import { DermatoscopeLayout } from '../components/DermatoscopeLayout';
import {
  Camera,
  User,
  Loader2,
  Zap,
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { inferScanType, SCAN_LABELS as SCAN_TYPE_LABELS } from '../lib/inferScanType';
import { SCAN_TAXONOMY, getSubcategories, inferRegion, regionToScanType } from '../lib/scanTaxonomy';
import { SESSION_TYPE_BASELINE, SESSION_TYPE_FOLLOW_UP } from '../lib/sessionTypes';
import { startScanSession } from '@/lib/startScanSession';
import { RemoteScanInbox } from '../components/RemoteScanInbox';


interface SelectedPatient {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
  appointmentId?: string;
  isWalkIn?: boolean;
}

interface BaselineOption {
  id: string;
  created_at: string;
  required_analyses: string[] | null;
}

type SessionMode = 'baseline' | 'follow_up';
type Step = 1 | 2 | 3 | 4;

export const DermatoscopeDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { doctorProfile, user } = useDoctorAuth();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>(1);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(null);
  const [selectedScanType, setSelectedScanType] = useState<string>('');
  const [autoInferredScanType, setAutoInferredScanType] = useState<string | null>(null);
  const [inferenceReason, setInferenceReason] = useState<string | null>(null);
  const [inferenceAlternates, setInferenceAlternates] = useState<string[]>([]);
  const [sessionMode, setSessionMode] = useState<SessionMode>('baseline');
  const [selectedBaselineId, setSelectedBaselineId] = useState<string>('');
  const [baselines, setBaselines] = useState<BaselineOption[]>([]);
  const [loadingBaselines, setLoadingBaselines] = useState(false);
  const [isCreatingSession, setIsCreatingSession] = useState(false);
  const [clinicId, setClinicId] = useState<string | null>(null);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string>('');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('');

  useEffect(() => {
    if (!doctorProfile?.id) return;
    if (doctorProfile.clinic_id) setClinicId(doctorProfile.clinic_id);
    if (doctorProfile.default_branch_id) setBranchId(doctorProfile.default_branch_id);
  }, [doctorProfile]);

  // Reset downstream state when patient changes
  useEffect(() => {
    setSelectedScanType('');
    setAutoInferredScanType(null);
    setInferenceReason(null);
    setInferenceAlternates([]);
    setSessionMode('baseline');
    setSelectedBaselineId('');
    setBaselines([]);
    setSelectedRegion('');
    setSelectedSubcategory('');
  }, [selectedPatient?.id]);

  // When a patient is selected, try to auto-infer scan type from appointment/procedure
  useEffect(() => {
    const inferFromAppointment = async () => {
      if (!selectedPatient?.appointmentId) return;
      const { data: appt } = await supabase
        .from('appointments')
        .select('appointment_type, notes')
        .eq('id', selectedPatient.appointmentId)
        .maybeSingle();

      // Pull all mapped services + procedure categories for richer context
      const { data: services } = await supabase
        .from('appointment_services')
        .select('service_name, procedure_id')
        .eq('appointment_id', selectedPatient.appointmentId);

      const procedureIds = (services || [])
        .map((s: any) => s.procedure_id)
        .filter(Boolean) as string[];

      let procedures: Array<{ name?: string | null; category?: string | null }> = [];
      if (procedureIds.length) {
        const { data: procs } = await supabase
          .from('procedure_types')
          .select('type_name')
          .in('id', procedureIds);
        procedures = (procs || []).map((p: any) => ({ name: p.type_name }));
      }

      const result = inferScanType({
        appointmentType: appt?.appointment_type,
        appointmentNotes: appt?.notes,
        procedures,
        services: (services || []).map((s: any) => ({ name: s.service_name })),
      });

      if (result.scanType) {
        setAutoInferredScanType(result.scanType);
        setSelectedScanType(result.scanType);
        setInferenceReason(result.reason);
        setInferenceAlternates(result.alternates);
      }

      // Anatomical region + sub-category inference from the same text corpus.
      const regionHit = inferRegion(
        appt?.appointment_type,
        appt?.notes,
        ...procedures.map((p) => p.name || ''),
        ...(services || []).map((s: any) => s.service_name || ''),
      );
      if (regionHit.region) {
        setSelectedRegion(regionHit.region);
        if (regionHit.subcategory) setSelectedSubcategory(regionHit.subcategory);
      }
    };
    inferFromAppointment();
  }, [selectedPatient?.id, selectedPatient?.appointmentId]);

  // When scan type changes, refresh baseline options
  useEffect(() => {
    const fetchBaselines = async () => {
      if (!selectedPatient?.id || !selectedScanType || selectedScanType === 'prediction') {
        setBaselines([]);
        return;
      }
      if (!clinicId) { setBaselines([]); return; }
      setLoadingBaselines(true);
      const { data } = await supabase
        .from('patient_scan_sessions')
        .select('id, created_at, required_analyses')
        .eq('patient_id', selectedPatient.id)
        .eq('clinic_id', clinicId)
        .eq('session_type', 'baseline')
        .contains('required_analyses', [selectedScanType])
        .order('created_at', { ascending: false })
        .limit(20);
      setBaselines((data ?? []) as BaselineOption[]);
      setLoadingBaselines(false);
    };
    fetchBaselines();
    setSessionMode('baseline');
    setSelectedBaselineId('');
  }, [selectedPatient?.id, selectedScanType, clinicId]);

  const isPrediction = selectedScanType === 'prediction';
  const [referenceOnly, setReferenceOnly] = useState(false);
  const hasBaselines = baselines.length > 0;

  const goNext = () => {
    if (step === 1 && !selectedPatient) return;
    if (step === 2 && !selectedScanType) return;
    // Prediction: skip session-type step
    if (step === 2 && isPrediction) return setStep(4);
    if (step === 3 && sessionMode === 'follow_up' && !selectedBaselineId) return;
    setStep(((step + 1) as Step));
  };

  const goBack = () => {
    if (step === 4 && isPrediction) return setStep(2);
    setStep(Math.max(1, step - 1) as Step);
  };

  const handleStartScan = async () => {
    if (!selectedPatient || !selectedScanType) return;

    if (selectedScanType === 'prediction') {
      navigate(`/dermatoscope/prediction?patientId=${selectedPatient.id}`);
      return;
    }

    setIsCreatingSession(true);
    try {
      const isFollowUp = sessionMode === 'follow_up' && !!selectedBaselineId;

      const { sessionId, appointmentId } = await startScanSession({
        patientId: selectedPatient.id,
        scanType: selectedScanType,
        sessionType: isFollowUp ? SESSION_TYPE_FOLLOW_UP : SESSION_TYPE_BASELINE,
        baselineSessionId: isFollowUp ? selectedBaselineId : null,
        appointmentId: selectedPatient.isWalkIn ? null : selectedPatient.appointmentId ?? null,
        branchId,
        clinicId,
      });

      const regionQs = selectedRegion ? `&region=${encodeURIComponent(selectedRegion)}` : '';
      const subQs = selectedSubcategory ? `&subcategory=${encodeURIComponent(selectedSubcategory)}` : '';
      const aptQs = (appointmentId ? `&appointmentId=${appointmentId}` : '') + (referenceOnly ? '&mode=reference' : '');
      navigate(
        `/dermatoscope/scan?patientId=${selectedPatient.id}&sessionId=${sessionId}&type=${selectedScanType}${aptQs}${regionQs}${subQs}`
      );

    } catch (error: any) {
      console.error('Error creating session:', {
        code: error?.code,
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
      });
      toast({
        title: 'Failed to start scan session',
        description: error?.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsCreatingSession(false);
    }
  };

  const totalSteps = isPrediction ? 3 : 4;
  const displayStep = step === 4 && isPrediction ? 3 : step;

  const canProceed = useMemo(() => {
    if (step === 1) return !!selectedPatient;
    if (step === 2) return !!selectedScanType;
    if (step === 3) return sessionMode === 'baseline' || !!selectedBaselineId;
    return true;
  }, [step, selectedPatient, selectedScanType, sessionMode, selectedBaselineId]);

  return (
    <DermatoscopeLayout title="Dermatoscope">
      <div className="p-3 pb-28 max-w-lg mx-auto w-full">
        {step === 1 && <RemoteScanInbox clinicId={clinicId} userId={user?.id} />}
        {/* Live Scan hero (only on step 1) */}
        {step === 1 && (
          <button
            onClick={() => navigate('/dermatoscope/live')}
            className="group relative w-full text-left rounded-2xl p-4 mb-3 overflow-hidden bg-[#0a0a0a] text-white shadow-lg active:scale-[0.99] transition-transform border border-emerald-500/30"
          >
            <div className="absolute -top-8 -left-6 w-40 h-40 bg-emerald-500/25 rounded-full blur-3xl" />
            <div className="absolute -bottom-8 -right-6 w-32 h-32 bg-emerald-500/20 rounded-full blur-2xl" />
            <div className="relative flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center backdrop-blur-sm">
                <Zap className="w-6 h-6 text-emerald-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400/90">New</p>
                <p className="font-semibold text-base">Live Scan</p>
                <p className="text-xs text-white/70">Multi-image skin & hair capture</p>
              </div>
              <ArrowRight className="w-5 h-5 text-emerald-400" />
            </div>
          </button>
        )}

        {/* Progress bar */}
        <div className="flex items-center gap-1.5 mb-3">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i + 1 <= displayStep ? 'bg-primary' : 'bg-muted'
              }`}
            />
          ))}
        </div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground mb-2">
          Step {displayStep} of {totalSteps}
        </p>

        <Card>
          <CardContent className="p-4 space-y-3">
            {step === 1 && (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold">Select Patient</h2>
                    <p className="text-xs text-muted-foreground">Choose from appointments or walk-in</p>
                  </div>
                  <Button size="sm" variant="outline" className="h-9 shrink-0" onClick={() => setAddOpen(true)}>
                    <UserPlus className="w-4 h-4 mr-1" /> New patient
                  </Button>
                </div>
                <PatientQuickSelect
                  doctorId={user?.id || ''}
                  clinicId={clinicId}
                  branchId={branchId}
                  selectedPatient={selectedPatient}
                  onPatientSelect={(p) => {
                    setSelectedPatient(p);
                    if (p) setTimeout(() => setStep(2), 150);
                  }}
                />
                <AddPatientSheet
                  open={addOpen}
                  onOpenChange={setAddOpen}
                  doctorId={user?.id || ''}
                  clinicId={clinicId}
                  branchId={branchId}
                  onCreated={(p) => {
                    setSelectedPatient(p as any);
                    setTimeout(() => setStep(2), 150);
                  }}
                />
              </>
            )}

            {step === 2 && (
              <>
                <div>
                  <h2 className="text-base font-semibold">Select Scan Type</h2>
                  {autoInferredScanType ? (
                    <div className="mt-1 rounded-md border border-primary/30 bg-primary/5 p-2 space-y-1">
                      <p className="text-xs text-primary flex items-start gap-1">
                        <Sparkles className="w-3 h-3 mt-0.5 shrink-0" />
                        <span>
                          <span className="font-medium">
                            Auto-selected: {SCAN_TYPE_LABELS[autoInferredScanType]}
                          </span>
                          {inferenceReason && (
                            <span className="block text-[11px] text-primary/80 mt-0.5">
                              {inferenceReason}
                            </span>
                          )}
                        </span>
                      </p>
                      {inferenceAlternates.length > 0 && (
                        <p className="text-[11px] text-muted-foreground">
                          Other matches:{' '}
                          {inferenceAlternates
                            .map((s) => SCAN_TYPE_LABELS[s] || s)
                            .join(', ')}{' '}
                          — tap to override.
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Pick the analysis to perform</p>
                  )}
                </div>
                <ScanTypeSelector
                  selectedType={selectedScanType}
                  onTypeSelect={(t) => {
                    setSelectedScanType(t);
                    setTimeout(() => setStep(t === 'prediction' ? 4 : 3), 120);
                  }}
                  disabled={false}
                />
              </>
            )}

            {step === 3 && !isPrediction && (
              <>
                <div>
                  <h2 className="text-base font-semibold">Session Type</h2>
                  <p className="text-xs text-muted-foreground">Baseline or a comparison follow-up</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button type="button" variant={referenceOnly ? 'outline' : 'default'} className="h-auto py-2 flex-col" onClick={() => setReferenceOnly(false)}>
                    <span className="text-sm">Scan &amp; Analyse</span><span className="text-[10px] opacity-80">AI report</span>
                  </Button>
                  <Button type="button" variant={referenceOnly ? 'default' : 'outline'} className="h-auto py-2 flex-col" onClick={() => setReferenceOnly(true)}>
                    <span className="text-sm">Keep photos only</span><span className="text-[10px] opacity-80">No AI, no credits</span>
                  </Button>
                </div>
                <Select
                  value={sessionMode}
                  onValueChange={(v: SessionMode) => {
                    setSessionMode(v);
                    if (v === 'baseline') setSelectedBaselineId('');
                  }}
                >
                  <SelectTrigger className="h-11">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="baseline">Baseline (new)</SelectItem>
                    <SelectItem value="follow_up" disabled={!hasBaselines}>
                      Follow-up {hasBaselines ? `(${baselines.length} available)` : '(no baseline)'}
                    </SelectItem>
                  </SelectContent>
                </Select>

                {sessionMode === 'follow_up' && (
                  <div>
                    <p className="text-xs text-muted-foreground mb-1.5">Compare against baseline</p>
                    <Select value={selectedBaselineId} onValueChange={setSelectedBaselineId}>
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder={loadingBaselines ? 'Loading...' : 'Select baseline'} />
                      </SelectTrigger>
                      <SelectContent>
                        {baselines.map((b) => (
                          <SelectItem key={b.id} value={b.id}>
                            {format(new Date(b.created_at), 'dd MMM yyyy, h:mm a')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </>
            )}

            {step === 4 && selectedPatient && (
              <>
                <div>
                  <h2 className="text-base font-semibold">Ready to Scan</h2>
                  <p className="text-xs text-muted-foreground">Review and start</p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                    <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center">
                      <User className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{selectedPatient.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {selectedPatient.isWalkIn ? 'Walk-in' : 'Scheduled'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50">
                    <Badge variant="secondary" className="text-xs">
                      {SCAN_TYPE_LABELS[selectedScanType] || selectedScanType}
                    </Badge>
                    {!isPrediction && (
                      <Badge variant="outline" className="text-xs">
                        {sessionMode === 'follow_up' ? 'Follow-up' : 'Baseline'}
                      </Badge>
                    )}
                  </div>

                  {/* Body region + sub-category (optional, driven by SCAN_TAXONOMY) */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[11px] text-muted-foreground mb-1">Body region</p>
                      <Select
                        value={selectedRegion}
                        onValueChange={(v) => {
                          setSelectedRegion(v);
                          setSelectedSubcategory('');
                        }}
                      >
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder="Auto" />
                        </SelectTrigger>
                        <SelectContent>
                          {SCAN_TAXONOMY.map((r) => (
                            <SelectItem key={r.region} value={r.region}>{r.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground mb-1">Sub-category</p>
                      <Select
                        value={selectedSubcategory}
                        onValueChange={setSelectedSubcategory}
                        disabled={!selectedRegion || getSubcategories(selectedRegion).length === 0}
                      >
                        <SelectTrigger className="h-10">
                          <SelectValue placeholder={!selectedRegion ? '—' : (getSubcategories(selectedRegion).length === 0 ? 'N/A' : 'Select')} />
                        </SelectTrigger>
                        <SelectContent>
                          {getSubcategories(selectedRegion).map((s) => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <ScanReportLanguageSelect className="mt-2" />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Footer action bar */}
      <div
        className="sticky bottom-0 z-20 p-3 bg-background/95 backdrop-blur border-t border-border mt-auto"
      >
        <div className="w-full flex gap-2">
          {step > 1 && (
            <Button variant="outline" className="h-12 px-4" onClick={goBack} disabled={isCreatingSession}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
          )}
          {step < 4 ? (
            <Button className="flex-1 h-12 text-base font-semibold" disabled={!canProceed} onClick={goNext}>
              Continue <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          ) : (
            <Button
              className="flex-1 h-12 text-base font-semibold"
              disabled={isCreatingSession}
              onClick={handleStartScan}
            >
              {isCreatingSession ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Starting...</>
              ) : (
                <><Camera className="w-4 h-4 mr-2" /> Start Scan <Check className="w-4 h-4 ml-2" /></>
              )}
            </Button>
          )}
        </div>
      </div>
    </DermatoscopeLayout>
  );
};

export default DermatoscopeDashboard;
