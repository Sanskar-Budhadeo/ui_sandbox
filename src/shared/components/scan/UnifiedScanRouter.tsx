import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ComprehensiveFacialScanInterface } from '@/components/doctor/ComprehensiveFacialScanInterface';
import { ComprehensiveHairScanInterface } from '@/components/doctor/ComprehensiveHairScanInterface';
import { TargetedSkinScanInterface } from '@/components/doctor/TargetedSkinScanInterface';
import { DoctorScanHeader } from '@/components/doctor/DoctorScanHeader';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useActivePractitioner } from '@/contexts/ActivePractitionerContext';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import DoctorReports from '@/doctor/pages/DoctorReports';
import { LeprosyScreeningWizard } from '@/components/leprosy/LeprosyScreeningWizard';
import { resolveReportAutoSendStatus } from '@/hooks/useClinicReportAutoSend';
import {
  Eye,
  Scissors,
  Stethoscope,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  AlertCircle,
  Camera,
  FileText,
  ScanSearch
} from 'lucide-react';

interface AnalysisType {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  color: string;
  component: React.ComponentType<any>;
}

const analysisTypes: AnalysisType[] = [
  {
    id: 'facial',
    name: 'Facial Analysis',
    description: 'Comprehensive facial dermatological assessment',
    icon: Eye,
    color: 'text-category-skin',
    component: ComprehensiveFacialScanInterface
  },
  {
    id: 'hair',
    name: 'Hair Analysis',
    description: 'Detailed trichological scalp and hair assessment',
    icon: Scissors,
    color: 'text-category-hair',
    component: ComprehensiveHairScanInterface
  },
  {
    id: 'skin',
    name: 'Targeted Skin Analysis',
    description: 'Focused skin condition analysis',
    icon: Stethoscope,
    color: 'text-category-skin',
    component: TargetedSkinScanInterface
  },
  {
    id: 'leprosy',
    name: 'Leprosy Screening',
    description: 'Guided questions, patch, face & earlobe photos with a combined report',
    icon: ScanSearch,
    color: 'text-category-skin',
    // Rendered via LeprosyScreeningWizard below, not this component.
    component: TargetedSkinScanInterface
  }
];

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
  };
  consent_given: boolean;
  created_at: string;
}

interface UnifiedScanRouterProps {
  patientId?: string;
  sessionId?: string;
  sessionType?: string | null;
  analysisType?: string | null;
  isKioskMode?: boolean;
  isDermatoscopeMode?: boolean;
  kioskId?: string | null;
  appointmentId?: string | null;
  onScanComplete?: (analysisId: string, analysisData: any) => void;
  onCancel?: () => void;
}

