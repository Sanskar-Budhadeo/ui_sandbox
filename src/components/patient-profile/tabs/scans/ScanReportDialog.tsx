import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExternalLink, Loader2, FileText, Link2, Stethoscope, Pill, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { UnifiedDoctorFacialReport } from '@/components/reports/facial/UnifiedDoctorFacialReport';
import { UnifiedDoctorHairReport } from '@/components/reports/hair/UnifiedDoctorHairReport';
import { TargetedSkinHtmlReport } from '@/components/reports/TargetedSkinHtmlReport';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import { GenerateTreatmentButton } from '@/components/doctor/GenerateTreatmentButton';
import { ScanReportActions } from '@/components/reports/ScanReportActions';

interface Props {
  sessionId: string | null;
  patientId: string;
  onClose: () => void;
}

type ModalityKey = 'facial' | 'hair' | 'targeted';

const ScanReportDialog: React.FC<Props> = ({ sessionId, patientId, onClose }) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { clinic } = useClinic();
  const open = !!sessionId;

  const [loading, setLoading] = useState(true);
  const [facial, setFacial] = useState<any[]>([]);
  const [hair, setHair] = useState<any[]>([]);
  const [targeted, setTargeted] = useState<any[]>([]);
  const [patientName, setPatientName] = useState<string>('');
  const [patientMeta, setPatientMeta] = useState<{ age?: string | number; sex?: string; skinType?: string }>({});
  const [activeTab, setActiveTab] = useState<ModalityKey>('facial');
  const [rxOpen, setRxOpen] = useState(false);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    setLoading(true);
    setFacial([]); setHair([]); setTargeted([]);

    (async () => {
      try {
        const [f, h, t, p] = await Promise.all([
          supabase.from('comprehensive_facial_analysis').select('*').eq('session_id', sessionId).order('created_at', { ascending: false }),
          supabase.from('comprehensive_hair_analysis').select('*').eq('session_id', sessionId).order('created_at', { ascending: false }),
          supabase.from('targeted_skin_analysis').select('*').eq('session_id', sessionId).order('created_at', { ascending: false }),
          supabase.from('profiles').select('full_name, age, birth_date, gender, skin_type').eq('id', patientId).maybeSingle(),
        ]);
        if (cancelled) return;
        const firstErr = (f as any).error || (h as any).error || (t as any).error;
        if (firstErr) {
          console.error('[ScanReportDialog] query error:', firstErr);
          toast.error(`Could not load scan report: ${firstErr.message || 'unknown error'}`);
        }
        const fRows = f.data || [];
        const hRows = h.data || [];
        const tRows = t.data || [];
        setFacial(fRows);
        setHair(hRows);
        setTargeted(tRows);
        const profile = (p.data as any) || {};
        let age: number | undefined = profile.age ?? undefined;
        if (age == null && profile.birth_date) {
          const dob = new Date(profile.birth_date);
          age = Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000));
        }
        setPatientName(profile.full_name || '');
        setPatientMeta({ age, sex: profile.gender, skinType: profile.skin_type });
        if (fRows.length) setActiveTab('facial');
        else if (hRows.length) setActiveTab('hair');
        else if (tRows.length) setActiveTab('targeted');
      } catch (err: any) {
        if (!cancelled) {
          console.error('[ScanReportDialog] fetch threw:', err);
          toast.error(`Could not load scan report: ${err?.message || 'unknown error'}`);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [sessionId, patientId]);

  const available: { key: ModalityKey; label: string; count: number }[] = ([
    { key: 'facial' as const, label: 'Facial', count: facial.length },
    { key: 'hair' as const, label: 'Hair', count: hair.length },
    { key: 'targeted' as const, label: 'Targeted', count: targeted.length },
  ]).filter(m => m.count > 0);

  const buildReportPath = (): string | null => {
    if (!sessionId) return null;
    const qs = `?patientId=${patientId}&sessionId=${sessionId}`;
    if (activeTab === 'targeted' && targeted[0]) {
      return `/doctor/report/skin/${targeted[0].id}?patientId=${patientId}&sessionId=${sessionId}`;
    }
    if (activeTab === 'facial' && facial[0]) {
      return `/doctor/report/facial/${facial[0].id}${qs}`;
    }
    if (activeTab === 'hair' && hair[0]) {
      return `/doctor/report/hair/${hair[0].id}${qs}`;
    }
    return `/doctor/session-report${qs}`;
  };

  const openFullPage = () => {
    const path = buildReportPath();
    if (!path) return;
    // KAN-111: open the full report page in this window (a new tab reloaded the
    // whole app on the same view, which looked like a duplicate). "Copy link"
    // still lets the report be opened on another device.
    onClose();
    navigate(path);
  };

  const copyReportLink = async () => {
    const path = buildReportPath();
    if (!path) return;
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Report link copied — paste it on your laptop browser');
    } catch {
      toast.error('Could not copy link');
    }
  };

  const goToDermsheet = () => {
    onClose();
    navigate(`/doctor/case-sheet/${patientId}${sessionId ? `?sessionId=${sessionId}` : ''}`);
  };

  const openTreatmentPlan = () => setRxOpen(true);

  // Derive a primary diagnosis hint from the active modality's row, for Rx prefill
  const looksLikeDiagnosis = (v: any): v is string => {
    if (typeof v !== 'string') return false;
    const s = v.trim();
    if (s.length < 2 || s.length > 80) return false;
    // Reject recommendation/instruction sentences
    if (/^(obtain|perform|refer|recommend|consider|advise|schedule|arrange|conduct|order|initiate|start|continue|monitor|follow|evaluate|assess|review|repeat|ensure|maintain|apply|prescribe)\b/i.test(s)) return false;
    // Reject anything that reads like a sentence with a verb and multiple clauses
    if (s.split(/\s+/).length > 8) return false;
    if (/[.!?]$/.test(s)) return false;
    return true;
  };
  const pickDiagnosis = (row: any, kind: 'facial' | 'hair' | 'targeted'): string | undefined => {
    if (!row) return undefined;
    const candidates: any[] = [];
    if (kind === 'targeted') {
      candidates.push(
        row.analysis_data?.classification?.primary_prediction,
        row.analysis_data?.primary_diagnosis?.name,
        row.analysis_data?.primary_diagnosis?.condition,
        row.primary_diagnosis,
        row.diagnosis_name,
        row.condition_type,
      );
    } else if (kind === 'facial') {
      candidates.push(
        row.primary_diagnosis?.name,
        row.primary_diagnosis?.condition,
        row.analysis_data?.primary_diagnosis?.name,
        row.analysis_data?.clinical_assessment?.primary_diagnosis?.condition,
      );
    } else {
      candidates.push(
        row.analysis_data?.primary_diagnosis?.name,
        row.analysis_data?.diagnosis,
        row.analysis_data?.clinical_assessment?.primary_diagnosis?.condition,
        row.scalp_condition,
      );
    }
    return candidates.find(looksLikeDiagnosis);
  };

  const reportType: 'facial' | 'hair' | 'skin' =
    activeTab === 'facial' ? 'facial' : activeTab === 'hair' ? 'hair' : 'skin';

  const primaryDiagnosis: string | undefined =
    pickDiagnosis(activeTab === 'facial' ? facial[0] : activeTab === 'hair' ? hair[0] : targeted[0],
      activeTab === 'facial' ? 'facial' : activeTab === 'hair' ? 'hair' : 'targeted')
    || pickDiagnosis(targeted[0], 'targeted')
    || pickDiagnosis(facial[0], 'facial')
    || pickDiagnosis(hair[0], 'hair');

  const reportBodyRef = useRef<HTMLDivElement>(null);

  // Active modality row (used by Generate Treatment Plan AI button + report actions)
  const activeRow =
    activeTab === 'facial' ? facial[0] :
    activeTab === 'hair' ? hair[0] :
    targeted[0];
  const reportTypeForAI: 'facial' | 'hair' | 'skin' =
    activeTab === 'facial' ? 'facial' : activeTab === 'hair' ? 'hair' : 'skin';
  const reportTypeForActions: 'facial' | 'hair' | 'targeted' =
    activeTab === 'facial' ? 'facial' : activeTab === 'hair' ? 'hair' : 'targeted';

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent elevated className="max-w-6xl w-[95vw] h-[92vh] overflow-hidden p-0 flex flex-col">
        <DialogHeader className="px-6 pt-5 pb-3 border-b flex flex-row items-center justify-between gap-2 space-y-0 shrink-0">
          <DialogTitle className="text-base font-semibold">
            Scan Report{patientName ? ` · ${patientName}` : ''}
          </DialogTitle>
          <div className="flex items-center gap-1">
            <ScanReportActions
              analysisData={activeRow}
              reportType={reportTypeForActions}
              patientName={patientName}
              doctorContainerRef={reportBodyRef}
              disabled={available.length === 0}
            />
            <Button variant="ghost" size="sm" onClick={copyReportLink} disabled={available.length === 0} title="Copy report link to paste on another device">
              <Link2 className="h-4 w-4 mr-1" />
              Copy link
            </Button>
            <Button variant="ghost" size="sm" onClick={openFullPage} disabled={available.length === 0}>
              <ExternalLink className="h-4 w-4 mr-1" />
              Open in full page
            </Button>
          </div>
        </DialogHeader>

        <div ref={reportBodyRef} className="flex-1 overflow-y-auto p-4 min-h-0">
          {loading && (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="h-5 w-5 mr-2 animate-spin" /> Loading scan report…
            </div>
          )}

          {!loading && available.length === 0 && (
            <div className="text-center py-16">
              <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
              <h3 className="font-semibold mb-1">No AI analyses found for this scan yet</h3>
              <p className="text-sm text-muted-foreground mb-4">
                The scan was captured but no facial, hair, or targeted analysis is available.
              </p>
              <Button size="sm" variant="outline" onClick={() => navigate(`/doctor/analysis/${patientId}`)}>
                Run analysis
              </Button>
            </div>
          )}

          {!loading && available.length > 0 && (
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as ModalityKey)}>
              {available.length > 1 && (
                <TabsList className="mb-4">
                  {available.map(m => (
                    <TabsTrigger key={m.key} value={m.key}>
                      {m.label}{m.count > 1 ? ` (${m.count})` : ''}
                    </TabsTrigger>
                  ))}
                </TabsList>
              )}

              {facial.length > 0 && (
                <TabsContent value="facial" className="space-y-6">
                  {facial.map((row) => (
                    <UnifiedDoctorFacialReport
                      key={row.id}
                      analysis={{ ...row, clinic_id: row.clinic_id || clinic?.id, patient_id: row.patient_id || patientId, session_id: row.session_id || sessionId }}
                      patientName={patientName}
                      mode="full"
                      showClinicalActions={true}
                    />
                  ))}
                </TabsContent>
              )}

              {hair.length > 0 && (
                <TabsContent value="hair" className="space-y-6">
                  {hair.map((row) => (
                    <UnifiedDoctorHairReport
                      key={row.id}
                      analysis={{ ...row, clinic_id: row.clinic_id || clinic?.id, patient_id: row.patient_id || patientId, session_id: row.session_id || sessionId }}
                      patientName={patientName}
                      mode="full"
                      showClinicalActions={true}
                    />
                  ))}
                </TabsContent>
              )}

              {targeted.length > 0 && (
                <TabsContent value="targeted" className="space-y-6">
                  {targeted.map((row) => (
                    <TargetedSkinHtmlReport
                      key={row.id}
                      htmlReport={row.html_report || '<p>No report data available</p>'}
                      patientName={patientName}
                      analysisData={{ ...row, clinic_id: row.clinic_id || clinic?.id, patient_id: row.patient_id || patientId, session_id: row.session_id || sessionId }}
                      patientId={patientId}
                      patientAge={patientMeta.age}
                      patientSex={patientMeta.sex}
                      patientSkinType={patientMeta.skinType}
                      sessionId={sessionId || undefined}
                    />
                  ))}
                </TabsContent>
              )}
            </Tabs>
          )}
        </div>

        {/* Sticky clinical action footer */}
        <div className="border-t bg-background px-6 py-3 flex items-center justify-between gap-2 shrink-0 flex-wrap">
          <Button variant="ghost" size="sm" onClick={onClose}>
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Profile
          </Button>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={goToDermsheet} disabled={!patientId}>
              <Stethoscope className="h-4 w-4 mr-1" /> Open in Dermsheet
            </Button>
            <Button variant="outline" size="sm" onClick={openTreatmentPlan} disabled={!user?.id || available.length === 0}>
              <Pill className="h-4 w-4 mr-1" /> Generate Prescription
            </Button>
            {user?.id && activeRow?.id && (
              <GenerateTreatmentButton
                reportId={activeRow.id}
                reportType={reportTypeForAI}
                patientId={patientId}
                doctorId={user.id}
                sessionId={sessionId || undefined}
              />
            )}
          </div>
        </div>
      </DialogContent>

      {/* Treatment plan / Rx generator */}
      {user?.id && (
        <QuickPrescriptionDialog
          open={rxOpen}
          onOpenChange={setRxOpen}
          patientId={patientId}
          patientName={patientName}
          doctorId={user.id}
          sessionId={sessionId || undefined}
          reportType={reportType}
          diagnosisFromAnalysis={primaryDiagnosis}
        />
      )}
    </Dialog>
  );
};

export default ScanReportDialog;
