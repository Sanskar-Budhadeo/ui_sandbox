import { useClinic } from '@/hooks/useClinic';
import { ScanReportLanguageSelect } from '@/shared/components/settings/ScanReportLanguageSelect';
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { useToast } from '@/hooks/use-toast';
import { useOptionalBranchContext } from '@/contexts/BranchContext';
import { 
  Users, 
  Calendar, 
  FileText, 
  CheckCircle, 
  ArrowRight, 
  ArrowLeft,
  Scan,
  User,
  Stethoscope,
  UserPlus
} from 'lucide-react';
import { AddPatientDialog } from '@/components/doctor/AddPatientDialog';

interface Patient {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
}

interface SessionTemplate {
  id: string;
  name: string;
  description: string;
  analyses: string[];
  estimatedTime: string;
}

const sessionTemplates: SessionTemplate[] = [
  {
    id: 'comprehensive_facial',
    name: 'Comprehensive Facial Analysis',
    description: 'Complete facial skin assessment with detailed zone mapping and comprehensive dermatological evaluation',
    analyses: ['facial'],
    estimatedTime: '30-40 min'
  },
  {
    id: 'comprehensive_hair',
    name: 'Comprehensive Hair Analysis',
    description: 'Detailed trichological analysis including scalp health, hair density, and follicle assessment',
    analyses: ['hair'],
    estimatedTime: '25-35 min'
  },
  {
    id: 'targeted_skin',
    name: 'Targeted Skin Analysis',
    description: 'Focused analysis of specific skin concerns or body areas requiring detailed examination',
    analyses: ['skin'],
    estimatedTime: '15-25 min'
  }
];

interface SessionWizardProps {
  preSelectedPatientId?: string;
  isKioskMode?: boolean;
  kioskId?: string;
  isNewPatient?: boolean;
  doctorId?: string;
  branchId?: string;
  onSessionCreated?: (sessionId: string, sessionType: string, analysisType: string) => void;
  onCancel?: () => void;
}

