import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useGPAuth } from '../hooks/useGPAuth';
import { supabase } from '@/integrations/supabase/client';
import { GPPatientList } from '../components/GPPatientList';
import { MediKnoLogo } from '@/components/mobile/MediknoLogo';
import { ScanTypeSelector } from '@/shared/components/scan/ScanTypeSelector';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SCAN_TAXONOMY, getSubcategories } from '@/shared/lib/scan/scanTaxonomy';

import {
  Camera, LogOut, User, Loader2, Stethoscope, ArrowRight, ArrowLeft, Check, Send,
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SelectedPatient {
  id: string;
  full_name: string;
  email?: string;
  phone?: string;
}

type Step = 1 | 2 | 3;

const SCAN_LABELS: Record<string, string> = {
  facial: 'Facial Analysis',
  hair: 'Hair Analysis',
  skin: 'Targeted Skin Analysis',
};

export const GPDashboard: React.FC = () => {
  const { clinic } = useClinic();
  const navigate = useNavigate();
  const { gpProfile, user } = useGPAuth();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>(1);
  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(null);
  const [selectedScanType, setSelectedScanType] = useState<string>('');
  const [selectedRegion, setSelectedRegion] = useState<string>('');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>('');
  const [isCreatingSession, setIsCreatingSession] = useState(false);


  const handleStartScan = async () => {
    if (!selectedPatient || !selectedScanType) return;
    setIsCreatingSession(true);
    try {
      const { startScanSession } = await import('@/lib/startScanSession');
      const { resolveCurrentAppointmentId } = await import('@/lib/scan-session');
      const resolvedAppointmentId = user?.id
        ? await resolveCurrentAppointmentId(selectedPatient.id, user.id, clinic?.id).catch(() => null)
        : null;

      const { sessionId } = await startScanSession({
        clinicId: clinic?.id,
        patientId: selectedPatient.id,
        scanType: selectedScanType,
        sessionType: 'baseline',
        appointmentId: resolvedAppointmentId,
      });

      const regionQs = selectedRegion ? `&region=${encodeURIComponent(selectedRegion)}` : '';
      const subQs = selectedSubcategory ? `&subcategory=${encodeURIComponent(selectedSubcategory)}` : '';
      navigate(
        `/gp/scan?patientId=${selectedPatient.id}&sessionId=${sessionId}&type=${selectedScanType}${regionQs}${subQs}`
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

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/portal-login');
  };

  const canProceed = (step === 1 && !!selectedPatient) || (step === 2 && !!selectedScanType);

  return (
    <div className="w-full bg-background pb-16">
      <div className="sticky top-0 z-nav bg-card border-b border-border px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <MediKnoLogo size="sm" animated={false} />
            <div className="h-6 w-px bg-border" />
            <div className="flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-primary" />
              <span className="font-semibold text-foreground">GP Portal</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              <User className="w-3 h-3 mr-1" />
              {gpProfile?.full_name || 'GP'}
            </Badge>
            <Button variant="ghost" size="sm" onClick={() => navigate('/gp/referrals')}>
              <Send className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="p-4 pb-28 max-w-lg mx-auto w-full">
        <div className="flex items-center gap-1.5 mb-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-muted'}`}
            />
          ))}
        </div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground mb-2">
          Step {step} of 3
        </p>

        <Card>
          <CardContent className="p-4 space-y-3">
            {step === 1 && (
              <>
                <div>
                  <h2 className="text-base font-semibold">Select Patient</h2>
                  <p className="text-xs text-muted-foreground">Pick a patient to scan</p>
                </div>
                <GPPatientList
                  gpProfileId={gpProfile?.id || ''}
                  gpUserId={user?.id || ''}
                  selectedPatient={selectedPatient}
                  onPatientSelect={(p) => {
                    setSelectedPatient(p);
                    if (p) setTimeout(() => setStep(2), 150);
                  }}
                />
              </>
            )}

            {step === 2 && (
              <>
                <div>
                  <h2 className="text-base font-semibold">Select Scan Type</h2>
                  <p className="text-xs text-muted-foreground">Choose the analysis</p>
                </div>
                <ScanTypeSelector
                  selectedType={selectedScanType}
                  onTypeSelect={(t) => {
                    setSelectedScanType(t);
                    setTimeout(() => setStep(3), 120);
                  }}
                  disabled={false}
                />
              </>
            )}

            {step === 3 && selectedPatient && (
              <>
                <div>
                  <h2 className="text-base font-semibold">Ready to Scan</h2>
                  <p className="text-xs text-muted-foreground">Confirm and start</p>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <div className="w-9 h-9 bg-primary/10 rounded-full flex items-center justify-center">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{selectedPatient.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {SCAN_LABELS[selectedScanType] || selectedScanType}
                    </p>
                  </div>
                </div>

                {/* Body region + sub-category so the scan screen can skip the diagram */}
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
              </>
            )}

          </CardContent>
        </Card>
      </div>

      <div className="fixed bottom-0 left-0 right-0 p-3 bg-background/95 backdrop-blur border-t border-border">
        <div className="max-w-lg mx-auto flex gap-2">
          {step > 1 && (
            <Button
              variant="outline"
              className="h-12 px-4"
              onClick={() => setStep((s) => Math.max(1, s - 1) as Step)}
              disabled={isCreatingSession}
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
          )}
          {step < 3 ? (
            <Button
              className="flex-1 h-12 text-base font-semibold"
              disabled={!canProceed}
              onClick={() => setStep((s) => Math.min(3, s + 1) as Step)}
            >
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
    </div>
  );
};

export default GPDashboard;