export const UnifiedScanRouter: React.FC<UnifiedScanRouterProps> = ({
  patientId: propPatientId,
  sessionId: propSessionId,
  sessionType: propSessionType,
  analysisType: propAnalysisType,
  isKioskMode: propIsKioskMode = false,
  isDermatoscopeMode: propIsDermatoscopeMode = false,
  kioskId: propKioskId,
  appointmentId: propAppointmentId,
  onScanComplete,
  onCancel
}) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isDoctor, loading: doctorLoading, user: doctorUser } = useDoctorAuth();
  const { toast } = useToast();
  
  // Use props if provided, otherwise fall back to URL params
  const patientId = propPatientId || searchParams.get('patientId');
  const sessionId = propSessionId || searchParams.get('sessionId');
  const analysisType = propAnalysisType || searchParams.get('type');
  const sessionType = propSessionType || searchParams.get('sessionType');
  const isKioskMode = propIsKioskMode || searchParams.get('kioskMode') === 'true';
  const isDermatoscopeMode = propIsDermatoscopeMode || searchParams.get('dermatoscopeMode') === 'true';
  const { activePractitioner } = useActivePractitioner();
  const kioskId = propKioskId || searchParams.get('kioskId');
  const appointmentId = propAppointmentId || searchParams.get('appointmentId');
  
  const [patientData, setPatientData] = useState<any>(null);
  const [sessionData, setSessionData] = useState<any>(null);
  const [existingAnalysis, setExistingAnalysis] = useState<any>(null);
  const [selectedAnalysisType, setSelectedAnalysisType] = useState<string>(analysisType || '');
  const [isLoading, setIsLoading] = useState(true);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [showRetryConfirmation, setShowRetryConfirmation] = useState(false);

  useEffect(() => {
    if (patientId && sessionId) {
      loadSessionData();
    } else if (patientId && !sessionId && doctorUser) {
      // Launched without a sessionId (e.g. AI Scan step from consultation drawer).
      // Auto-resolve or create a scan session for this appointment/patient.
      resolveOrCreateSession();
    } else if (!patientId && !doctorLoading) {
      // Nothing to load — surface the "Invalid Session" card instead of an
      // infinite spinner.
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId, sessionId, appointmentId, doctorUser?.id, doctorLoading]);

  const resolveOrCreateSession = async () => {
    if (!patientId || !doctorUser) return;
    setIsLoading(true);
    try {
      let existing: any = null;

      if (appointmentId) {
        const { data } = await supabase
          .from('patient_scan_sessions')
          .select('id, patient_id, appointment_id')
          .eq('appointment_id', appointmentId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        existing = data;
      }

      if (!existing) {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const { data } = await supabase
          .from('patient_scan_sessions')
          .select('id, patient_id')
          .eq('patient_id', patientId)
          .in('session_status', ['active', 'in_progress'])
          .gte('created_at', startOfDay.toISOString())
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        existing = data;
      }

      let resolvedSessionId = existing?.id as string | undefined;

      if (!resolvedSessionId) {
        let clinicId: string | null = null;
        let branchId: string | null = null;
        let doctorIdForSession: string | null = null;

        if (appointmentId) {
          const { data: appt } = await supabase
            .from('appointments')
            .select('clinic_id, branch_id, doctor_id')
            .eq('id', appointmentId)
            .maybeSingle();
          clinicId = (appt as any)?.clinic_id ?? null;
          branchId = (appt as any)?.branch_id ?? null;
          doctorIdForSession = (appt as any)?.doctor_id ?? null;
        }

        // Dermatoscope: save the scan under the doctor who unlocked with their PIN.
        // The session keeps the clinic, so every doctor in the clinic still sees it.
        if (isDermatoscopeMode && activePractitioner?.userId) {
          doctorIdForSession = activePractitioner.userId;
        }

        if (!doctorIdForSession) {
          doctorIdForSession = doctorUser.id;
        }
        if (!clinicId) {
          const { data: dp } = await supabase
            .from('doctor_profiles')
            .select('clinic_id')
            .eq('user_id', doctorUser.id)
            .limit(1)
            .maybeSingle();
          clinicId = (dp as any)?.clinic_id ?? null;
        }

        if (!doctorIdForSession) {
          throw new Error('Could not resolve doctor profile to start a scan session.');
        }

        const { data: created, error: createErr } = await supabase
          .from('patient_scan_sessions')
          .insert({
            patient_id: patientId,
            doctor_id: doctorIdForSession,
            appointment_id: appointmentId ?? null,
            clinic_id: clinicId,
            branch_id: branchId,
            session_type: 'baseline',
            session_category: 'clinical',
            session_status: 'active',
          })
          .select('id')
          .single();

        if (createErr) throw createErr;
        resolvedSessionId = created!.id as string;
      }

      const params = new URLSearchParams(searchParams);
      params.set('patientId', patientId);
      params.set('sessionId', resolvedSessionId!);
      if (appointmentId) params.set('appointmentId', appointmentId);
      navigate(`${window.location.pathname}?${params.toString()}`, { replace: true });
    } catch (error) {
      console.error('Error resolving scan session:', error);
      toast({
        title: 'Could not start scan session',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedAnalysisType && sessionId && patientId) {
      checkForExistingAnalysis();
    }
  }, [selectedAnalysisType, sessionId, patientId]);

  // Handle retry flow
  useEffect(() => {
    if (sessionType === 'retry' && existingAnalysis && !showRetryConfirmation) {
      setShowRetryConfirmation(true);
    }
  }, [sessionType, existingAnalysis, showRetryConfirmation]);

  const loadSessionData = async () => {
    if (!patientId || !sessionId) return;
    
    setIsLoading(true);
    try {
      // Load patient data — retry once to handle RLS replication lag after kiosk registration
      const fetchProfile = async () =>
        supabase
          .from('profiles')
          .select('id, full_name, email, phone')
          .eq('id', patientId)
          .maybeSingle();

      let { data: patientData, error: patientError } = await fetchProfile();
      if (!patientError && !patientData) {
        // Ride out possible read-replica lag (same strategy as session fetch below)
        await new Promise((resolve) => setTimeout(resolve, 600));
        ({ data: patientData, error: patientError } = await fetchProfile());
      }

      if (patientError) throw patientError;

      if (!patientData) {
        throw new Error('Patient not found');
      }


      // Load session data — retry once on empty result to ride out
      // RLS replication lag for freshly-linked kiosk patients.
      const fetchSession = async () => {
        const r = await supabase
          .from('patient_scan_sessions')
          .select('*')
          .eq('id', sessionId)
          .maybeSingle();
        return r;
      };

      let { data: sessionData, error: sessionError } = await fetchSession();
      if (!sessionError && !sessionData) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        ({ data: sessionData, error: sessionError } = await fetchSession());
      }

      if (sessionError) throw sessionError;

      if (!sessionData) {
        throw new Error(
          `Session not found (id=${sessionId}). The patient may not be linked to this doctor — contact admin.`
        );
      }

      // Source of truth: if the URL's patientId disagrees with the session's
      // patient_id (e.g. stale URL after switching patients), correct the URL
      // so all downstream calls — including the edge-function insert — use
      // the canonical id. The DB trigger also enforces this, but fixing the
      // URL keeps the UI consistent.
      if (sessionData.patient_id && sessionData.patient_id !== patientId) {
        console.warn(
          `[UnifiedScanRouter] URL patientId ${patientId} does not match session.patient_id ${sessionData.patient_id} — correcting URL`
        );
        const params = new URLSearchParams(searchParams);
        params.set('patientId', sessionData.patient_id);
        navigate(`${window.location.pathname}?${params.toString()}`, { replace: true });
        toast({
          title: 'Patient corrected',
          description: "Used the patient on this scan session's record.",
        });
        return; // loadSessionData will re-run with the new patientId
      }

      setPatientData(patientData);
      setSessionData(sessionData);
      
      // If no analysis type specified, check session's required analyses
      if (!selectedAnalysisType && sessionData.required_analyses && Array.isArray(sessionData.required_analyses) && sessionData.required_analyses.length > 0) {
        setSelectedAnalysisType(String(sessionData.required_analyses[0]));
      }
    } catch (error) {
      console.error('Error loading session data:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load session data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const checkForExistingAnalysis = async () => {
    if (!sessionId || !patientId || !selectedAnalysisType) return;
    
    try {
      let analysisData = null;
      
      if (selectedAnalysisType === 'skin') {
        const { data } = await supabase
          .from('targeted_skin_analysis')
          .select('id')
          .eq('session_id', sessionId)
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        analysisData = data;
      } else if (selectedAnalysisType === 'facial') {
        const { data } = await supabase
          .from('comprehensive_facial_analysis')
          .select('id')
          .eq('session_id', sessionId)
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        analysisData = data;
      } else if (selectedAnalysisType === 'hair') {
        const { data } = await supabase
          .from('comprehensive_hair_analysis')
          .select('id')
          .eq('session_id', sessionId)
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        analysisData = data;
      }
      
      setExistingAnalysis(analysisData);
    } catch (error) {
      console.log('No existing analysis found:', error);
      setExistingAnalysis(null);
    }
  };

  const handleAnalysisTypeChange = (type: string) => {
    setSelectedAnalysisType(type);
    // Update URL to reflect selection
    const newParams = new URLSearchParams(searchParams);
    newParams.set('type', type);
    navigate(`${isDermatoscopeMode ? '/dermatoscope/scan' : '/doctor/scan'}?${newParams.toString()}`, { replace: true });
  };

  const handleScanSuccess = async (analysisId: string, analysisData: any) => {
    try {
      console.log('✅ Scan success:', { analysisId, analysisData, selectedAnalysisType, isKioskMode, appointmentId, hasCallback: !!onScanComplete });
      
      // Centralized completion: marks session AND propagates to appointment
      // (ai_scan_status, ai_scan_completed_at, ai_scan_session_id, status=scan_done)
      let stampedAppointmentId: string | null = null;
      if (sessionId) {
        try {
          const { completeScanSession } = await import('@/lib/scan-session');
          const res = await completeScanSession(sessionId, {
            analysisId,
            advanceAppointmentStatus: true,
          });
          stampedAppointmentId = res?.appointmentId ?? null;
        } catch (error) {
          console.error('❌ Error completing scan session:', error);
        }
      }

      // Dermatoscope-mode fallback: if we have an appointmentId but the session
      // wasn't linked to it, still stamp the appointment directly.
      if (appointmentId && stampedAppointmentId !== appointmentId) {
        try {
          console.log('📅 Updating appointment with linked analysis:', { appointmentId, analysisId });
          await supabase
            .from('appointments')
            .update({
              ai_scan_status: 'completed',
              ai_scan_completed_at: new Date().toISOString(),
              linked_analysis_id: analysisId,
              status: 'scan_done'
            })
            .eq('id', appointmentId);
          console.log('✅ Appointment updated successfully');
        } catch (error) {
          console.error('❌ Error updating appointment:', error);
        }
      }
      
      // 🚀 Auto-trigger background AI generation (non-blocking, parallel execution)
      // In kiosk mode, use doctor from session; otherwise use current user
      const triggerId = isKioskMode ? sessionData?.doctor_id : doctorUser?.id;
      if (sessionId && patientId && triggerId) {
        console.log('🤖 Starting background AI generation...');
        
        // Fire clinical report generation (don't await - let it run in background)
        supabase.functions.invoke('generate-clinical-report', {
          body: {
            analysisData,
            patientName: patientData?.full_name || 'Patient',
            analysisId,
            sessionId,
            patientId,
            analysisType: selectedAnalysisType
          }
        }).then(result => {
          if (result.data?.success || result.data?.jobId) {
            console.log('✅ Clinical report generation started:', result.data);
          } else {
            console.warn('⚠️ Clinical report generation failed to start:', result);
          }
        }).catch(err => {
          console.error('❌ Clinical report error:', err);
        });

        // Fire treatment plan generation (don't await - let it run in background)
        // Only trigger if we have a valid doctorId from session AND not in kiosk mode
        // In dermatoscope mode, always trigger treatment plan generation
        // In kiosk mode, analysis runs in background so treatment can't be generated yet
        if (sessionData?.doctor_id && (isDermatoscopeMode || !isKioskMode)) {
          supabase.functions.invoke('generate-treatment-recommendations', {
            body: {
              reportId: analysisId,
              reportType: selectedAnalysisType,
              patientId,
              doctorId: sessionData.doctor_id,
              sessionId
            }
          }).then(result => {
            if (result.data?.success) {
              console.log('✅ Treatment plan generation started:', result.data);
            } else {
              console.warn('⚠️ Treatment plan generation failed to start:', result);
            }
          }).catch(err => {
            console.error('❌ Treatment plan error:', err);
          });
        } else if (!isKioskMode && !isDermatoscopeMode && !sessionData?.doctor_id) {
          console.error('❌ Cannot generate treatment plan: session doctorId not available');
          toast({
            title: "⚠️ Treatment Plan Not Generated",
            description: "Session data not loaded. Please refresh and try again.",
            variant: "destructive"
          });
        }

        // 📤 Auto-generate PDF and send report to patient via WhatsApp + Email
        // Check clinic and branch setting before triggering (strict fail-closed; server-side also validates)
        const clinicId = sessionData?.clinic_id || null;
        const branchId = sessionData?.branch_id || null;
        let shouldAutoSend = false;

        if (clinicId) {
          try {
            const { data: clinicData } = await supabase
              .from('clinics')
              .select('settings')
              .eq('id', clinicId)
              .maybeSingle();

            let branchSettings: any = null;
            if (branchId) {
              const { data: branchData } = await supabase
                .from('clinic_branches')
                .select('settings')
                .eq('id', branchId)
                .eq('clinic_id', clinicId)
                .maybeSingle();
              branchSettings = branchData?.settings;
            }

            const clinicSettings = clinicData?.settings;
            shouldAutoSend = resolveReportAutoSendStatus(
              clinicSettings && typeof clinicSettings === 'object' && !Array.isArray(clinicSettings) ? clinicSettings : null,
              branchSettings,
            );
          } catch (err) {
            console.warn('⚠️ Could not check auto-send settings, suppressing client auto-send (fail-closed):', err);
            shouldAutoSend = false;
          }
        }

        if (shouldAutoSend) {
          // Render the same score-based report the doctor sees on screen and
          // send that PDF, instead of the text-heavy server-generated one.
          (async () => {
            let clientPdf: { pdfUrl: string; fileName: string } | null = null;
            try {
              const { buildAndUploadAnalysisReportPdf } = await import('@/utils/generateAnalysisReportPdf');
              clientPdf = await buildAndUploadAnalysisReportPdf({
                analysisId,
                analysisType: selectedAnalysisType,
                analysisData,
                patientName: patientData?.full_name || 'Patient',
              });
            } catch (pdfErr) {
              console.warn('⚠️ Client report PDF failed, falling back to server PDF', pdfErr);
            }

            const res = await supabase.functions.invoke('auto-send-report', {
              body: {
                analysisId,
                analysisType: selectedAnalysisType,
                patientId,
                clinicId,
                branchId,
                patientName: patientData?.full_name || 'Patient',
                reportDate: new Date().toISOString(),
                pdfUrl: clientPdf?.pdfUrl,
                fileName: clientPdf?.fileName,
              }
            });
            console.log('✅ Auto-send report triggered:', res.data);
          })().catch(err => {
            console.error('❌ Auto-send report error:', err);
          });
        }

      }
      
      // CRITICAL: Always call callback in kiosk or dermatoscope mode to prevent getting stuck
      // If in kiosk mode or dermatoscope mode, call callback instead of showing success screen
      if (onScanComplete && (isKioskMode || isDermatoscopeMode)) {
        console.log('✅ Calling onScanComplete callback for kiosk/dermatoscope mode');
        onScanComplete(analysisId, analysisData);
      } else {
        console.log('✅ Showing success screen (non-kiosk mode)');
        setAnalysisResult({
          success: true,
          analysisId,
          analysisType: selectedAnalysisType,
          message: 'Analysis completed successfully!'
        });
        
        toast({
          title: "✅ Analysis Complete",
          description: "Scan completed! AI insights generating in background...",
        });
      }
    } catch (error) {
      console.error('❌ Critical error in handleScanSuccess:', error);
      // Still try to call callback or show success to prevent getting stuck
      if (onScanComplete && isKioskMode) {
        console.log('⚠️ Calling onScanComplete despite error');
        onScanComplete(analysisId, analysisData);
      } else {
        setAnalysisResult({
          success: false,
          message: 'Analysis completed with errors'
        });
      }
    }
  };

  const reportBase = isDermatoscopeMode ? '/dermatoscope/report' : '/doctor/report';

  const handleViewReport = () => {
    if (!existingAnalysis) return;
    
    let reportUrl = '';
    
    if (selectedAnalysisType === 'facial') {
      reportUrl = `${reportBase}/facial/${existingAnalysis.id}?patientId=${patientId}&sessionId=${sessionId}`;
    } else if (selectedAnalysisType === 'hair') {
      reportUrl = `${reportBase}/hair/${existingAnalysis.id}?patientId=${patientId}&sessionId=${sessionId}`;
    } else if (selectedAnalysisType === 'skin') {
      reportUrl = `${reportBase}/skin/${existingAnalysis.id}?patientId=${patientId}&sessionId=${sessionId}`;
    }
    
    navigate(reportUrl);
  };

  const handleBack = () => {
    navigate(isDermatoscopeMode ? '/dermatoscope' : '/doctor/patients');
  };

  const handleRetryConfirm = async () => {
    if (!existingAnalysis) return;
    
    setIsLoading(true);
    try {
      // Mark old analysis as inactive
      let tableName = '';
      if (selectedAnalysisType === 'facial') {
        tableName = 'comprehensive_facial_analysis';
      } else if (selectedAnalysisType === 'hair') {
        tableName = 'comprehensive_hair_analysis';
      } else if (selectedAnalysisType === 'skin') {
        tableName = 'targeted_skin_analysis';
      }

      if (tableName) {
        const { error } = await supabase
          .from(tableName as any)
          .update({ is_active: false })
          .eq('id', existingAnalysis.id);
        
        if (error) throw error;
      }

      // Update session status to active
      await supabase
        .from('patient_scan_sessions')
        .update({ session_status: 'active' })
        .eq('id', sessionId);

      // Clear existing analysis state and proceed with scan
      setExistingAnalysis(null);
      setShowRetryConfirmation(false);
      
      toast({
        title: "Ready to Retry",
        description: "Previous analysis marked inactive. Please capture new images.",
      });
    } catch (error) {
      console.error('Error preparing retry:', error);
      toast({
        title: "Error",
        description: "Failed to prepare retry. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetryCancel = () => {
    setShowRetryConfirmation(false);
    handleViewReport();
  };

  // Create patient object
  const patient: Patient = {
    id: patientId || '',
    patient: {
      id: patientId || '',
      full_name: patientData?.full_name || 'Loading...',
      email: patientData?.email || '',
      phone: patientData?.phone || ''
    },
    consent_given: true,
    created_at: new Date().toISOString()
  };

  // Conditional auth check based on mode
  const isAuthLoading = isKioskMode ? false : doctorLoading;
  const isAuthorized = isKioskMode ? true : (isDoctor && doctorUser);

  if (isAuthLoading || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading session...</p>
        </div>
      </div>
    );
  }

  // Only check doctor auth when NOT in kiosk mode
  if (!isKioskMode && !isAuthorized) {
    navigate('/doctor/login', { replace: true });
    return null;
  }
  
  if (!patientId || !sessionId) {
    // No patient in the URL → this is a "Start scan" entry point without
    // context, not a broken session. Offer patient selection instead of an
    // error. If the patient IS known, the session bootstrap failed — offer retry.
    return (
      <div className="max-w-xl mx-auto p-6">
        <Card>
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-accent flex items-center justify-center mx-auto">
              <Camera className="w-7 h-7 text-primary" />
            </div>
            <h1 className="text-xl font-semibold">
              {patientId ? 'Could not start the scan session' : 'Select a patient to start a scan'}
            </h1>
            <p className="text-muted-foreground text-body-sm">
              {patientId
                ? 'We could not create or find a scan session for this patient. Try again, or start the scan from the appointment.'
                : 'Pick the patient from your list or open the appointment and use “Start scan” so the visit is linked automatically.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
              {patientId ? (
                <Button onClick={() => resolveOrCreateSession()}>Try again</Button>
              ) : (
                <Button onClick={() => navigate(isDermatoscopeMode ? '/dermatoscope' : '/doctor/appointments')}>Go to appointments</Button>
              )}
              <Button variant="outline" onClick={handleBack}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to patients
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // If analysis is complete, show success screen
  if (analysisResult?.success) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-lg mx-auto"
          >
            <Card>
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 bg-scoring-excellent/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle className="w-8 h-8 text-scoring-excellent" />
                </div>
                <h2 className="text-xl font-semibold mb-3">Analysis Complete!</h2>
                <p className="text-muted-foreground mb-8">
                  The {analysisResult.analysisType} analysis has been completed successfully.
                </p>
                <div className="space-y-3">
                  <Button 
                    onClick={() => {
                      let reportUrl = '';
                      if (analysisResult.analysisType === 'facial') {
                        reportUrl = `${reportBase}/facial/${analysisResult.analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
                      } else if (analysisResult.analysisType === 'hair') {
                        reportUrl = `${reportBase}/hair/${analysisResult.analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
                      } else if (analysisResult.analysisType === 'skin') {
                        reportUrl = `${reportBase}/skin/${analysisResult.analysisId}?patientId=${patientId}&sessionId=${sessionId}`;
                      }
                      navigate(reportUrl);
                    }}
                    className="w-full"
                  >
                    View Analysis Report
                  </Button>
                  {isKioskMode && kioskId ? (
                    <Button 
                      variant="outline"
                      onClick={() => navigate('/kiosk/dashboard')}
                      className="w-full"
                    >
                      <ArrowLeft className="w-4 h-4 mr-2" />
                      Return to Kiosk
                    </Button>
                  ) : (
                    <Button 
                      variant="outline"
                      onClick={() => navigate(isDermatoscopeMode ? '/dermatoscope' : `/doctor/patient/${patientId}`)}
                      className="w-full"
                    >
                      Back to Patient Profile
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    );
  }

  // If analysis already exists and it's a retry, show confirmation
  if (existingAnalysis && sessionType === 'retry' && showRetryConfirmation) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-lg mx-auto"
          >
            <Card>
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <AlertCircle className="w-8 h-8 text-amber-500" />
                </div>
                <h2 className="text-xl font-semibold mb-3">Retry Analysis?</h2>
                <p className="text-muted-foreground mb-8">
                  This will replace the existing {selectedAnalysisType} analysis. The previous analysis will be marked as inactive and new images will need to be captured.
                </p>
                <div className="space-y-3">
                  <Button onClick={handleRetryConfirm} className="w-full">
                    Continue with Retry
                  </Button>
                  <Button variant="outline" onClick={handleRetryCancel} className="w-full">
                    Cancel - View Current Analysis
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    );
  }

  // If analysis already exists (non-retry), show completion screen
  if (existingAnalysis) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-lg mx-auto"
          >
            <Card>
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 bg-scoring-excellent/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle className="w-8 h-8 text-scoring-excellent" />
                </div>
                <h2 className="text-xl font-semibold mb-3">Analysis Complete</h2>
                <p className="text-muted-foreground mb-8">
                  The {selectedAnalysisType} analysis for this session has already been completed.
                </p>
                <div className="space-y-3">
                  <Button onClick={handleViewReport} className="w-full">
                    View Analysis Results
                  </Button>
                  <Button variant="outline" onClick={handleBack} className="w-full">
                    Back to Patients
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    );
  }

  // If no analysis type selected, show selection screen with Scan / Reports tabs
  if (!selectedAnalysisType) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-10 flex-1 flex flex-col">
          <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col">
            <Tabs defaultValue="scan" className="w-full flex-1 flex flex-col">
              {/* Top row: back button + tab switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 mb-10">
                <Button variant="outline" onClick={handleBack} className="rounded-xl self-start">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Patients
                </Button>

                <TabsList className="rounded-2xl p-1 h-auto mx-auto">
                  <TabsTrigger value="scan" className="gap-2 rounded-xl px-5 sm:px-6 py-2 data-[state=active]:text-primary">
                    <Camera className="w-4 h-4" />
                    New Scan
                  </TabsTrigger>
                  <TabsTrigger value="reports" className="gap-2 rounded-xl px-5 sm:px-6 py-2">
                    <FileText className="w-4 h-4" />
                    Reports
                  </TabsTrigger>
                </TabsList>

                <div className="hidden sm:block w-[152px]" aria-hidden />
              </div>

              <TabsContent value="scan" className="flex-1 flex flex-col justify-center mt-0">
                <div className="text-center mb-10 sm:mb-14">
                  <h1 className="text-3xl sm:text-4xl font-bold tracking-tight mb-3">
                    Select <span className="text-emerald-500">Analysis Type</span>
                  </h1>
                  <p className="text-body-md text-muted-foreground">
                    {patientData?.full_name
                      ? `Choose the analysis to perform for ${patientData.full_name}`
                      : 'Choose the type of analysis to perform for this session'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 lg:gap-8">
                  {analysisTypes.map((type, index) => {
                    const Icon = type.icon;
                    return (
                      <motion.button
                        key={type.id}
                        type="button"
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: index * 0.08 }}
                        onClick={() => handleAnalysisTypeChange(type.id)}
                        className="group text-left bg-card border border-border/70 rounded-2xl p-7 sm:p-8 shadow-lg transition-all duration-300 hover:-translate-y-1 hover:border-emerald-500/40 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      >
                        <div className="w-16 h-16 rounded-2xl bg-accent flex items-center justify-center mb-6 transition-colors duration-300 group-hover:bg-emerald-500">
                          <Icon className="w-8 h-8 text-emerald-500 transition-colors duration-300 group-hover:text-primary-foreground" />
                        </div>
                        <h3 className="text-heading-sm font-bold mb-2">{type.name}</h3>
                        <p className="text-body-sm text-muted-foreground leading-relaxed">{type.description}</p>
                        <div className="mt-7 flex items-center gap-1 text-body-sm font-semibold text-emerald-500 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          Start scan
                          <ArrowRight className="w-4 h-4" />
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </TabsContent>

              <TabsContent value="reports">
                <DoctorReports />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    );
  }

  if (selectedAnalysisType === 'leprosy' && patientId) {
    return (
      <div className="w-full min-h-screen bg-background">
        <LeprosyScreeningWizard
          patientId={patientId}
          doctorId={isKioskMode ? sessionData?.doctor_id : doctorUser?.id}
          sessionId={sessionId || undefined}
          view={isKioskMode ? 'kiosk' : isDermatoscopeMode ? 'dermatoscope' : 'doctor'}
          source={isDermatoscopeMode ? 'dermatoscope' : 'doctor'}
          onCancel={onCancel || handleBack}
          onDone={onCancel || handleBack}
        />
      </div>
    );
  }

  // Render the appropriate scan interface
  const selectedType = analysisTypes.find(type => type.id === selectedAnalysisType);
  if (!selectedType) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card>
          <CardContent className="p-8 text-center">
            <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Invalid Analysis Type</h2>
            <p className="text-muted-foreground mb-4">The requested analysis type is not supported.</p>
            <Button onClick={handleBack}>Back to Patients</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const ScanComponent = selectedType.component;

  return (
    <div className="min-h-screen bg-gray-50">
      <DoctorScanHeader 
        category={selectedAnalysisType === 'hair' ? 'hair' : 'skin'}
        patient={patient}
        sessionData={sessionData}
        sessionType={sessionType || 'baseline'}
        analysisTypeName={selectedType.name} // Pass the actual analysis type name
        onBack={onCancel || handleBack}
      />
      
      <div className="container mx-auto px-4 py-6">
        {/* Analysis Type Indicator */}
        <div className="mb-6 flex justify-center">
          <Badge variant="outline" className="text-sm">
            {selectedType.name}
          </Badge>
        </div>

        <motion.div
          // KAN-35: fade only — a transform here would trap the full-screen
          // (position: fixed) scan camera inside this box so it sits oddly.
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <ScanComponent
            onSuccess={handleScanSuccess}
            patient={patient}
            isProcessing={false}
            sessionId={sessionId}
            doctorId={isKioskMode ? sessionData?.doctor_id : doctorUser?.id}
            isKioskMode={isKioskMode}
            initialRegion={searchParams.get('region')}
            initialSubcategory={searchParams.get('subcategory')}
            scanType={selectedAnalysisType || analysisType}
            regionContextText={[
              sessionData?.notes,
              sessionData?.session_notes,
              sessionData?.chief_complaint,
              sessionData?.scan_notes,
              sessionData?.reason,
              typeof sessionData?.metadata === 'object' && sessionData?.metadata
                ? Object.values(sessionData.metadata as Record<string, unknown>)
                    .filter((v) => typeof v === 'string')
                    .join(' ')
                : null,
            ]
              .filter(Boolean)
              .join(' ') || null}
          />
        </motion.div>
      </div>
    </div>
  );
};