export const SessionWizard: React.FC<SessionWizardProps> = ({
  preSelectedPatientId: propPreSelectedPatientId,
  isKioskMode: propIsKioskMode = false,
  kioskId: propKioskId,
  isNewPatient: propIsNewPatient = false,
  doctorId: propDoctorId,
  branchId: propBranchId,
  onSessionCreated,
  onCancel
}) => {
  const { user } = useDoctorAuth();
  const { clinic } = useClinic();
  
  // Use provided doctorId (kiosk mode) or authenticated user's ID (doctor mode)
  const effectiveDoctorId = propDoctorId || user?.id;
  const navigate = useNavigate();
  const { toast } = useToast();
  
  // Always call the hook (Rules of Hooks); ignore the value when caller passes an explicit branch (kiosk mode).
  const branchCtx = useOptionalBranchContext();
  const contextBranchId = propBranchId ? null : branchCtx?.selectedBranchId ?? null;
  
  // Branch state
  const [branches, setBranches] = useState<Array<{ id: string; branch_name: string }>>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  
  // Read URL params for kiosk mode (fallback if not provided as props)
  const [searchParams] = useSearchParams();
  const urlPreSelectedPatientId = searchParams.get('patientId');
  const urlIsKioskMode = searchParams.get('kioskMode') === 'true';
  const urlKioskId = searchParams.get('kioskId');
  
  // Use props if provided, otherwise fall back to URL params
  const preSelectedPatientId = propPreSelectedPatientId || urlPreSelectedPatientId;
  const isKioskMode = propIsKioskMode || urlIsKioskMode;
  const kioskId = propKioskId || urlKioskId;
  const isNewPatient = propIsNewPatient;
  
  const [kioskClinicId, setKioskClinicId] = useState<string | null>(null);
  const activeClinicId = isKioskMode ? kioskClinicId : clinic?.id;
  useEffect(() => {
    if (!isKioskMode || !propBranchId) { setKioskClinicId(null); return; }
    let active = true;
    supabase.from('clinic_branches').select('clinic_id').eq('id', propBranchId).maybeSingle().then(({ data }) => { if (active) setKioskClinicId(data?.clinic_id || null); });
    return () => { active = false; };
  }, [isKioskMode, propBranchId]);
  const [currentStep, setCurrentStep] = useState(1);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<string>('');
  const [patientSearch, setPatientSearch] = useState<string>('');
  const [sessionCategory, setSessionCategory] = useState<'clinical' | 'procedure' | ''>('');
  const [sessionType, setSessionType] = useState<'baseline' | 'follow_up'>('baseline');
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [baselineSessionId, setBaselineSessionId] = useState<string>('');
  const [baselineSessions, setBaselineSessions] = useState<any[]>([]);
  const [sessionNotes, setSessionNotes] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (effectiveDoctorId) {
      loadBranches();
      loadPatients();
    }
  }, [effectiveDoctorId, activeClinicId]);

  const loadBranches = async () => {
    if (!effectiveDoctorId) return;

    try {
      if (!activeClinicId) { setBranches([]); return; }
      const { data, error } = await supabase.from('clinic_branches').select('id, branch_name').eq('clinic_id', activeClinicId).eq('is_active', true);
      if (error) throw error;
      const branchList = data || [];

      setBranches(branchList);
      
      // Priority order: propBranchId (authoritative) > contextBranchId > single > first (kiosk)
      if (propBranchId) {
        console.log('🏥 Using provided branch ID (authoritative):', propBranchId);
        setSelectedBranchId(propBranchId);
      } else if (contextBranchId && branchList.some(b => b.id === contextBranchId)) {
        console.log('🏥 Using context branch ID:', contextBranchId);
        setSelectedBranchId(contextBranchId);
      } else if (branchList.length === 1) {
        console.log('🏥 Auto-selecting single branch:', branchList[0].id);
        setSelectedBranchId(branchList[0].id);
      } else if (isKioskMode && branchList.length > 0) {
        console.log('🏥 Kiosk mode: Auto-selecting first branch:', branchList[0].id);
        setSelectedBranchId(branchList[0].id);
      }
    } catch (error) {
      console.error('Error loading branches:', error);
    }
  };

  // Auto-select patient and skip ahead.
  // Kiosk mode entered via "Clinical Session" tile already implies clinical category,
  // so jump straight to Step 3 (Session Type) — Step 2 (Clinical/Procedure) is suppressed.
  useEffect(() => {
    if (preSelectedPatientId && patients.length > 0 && !selectedPatient) {
      setSelectedPatient(preSelectedPatientId);
      if (isKioskMode) {
        setSessionCategory('clinical');
        setCurrentStep(3);
      } else {
        setCurrentStep(2);
      }
    }
  }, [preSelectedPatientId, patients, selectedPatient, isKioskMode]);

  // Auto-select baseline and skip to template for new patients
  useEffect(() => {
    if (isNewPatient && selectedPatient && patients.length > 0) {
      setSessionType('baseline');
      setSessionCategory('clinical');
      setCurrentStep(4);
    }
  }, [isNewPatient, selectedPatient, patients]);

  const loadPatients = async () => {
    if (!effectiveDoctorId || !activeClinicId) { setPatients([]); return; }
    
    try {
      const { data, error } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          patient:profiles!clinic_patient_relationships_patient_id_fkey(
            id,
            full_name,
            email,
            phone
          )
        `)
        .eq('clinic_id', activeClinicId)
        .eq('relationship_status', 'active');

      if (error) throw error;
      setPatients(data?.map(d => d.patient) || []);
    } catch (error) {
      console.error('Error loading patients:', error);
      toast({
        title: "Error",
        description: "Failed to load patients",
        variant: "destructive"
      });
    }
  };

  const handlePatientCreated = async (newPatientId: string) => {
    console.log('🎯 handlePatientCreated called with ID:', newPatientId);
    
    // Reload patients to include the new one
    await loadPatients();
    
    // Wait a small moment to ensure state updates
    await new Promise(resolve => setTimeout(resolve, 100));
    
    console.log('📋 Patients after reload:', patients);
    console.log('✅ Setting selectedPatient to:', newPatientId);
    
    // Auto-select the new patient
    setSelectedPatient(newPatientId);
    
    // Auto-set to baseline session
    setSessionType('baseline');
    
    // Skip directly to Step 3 (Analysis Template)
    setCurrentStep(3);
    
    toast({
      title: "Patient Added",
      description: "New patient created. Select an analysis template to continue.",
    });
  };

  const loadBaselineSessions = async (patientId: string) => {
    if (!effectiveDoctorId) return;
    
    try {
      // First get all baseline sessions
      const { data: sessions, error: sessionsError } = await supabase
        .from('patient_scan_sessions')
        .select(`
          id,
          session_date,
          session_notes,
          required_analyses
        `)
        .eq('patient_id', patientId)
        .eq('doctor_id', effectiveDoctorId).eq('clinic_id', activeClinicId || '00000000-0000-0000-0000-000000000000')
        .eq('session_type', 'baseline')
        .eq('session_status', 'completed')
        .order('session_date', { ascending: false });

      if (sessionsError) throw sessionsError;

      if (!sessions || sessions.length === 0) {
        setBaselineSessions([]);
        return;
      }

      // Get session IDs to check for clinical reports
      const sessionIds = sessions.map(session => session.id);
      
      // Check which sessions have clinical reports
      const { data: reports, error: reportsError } = await supabase
        .from('clinical_reports')
        .select('session_id, id, generated_at')
        .in('session_id', sessionIds);

      if (reportsError) throw reportsError;

      // Filter sessions that have clinical reports and add report data
      const sessionsWithReports = sessions
        .filter(session => reports?.some(report => report.session_id === session.id))
        .map(session => ({
          ...session,
          clinical_reports: reports?.filter(report => report.session_id === session.id) || []
        }));
      
      setBaselineSessions(sessionsWithReports);
    } catch (error) {
      console.error('Error loading baseline sessions:', error);
      setBaselineSessions([]);
    }
  };

  const handlePatientChange = (patientId: string) => {
    setSelectedPatient(patientId);
    if (sessionType === 'follow_up') {
      loadBaselineSessions(patientId);
    }
    // Auto advance to session category step
    setCurrentStep(2);
  };

  const handleSessionCategoryChange = (category: 'clinical' | 'procedure') => {
    setSessionCategory(category);
    if (category === 'procedure') {
      // Redirect to procedure booking with patient context
      const params = new URLSearchParams();
      params.set('patientId', selectedPatient);
      if (selectedBranchId) params.set('branchId', selectedBranchId);
      navigate(`/doctor/procedures/book?${params.toString()}`);
      return;
    }
    // Clinical → proceed to session type step
    setCurrentStep(3);
  };

  const handleSessionTypeChange = (type: 'baseline' | 'follow_up') => {
    setSessionType(type);
    setBaselineSessionId('');
    if (type === 'follow_up' && selectedPatient) {
      loadBaselineSessions(selectedPatient);
    }
    // Auto advance to next step
    setCurrentStep(4);
  };

  const handleCreateSession = async () => {
    if (!selectedPatient || !selectedTemplate || !selectedBranchId) {
      console.error('❌ Cannot create session:', { 
        selectedPatient, 
        selectedTemplate, 
        selectedBranchId,
        sessionType,
        baselineSessionId 
      });
      toast({
        title: "Missing Information",
        description: "Please ensure patient, template, and branch are selected",
        variant: "destructive"
      });
      return;
    }
    if (sessionType === 'follow_up' && !baselineSessionId) {
      toast({
        title: "Missing Baseline",
        description: "Please select a baseline session",
        variant: "destructive"
      });
      return;
    }
    
    setLoading(true);
    try {
      const template = sessionTemplates.find(t => t.id === selectedTemplate);
      if (!template) return;

      let session;

      // Use edge function for kiosk mode to bypass RLS issues
      if (isKioskMode) {
        console.log('🚀 Creating session via edge function (kiosk mode)');
        
        const { data, error } = await supabase.functions.invoke('kiosk-create-session', {
          body: {
            patientId: selectedPatient,
            doctorId: effectiveDoctorId!,
            branchId: selectedBranchId,
            kioskId: kioskId,
            sessionType,
            baselineSessionId: sessionType === 'follow_up' ? baselineSessionId : undefined,
            analysisType: template.analyses[0],
            sessionNotes: sessionNotes || undefined,
            simpleMode: true // Just create session, no images/analysis yet
          }
        });

        if (error) {
          console.error('Edge function error:', error);
          throw error;
        }

        if (!data?.success) {
          throw new Error(data?.error || 'Failed to create session');
        }

        session = { id: data.sessionId };
        console.log('✅ Session created via edge function:', session.id);
      } else {
        if (!clinic?.id) throw new Error('Select a clinic before creating a scan');
        // Direct insert for doctor mode (standard flow)
        const { resolveCurrentAppointmentId } = await import('@/lib/scan-session');
        const resolvedAppointmentId = effectiveDoctorId
          ? await resolveCurrentAppointmentId(selectedPatient, effectiveDoctorId, activeClinicId).catch(() => null)
          : null;

        const sessionData: any = {
          clinic_id: clinic.id,
          patient_id: selectedPatient,
          doctor_id: effectiveDoctorId!,
          branch_id: selectedBranchId,
          kiosk_id: kioskId || null,
          session_type: sessionType,
          session_status: 'active',
          session_date: new Date().toISOString(),
          required_analyses: template.analyses,
          session_notes: sessionNotes || null,
          appointment_id: resolvedAppointmentId,
        };

        // Add baseline session reference for follow-up sessions
        if (sessionType === 'follow_up' && baselineSessionId) {
          sessionData.baseline_session_id = baselineSessionId;
        }

        const { data: sessionResult, error } = await supabase
          .from('patient_scan_sessions')
          .insert(sessionData)
          .select()
          .single();

        if (error) throw error;
        session = sessionResult;
      }

      toast({
        title: "Success",
        description: "Session created successfully",
        variant: "default"
      });

      // If in embedded mode, call callback instead of navigating
      if (onSessionCreated && isKioskMode) {
        onSessionCreated(session.id, sessionType, template.analyses[0]);
      } else {
        // Navigate to unified scan page with session context
        const params = new URLSearchParams({
          patientId: selectedPatient,
          sessionId: session.id,
          sessionType,
          type: template.analyses[0] // Use first analysis type from template
        });
        
        // Pass kiosk mode and kiosk ID if applicable
        if (isKioskMode && kioskId) {
          params.set('kioskMode', 'true');
          params.set('kioskId', kioskId);
        }
        
        navigate(`/doctor/scan?${params.toString()}`);
      }
    } catch (error) {
      console.error('Error creating session:', error);
      toast({
        title: "Error",
        description: "Failed to create session",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const canProceedToStep = (step: number) => {
    switch (step) {
      case 2: return selectedPatient !== '' && selectedBranchId !== '';
      case 3: return sessionCategory === 'clinical';
      case 4: return sessionType !== undefined;
      case 5: 
        if (sessionType === 'follow_up') {
          return baselineSessionId !== '';
        }
        return true;
      case 6: return selectedTemplate !== '';
      default: return true;
    }
  };

  const allSteps = sessionType === 'follow_up' 
    ? [
        { number: 1, title: 'Select Patient', icon: Users },
        { number: 2, title: 'Session Category', icon: Stethoscope },
        { number: 3, title: 'Session Type', icon: Calendar },
        { number: 4, title: 'Baseline Report', icon: FileText },
        { number: 5, title: 'Analysis Template', icon: Scan },
        { number: 6, title: 'Review & Start', icon: CheckCircle }
      ]
    : [
        { number: 1, title: 'Select Patient', icon: Users },
        { number: 2, title: 'Session Category', icon: Stethoscope },
        { number: 3, title: 'Session Type', icon: Calendar },
        { number: 4, title: 'Analysis Template', icon: Scan },
        { number: 5, title: 'Review & Start', icon: CheckCircle }
      ];

  // In kiosk mode the user enters via the "Clinical Session" tile, so the
  // Session Category step is redundant — hide it from the indicator.
  const steps = isKioskMode ? allSteps.filter(s => s.number !== 2) : allSteps;
  const currentStepDef = steps.find(s => s.number === currentStep) ?? steps[0];

  return (
    <div className="h-full flex flex-col overflow-hidden p-2">
      {/* Kiosk Mode Header */}
      {isKioskMode && kioskId && (
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-lg font-bold">New Patient Session</h1>
          <Button 
            variant="outline"
            size="sm"
            onClick={onCancel || (() => navigate('/kiosk/dashboard'))}
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            {onCancel ? 'Cancel' : 'Back to Kiosk'}
          </Button>
        </div>
      )}
      
      {/* Progress Steps */}
      <Card className="mb-2">
        <CardContent className="p-2">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center">
                <div className={`flex items-center gap-1.5 ${currentStep >= step.number ? 'text-primary' : 'text-muted-foreground'}`}>
                  <div className={`w-7 h-7 rounded-full border-2 flex items-center justify-center ${
                    currentStep >= step.number 
                      ? 'bg-primary border-primary text-primary-foreground' 
                      : 'border-muted-foreground'
                  }`}>
                    {currentStep > step.number ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : (
                      <step.icon className="w-4 h-4" />
                    )}
                  </div>
                  <span className="text-xs font-medium hidden sm:inline">{step.title}</span>
                </div>
                {index < steps.length - 1 && (
                  <ArrowRight className="mx-2 text-muted-foreground w-4 h-4" />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Step Content */}
      <Card className="flex-1 overflow-hidden flex flex-col">
        <CardHeader className="p-3 pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            {React.createElement(currentStepDef.icon, { className: "w-4 h-4" })}
            {currentStepDef.title}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0 flex-1 overflow-y-auto">
          {/* Step 1: Select Patient */}
          {currentStep === 1 && (
            <div className="space-y-3">
              {/* Branch Selection - Only for non-kiosk mode */}
              {branches.length > 1 && (
                <div>
                  <label className="text-xs font-medium text-foreground mb-1.5 block">
                    Select Branch
                  </label>
                  <Select value={selectedBranchId} onValueChange={setSelectedBranchId}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Select a branch..." />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map(branch => (
                        <SelectItem key={branch.id} value={branch.id}>
                          {branch.branch_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">
                  Search Patient
                </label>
                <Input
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  autoCapitalize="off"
                  placeholder="Type patient name, email, or phone..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  onTouchStart={(e) => {
                    (e.target as HTMLInputElement).focus();
                  }}
                  className="h-12 text-base touch-manipulation"
                />
              </div>
              
              {/* Inline Search Results */}
              {patientSearch.length > 0 && (
                <div className="border rounded-lg overflow-hidden bg-background">
                  <div className="max-h-[300px] overflow-y-auto">
                    {patients
                      .filter(patient => 
                        patient.full_name.toLowerCase().includes(patientSearch.toLowerCase()) ||
                        patient.email.toLowerCase().includes(patientSearch.toLowerCase()) ||
                        (patient.phone && patient.phone.includes(patientSearch))
                      )
                      .map((patient) => (
                        <div
                          key={patient.id}
                          onClick={() => {
                            handlePatientChange(patient.id);
                            setPatientSearch('');
                          }}
                          className={`flex items-center gap-3 p-3 min-h-[52px] cursor-pointer border-b last:border-b-0 transition-colors touch-manipulation active:bg-muted/80 ${
                            selectedPatient === patient.id ? 'bg-primary/10 border-l-2 border-l-primary' : 'hover:bg-muted/50'
                          }`}
                        >
                          <User className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{patient.full_name}</p>
                            <p className="text-xs text-muted-foreground truncate">{patient.email}</p>
                          </div>
                          {selectedPatient === patient.id && (
                            <CheckCircle className="w-5 h-5 text-primary flex-shrink-0" />
                          )}
                        </div>
                      ))}
                    {patients.filter(patient => 
                        patient.full_name.toLowerCase().includes(patientSearch.toLowerCase()) ||
                        patient.email.toLowerCase().includes(patientSearch.toLowerCase()) ||
                        (patient.phone && patient.phone.includes(patientSearch))
                      ).length === 0 && (
                      <div className="p-4 text-center text-sm text-muted-foreground">
                        No patients found matching "{patientSearch}"
                      </div>
                    )}
                  </div>
                </div>
              )}
              
              {/* Selected Patient Confirmation */}
              {selectedPatient && !patientSearch && (
                <div className="p-3 bg-primary/5 border border-primary/20 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium">{patients.find(p => p.id === selectedPatient)?.full_name}</p>
                      <p className="text-xs text-muted-foreground">{patients.find(p => p.id === selectedPatient)?.email}</p>
                    </div>
                    <CheckCircle className="w-5 h-5 text-primary" />
                  </div>
                </div>
              )}
              
              {/* Separator */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-muted" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">Or</span>
                </div>
              </div>
              
              {/* Add New Patient Button */}
              {effectiveDoctorId && (
                <AddPatientDialog 
                  doctorId={effectiveDoctorId}
                  onPatientAdded={handlePatientCreated}
                >
                  <Button 
                    type="button" 
                    variant="outline" 
                    className="w-full h-12 text-base touch-manipulation"
                  >
                    <UserPlus className="w-4 h-4 mr-2" />
                    Create New Patient
                  </Button>
                </AddPatientDialog>
              )}
            </div>
          )}

          {/* Step 2: Session Category (Clinical vs Procedure) */}
          {currentStep === 2 && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">
                  What type of session?
                </label>
                <div className="grid grid-cols-2 gap-3">
                 <Card 
                   className={`cursor-pointer transition-all duration-200 hover:shadow-md active:scale-95 touch-manipulation ${sessionCategory === 'clinical' ? 'border-primary bg-primary/5 shadow-md' : 'hover:border-muted-foreground'}`}
                   onClick={() => handleSessionCategoryChange('clinical')}
                 >
                   <CardContent className="p-4 text-center">
                     <Stethoscope className="w-10 h-10 mx-auto mb-2 text-primary" />
                     <h3 className="font-semibold text-sm mb-1">Clinical Consultation</h3>
                     <p className="text-xs text-muted-foreground">AI skin/hair/facial analysis with DermaSheet</p>
                   </CardContent>
                 </Card>
                 
                 <Card 
                   className={`cursor-pointer transition-all duration-200 hover:shadow-md active:scale-95 touch-manipulation ${sessionCategory === 'procedure' ? 'border-primary bg-primary/5 shadow-md' : 'hover:border-muted-foreground'}`}
                   onClick={() => handleSessionCategoryChange('procedure')}
                 >
                   <CardContent className="p-4 text-center">
                     <Calendar className="w-10 h-10 mx-auto mb-2 text-category-cosmetic" />
                     <h3 className="font-semibold text-sm mb-1">Procedure</h3>
                     <p className="text-xs text-muted-foreground">Book a treatment procedure for this patient</p>
                   </CardContent>
                 </Card>
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Session Type (Baseline / Follow-up) */}
          {currentStep === 3 && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">
                  Session Type
                </label>
                <div className="grid grid-cols-2 gap-3">
                 <Card 
                   className={`cursor-pointer transition-all duration-200 hover:shadow-md active:scale-95 touch-manipulation ${sessionType === 'baseline' ? 'border-primary bg-primary/5 shadow-md' : 'hover:border-muted-foreground'}`}
                   onClick={() => handleSessionTypeChange('baseline')}
                 >
                   <CardContent className="p-3 text-center">
                     <Stethoscope className="w-8 h-8 mx-auto mb-2 text-primary" />
                     <h3 className="font-semibold text-sm mb-1">Baseline Session</h3>
                     <p className="text-xs text-muted-foreground">Initial assessment</p>
                   </CardContent>
                 </Card>
                 
                 <Card 
                   className={`cursor-pointer transition-all duration-200 hover:shadow-md active:scale-95 touch-manipulation ${sessionType === 'follow_up' ? 'border-primary bg-primary/5 shadow-md' : 'hover:border-muted-foreground'}`}
                   onClick={() => handleSessionTypeChange('follow_up')}
                 >
                   <CardContent className="p-3 text-center">
                     <FileText className="w-8 h-8 mx-auto mb-2 text-category-cosmetic" />
                     <h3 className="font-semibold text-sm mb-1">Follow-up Session</h3>
                     <p className="text-xs text-muted-foreground">Progress monitoring</p>
                   </CardContent>
                 </Card>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Baseline Report Selection (Follow-up only) */}
          {currentStep === 4 && sessionType === 'follow_up' && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">
                  Select Baseline Report
                </label>
                <p className="text-xs text-muted-foreground mb-2">
                  Choose the baseline session to compare against
                </p>
                
                {baselineSessions.length === 0 ? (
                  <div className="p-4 text-center border rounded-lg bg-muted/50">
                    <FileText className="w-10 h-10 mx-auto mb-2 text-muted-foreground" />
                    <h3 className="text-sm font-medium text-muted-foreground">No Baseline Sessions Found</h3>
                    <p className="text-xs text-muted-foreground">
                      This patient doesn't have any completed baseline sessions with reports.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {baselineSessions.map((session) => (
                       <Card 
                         key={session.id}
                         className={`cursor-pointer transition-all duration-200 hover:shadow-md active:scale-95 touch-manipulation ${baselineSessionId === session.id ? 'border-primary bg-primary/5 shadow-md' : 'hover:border-muted-foreground'}`}
                         onClick={() => {
                           setBaselineSessionId(session.id);
                           setCurrentStep(currentStep + 1);
                         }}
                       >
                        <CardContent className="p-2.5">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h3 className="text-sm font-medium">
                                Baseline - {new Date(session.session_date).toLocaleDateString()}
                              </h3>
                              <p className="text-xs text-muted-foreground mb-1">
                                Analyses: {session.required_analyses?.join(', ') || 'Not specified'}
                              </p>
                              {session.session_notes && (
                                <p className="text-xs text-muted-foreground line-clamp-1">
                                  Notes: {session.session_notes}
                                </p>
                              )}
                              <div className="flex items-center gap-1 mt-1">
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                  Report Available
                                </Badge>
                              </div>
                            </div>
                            {baselineSessionId === session.id && (
                              <CheckCircle className="w-4 h-4 text-primary" />
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 4/5: Analysis Template */}
          {((currentStep === 4 && sessionType === 'baseline') || (currentStep === 5 && sessionType === 'follow_up')) && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-foreground mb-1.5 block">
                  Analysis Template
                </label>
                {sessionType === 'follow_up' && baselineSessionId && (
                  <p className="text-xs text-muted-foreground mb-2">
                    Showing templates that match your baseline session analysis type
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  {(() => {
                    // Filter templates for follow-up sessions to match baseline session analysis type
                    const selectedBaselineSession = baselineSessions.find(session => session.id === baselineSessionId);
                    const availableTemplates = sessionType === 'follow_up' && selectedBaselineSession
                      ? sessionTemplates.filter(template => 
                          template.analyses.some(analysis => 
                            selectedBaselineSession.required_analyses?.includes(analysis)
                          )
                        )
                      : sessionTemplates;

                    return availableTemplates.map((template) => (
                     <Card 
                       key={template.id}
                       className={`cursor-pointer transition-all duration-200 hover:shadow-md active:scale-95 touch-manipulation ${selectedTemplate === template.id ? 'border-primary bg-primary/5 shadow-md' : 'hover:border-muted-foreground'}`}
                       onClick={() => {
                         setSelectedTemplate(template.id);
                         setCurrentStep(currentStep + 1);
                       }}
                     >
                       <CardContent className="p-3">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h3 className="text-sm font-medium mb-1">{template.name}</h3>
                            <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{template.description}</p>
                            <div className="flex flex-wrap gap-1 mb-1.5">
                              {template.analyses.map((analysis) => (
                                <Badge key={analysis} variant="secondary" className="text-[10px] px-1.5 py-0">
                                  {analysis}
                                </Badge>
                              ))}
                            </div>
                            <p className="text-[10px] text-muted-foreground">⏱️ {template.estimatedTime}</p>
                          </div>
                          {selectedTemplate === template.id && (
                            <CheckCircle className="w-4 h-4 text-primary" />
                          )}
                         </div>
                       </CardContent>
                     </Card>
                   ));
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* Step 5/6: Review & Start */}
          {((currentStep === 5 && sessionType === 'baseline') || (currentStep === 6 && sessionType === 'follow_up')) && (
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-medium text-muted-foreground">Patient</label>
                    <p className="text-sm text-foreground">{patients.find(p => p.id === selectedPatient)?.full_name}</p>
                  </div>
                  <div>
                    <label className="text-[10px] font-medium text-muted-foreground">Branch</label>
                    <p className="text-sm text-foreground">{branches.find(b => b.id === selectedBranchId)?.branch_name || 'Not selected'}</p>
                  </div>
                  <div>
                    <label className="text-[10px] font-medium text-muted-foreground">Session Type</label>
                    <p className="text-sm text-foreground capitalize">{sessionType.replace('_', ' ')}</p>
                  </div>
                  <div>
                    <label className="text-[10px] font-medium text-muted-foreground">Template</label>
                    <p className="text-sm text-foreground">{sessionTemplates.find(t => t.id === selectedTemplate)?.name}</p>
                  </div>
                  {sessionType === 'follow_up' && baselineSessionId && (
                    <div className="col-span-2">
                      <label className="text-[10px] font-medium text-muted-foreground">Baseline Session</label>
                      <p className="text-sm text-foreground">
                        {new Date(baselineSessions.find(s => s.id === baselineSessionId)?.session_date || '').toLocaleDateString()}
                      </p>
                    </div>
                  )}
                </div>
                
                {isKioskMode && <ScanReportLanguageSelect />}

                <div>
                  <label className="text-xs font-medium text-foreground mb-1.5 block">
                    Session Notes (Optional)
                  </label>
                  <Textarea
                    value={sessionNotes}
                    onChange={(e) => setSessionNotes(e.target.value)}
                    placeholder="Add any notes about this session..."
                    rows={2}
                    className="text-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex justify-between pt-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const visible = steps.map(s => s.number);
            const idx = visible.indexOf(currentStep);
            const prev = idx > 0 ? visible[idx - 1] : visible[0];
            setCurrentStep(prev);
          }}
          disabled={currentStep === steps[0].number}
          className="flex items-center gap-1.5 h-8"
        >
          <ArrowLeft className="w-3 h-3" />
          Previous
        </Button>
        
        {((currentStep === 5 && sessionType === 'baseline') || (currentStep === 6 && sessionType === 'follow_up')) && (
          <Button
            size="sm"
            onClick={() => {
              console.log('🔘 Start Session clicked:', {
                selectedPatient,
                selectedTemplate,
                sessionType,
                baselineSessionId,
                disabled: loading || !selectedPatient || !selectedTemplate || (sessionType === 'follow_up' && !baselineSessionId)
              });
              handleCreateSession();
            }}
            disabled={loading || !selectedPatient || !selectedTemplate || (sessionType === 'follow_up' && !baselineSessionId)}
            className="flex items-center gap-1.5 h-8"
          >
            {loading ? 'Creating...' : 'Start Session'}
            <CheckCircle className="w-3 h-3" />
          </Button>
        )}
      </div>
    </div>
  );
};