import { doctorClinicId } from '@/lib/doctorClinic';
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { safePrint } from '@/lib/print-utils';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Search, UserPlus, Check, Loader2, Settings, LogOut, User, Users, ArrowRight, ChevronDown, Clock } from 'lucide-react';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { Input } from '@/components/ui/input';
import { EnhancedCard } from '@/components/ui/enhanced-card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { KioskNewPatientForm } from './KioskNewPatientForm';
import { AdvertisementCarousel } from './AdvertisementCarousel';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { SessionWizard } from '@/components/doctor/SessionWizard';
import { UnifiedScanRouter } from '@/components/doctor/UnifiedScanRouter';
import { UnifiedDoctorFacialReport } from '@/components/reports/facial/UnifiedDoctorFacialReport';
import { KioskThankYouScreen } from './KioskThankYouScreen';
import { CheckedInPatientsStrip } from './CheckedInPatientsStrip';
import { ScrollArea } from '@/components/ui/scroll-area';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';
const MEDIKNO_LOGO = MEDIKNO_LOGO_URL;
type KioskStep = 'welcome' | 'search' | 'new-patient' | 'session_creation' | 'scanning' | 'thank-you' | 'complete' | 'confirm' | 'success';
interface Patient {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  birth_date?: string;
  gender?: string;
  has_relationship?: boolean;
  type?: string;
  medical_conditions?: string[];
  allergies?: string;
}
interface KioskData {
  id: string;
  kiosk_identifier: string;
  doctor_id: string;
  kiosk_name: string;
  name?: string;
  doctor_name?: string;
  clinic_logo_url?: string;
  clinic_name?: string;
}
export const SimplifiedKiosk = () => {
  const {
    kioskId
  } = useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState<KioskStep>('welcome');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [kioskData, setKioskData] = useState<KioskData | null>(null);
  const [sessionToken, setSessionToken] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [currentSessionType, setCurrentSessionType] = useState<string | null>(null);
  const [currentAnalysisType, setCurrentAnalysisType] = useState<string | null>(null);
  const [completedAnalysisId, setCompletedAnalysisId] = useState<string | null>(null);
  const [completedAnalysisData, setCompletedAnalysisData] = useState<any>(null);
  const [isNewPatient, setIsNewPatient] = useState(false);
  const [kioskBranchId, setKioskBranchId] = useState<string>('');
  const [doctorServices, setDoctorServices] = useState<Array<{
    title: string;
    description: string;
    image: string;
  }>>([]);
  interface CheckedInAppt {
    appointment_id: string;
    patient_id: string;
    full_name: string;
    email?: string;
    phone?: string;
    scheduled_at: string;
    service?: string;
  }
  const [checkedInPatients, setCheckedInPatients] = useState<CheckedInAppt[]>([]);
  useEffect(() => {
    loadKioskData();
  }, [kioskId]);

  // Load all patients when entering search step
  useEffect(() => {
    if (step === 'search' && searchResults.length === 0 && kioskData?.doctor_id) {
      loadAllPatients();
    }
  }, [step, kioskData?.doctor_id]);

  // Load checked-in patients + auto-refresh + realtime
  useEffect(() => {
    if (!kioskData?.doctor_id) return;
    loadCheckedInPatients();
    const interval = setInterval(() => {
      if (step === 'welcome' || step === 'search') loadCheckedInPatients();
    }, 30000);
    const channel = supabase
      .channel(`kiosk-checked-in-${kioskData.doctor_id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'appointments', filter: `doctor_id=eq.${kioskData.doctor_id}` },
        () => loadCheckedInPatients()
      )
      .subscribe();
    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [kioskData?.doctor_id, kioskBranchId, step]);

  const loadCheckedInPatients = async () => {
    if (!kioskData?.doctor_id) return;
    try {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      let query = supabase
        .from('appointments')
        .select('id, patient_id, appointment_date, appointment_type, branch_id, profiles:patient_id ( full_name, email, phone )')
        .eq('doctor_id', kioskData.doctor_id)
        .eq('status', 'checked_in')
        .gte('appointment_date', start.toISOString())
        .lte('appointment_date', end.toISOString())
        .is('deleted_at', null)
        .order('appointment_date', { ascending: true });
      if (kioskBranchId) query = query.eq('branch_id', kioskBranchId);
      const { data, error } = await query;
      if (error) throw error;
      const formatted: CheckedInAppt[] = (data || [])
        .filter((a: any) => a.profiles)
        .map((a: any) => ({
          appointment_id: a.id,
          patient_id: a.patient_id,
          full_name: a.profiles.full_name,
          email: a.profiles.email,
          phone: a.profiles.phone,
          scheduled_at: a.appointment_date,
          service: a.appointment_type,
        }));
      setCheckedInPatients(formatted);
    } catch (err) {
      console.error('Failed to load checked-in patients:', err);
    }
  };
  const loadKioskData = async () => {
    if (!kioskId) return;
    try {
      // Fetch kiosk data
      const {
        data,
        error
      } = await supabase.from('doctor_kiosks').select('*').eq('id', kioskId).eq('status', 'active').single();
      if (error) throw error;
      if (!data) {
        toast.error('Kiosk not found');
        navigate('/doctor');
        return;
      }

      // Fetch doctor's profile separately
      const {
        data: profileData
      } = await supabase.from('profiles').select('full_name').eq('id', data.doctor_id).single();

      // Fetch doctor's clinic profile with logo
      const {
        data: doctorProfileData
      } = await supabase.from('doctor_profiles').select('clinic_logo_url, clinic_name').eq('user_id', data.doctor_id).single();
      
      // Fetch kiosk's branch from kiosk_devices table
      let assignedBranchId = '';
      const { data: kioskDevice } = await supabase
        .from('kiosk_devices')
        .select('branch_id')
        .eq('doctor_id', data.doctor_id)
        .eq('device_code', data.kiosk_identifier)
        .single();
      
      if (kioskDevice?.branch_id) {
        assignedBranchId = kioskDevice.branch_id;
      } else {
        // Fallback: Use default branch from localStorage or first active branch
        const defaultBranch = localStorage.getItem('defaultBranchId');
        if (defaultBranch) {
          assignedBranchId = defaultBranch;
        } else {
          // Fetch first active branch
          const { data: branches } = await supabase
            .from('clinic_branches')
            .select('id')
            .eq('clinic_id', await doctorClinicId(data.doctor_id))
            .eq('is_active', true)
            .limit(1);
          if (branches && branches.length > 0) {
            assignedBranchId = branches[0].id;
          }
        }
      }
      
      setKioskBranchId(assignedBranchId);
      
      const kioskWithDoctor = {
        ...data,
        doctor_name: profileData?.full_name || 'Doctor',
        clinic_logo_url: doctorProfileData?.clinic_logo_url,
        clinic_name: doctorProfileData?.clinic_name
      };
      setKioskData(kioskWithDoctor);

      // Fetch doctor's services
      const {
        data: servicesData
      } = await supabase.from('doctor_services').select('service_name, description, image_url').eq('doctor_id', data.doctor_id).eq('is_active', true).order('display_order', {
        ascending: true
      });
      if (servicesData && servicesData.length > 0) {
        const formattedServices = servicesData.map(service => ({
          title: service.image_url ? `${service.image_url} ${service.service_name}` : service.service_name,
          description: service.description,
          image: service.image_url || '🔬'
        }));
        setDoctorServices(formattedServices);
      } else {
        // Default services if none are configured
        setDoctorServices([{
          title: '🌟 Premium Skin Analysis',
          description: 'Get comprehensive insights into your skin health with our AI-powered analysis',
          image: '🔬'
        }, {
          title: '💆‍♀️ Advanced Hair Treatment',
          description: 'Restore your hair health with personalized treatment plans',
          image: '💇'
        }, {
          title: '🎯 Personalized Care',
          description: 'Receive customized recommendations based on your unique analysis',
          image: '📋'
        }, {
          title: '📊 Progress Tracking',
          description: 'Monitor your treatment progress with detailed comparison reports',
          image: '📈'
        }]);
      }

      // Create session token
      const token = `KIOSK_${data.kiosk_identifier}_${Date.now()}`;
      setSessionToken(token);
    } catch (error) {
      console.error('Error loading kiosk:', error);
      toast.error('Failed to load kiosk');
      navigate('/doctor');
    }
  };
  const loadAllPatients = async () => {
    if (!kioskData?.doctor_id) return;
    setIsSearching(true);
    try {
      const {
        data,
        error
      } = await supabase.from('clinic_patient_relationships').select(`
          id,
          consent_given,
          created_at,
          patient:profiles!clinic_patient_relationships_patient_id_fkey (
            id,
            full_name,
            email,
            phone,
            birth_date
          )
        `).eq('clinic_id', await doctorClinicId(kioskData.doctor_id)).eq('relationship_status', 'active').order('created_at', {
        ascending: false
      });
      if (error) throw error;

      // Format to match kiosk's Patient interface
      const formatted = (data || []).map((rel: any) => ({
        id: rel.patient.id,
        full_name: rel.patient.full_name,
        email: patientContactEmail(rel.patient.email),
        phone: rel.patient.phone,
        has_relationship: true,
        type: 'existing'
      }));
      setSearchResults(formatted);
    } catch (error) {
      console.error('Error loading patients:', error);
      toast.error('Failed to load patients');
    } finally {
      setIsSearching(false);
    }
  };
  const handleSelectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    setSearchQuery('');
    setStep('session_creation');
  };
  const handleNewPatient = () => {
    setStep('new-patient');
  };
  const handleSelectCheckedIn = (appt: CheckedInAppt) => {
    setSelectedPatient({
      id: appt.patient_id,
      full_name: appt.full_name,
      email: appt.email || '',
      phone: appt.phone || '',
      has_relationship: true,
      type: 'existing',
    });
    setSearchQuery('');
    setStep('session_creation');
  };
  const handleConfirmPatient = async () => {
    if (!selectedPatient || !kioskData) return;
    setLoading(true);
    try {
      const actionType = selectedPatient.type === 'new' ? 'register_new' : 'link_existing';
      const {
        data,
        error
      } = await supabase.functions.invoke('kiosk-patient-register', {
        body: {
          session_token: sessionToken,
          doctor_id: kioskData.doctor_id,
          patient_data: selectedPatient,
          action_type: actionType
        }
      });
      if (error) throw error;
      if (data?.success) {
        // Update patient ID if new patient was registered
        if (data.patient_id && selectedPatient.type === 'new') {
          setSelectedPatient({
            ...selectedPatient,
            id: data.patient_id
          });
        }
        // Automatically proceed to session creation
        toast.success('Patient registered successfully!');
        setStep('session_creation');
      } else {
        toast.error('Registration failed');
      }
    } catch (error) {
      console.error('Registration error:', error);
      toast.error('Failed to complete check-in');
    } finally {
      setLoading(false);
    }
  };
  const resetKiosk = () => {
    setStep('welcome');
    setSearchQuery('');
    setSearchResults([]);
    setSelectedPatient(null);
    const token = `KIOSK_${kioskData?.kiosk_identifier}_${Date.now()}`;
    setSessionToken(token);
    setCurrentSessionId(null);
    setCurrentSessionType(null);
    setCurrentAnalysisType(null);
    setCompletedAnalysisId(null);
    setCompletedAnalysisData(null);
    loadCheckedInPatients();
  };
  const handleExitKiosk = () => {
    if (step !== 'welcome' && !confirm('Are you sure you want to exit kiosk mode?')) {
      return;
    }
    navigate('/doctor/dashboard');
  };
  return <div className="h-screen bg-background flex flex-col overflow-hidden">
      {/* Compact Header with Both Logos */}
      <header className="bg-card border-b border-border px-4 py-2">
        <div className="max-w-screen-2xl mx-auto flex items-center justify-between">
          {/* Medikno Logo - Left */}
          <div className="flex items-center gap-3 min-w-[200px]">
            <div className="flex flex-col items-center">
              <img src={MEDIKNO_LOGO} alt="Medikno Logo" className="h-10 w-auto" />
              <span className="text-[10px] font-semibold text-primary mt-0.5">AI Powered</span>
            </div>
          </div>

          {/* Clinic Name & Doctor - Center */}
          <div className="text-center flex-1">
            <h1 className="text-xl font-bold text-foreground">
              {kioskData?.kiosk_name || 'Loading...'}
            </h1>
            {kioskData?.doctor_name && <p className="text-sm text-muted-foreground">
                Dr. {kioskData.doctor_name}
              </p>}
          </div>

          {/* Clinic Logo & Buttons - Right */}
          <div className="flex items-center gap-3 min-w-[200px] justify-end">
            {/* Clinic Logo */}
            {kioskData?.clinic_logo_url && <div className="flex flex-col items-center">
                <img src={kioskData.clinic_logo_url} alt="Clinic Logo" className="h-10 w-auto object-contain" />
                {kioskData?.clinic_name && <span className="text-[10px] font-semibold text-muted-foreground mt-0.5">
                    {kioskData.clinic_name}
                  </span>}
              </div>}
            {step !== 'welcome' && step !== 'success' && step !== 'complete' && step !== 'thank-you' && step !== 'session_creation' && step !== 'scanning' && <EnhancedButton variant="outline" size="sm" onClick={() => {
            if (step === 'search') setStep('welcome');else if (step === 'new-patient') setStep('search');else if (step === 'confirm') setStep('search');
          }}>
                <ArrowLeft className="mr-1 h-4 w-4" />
                Back
              </EnhancedButton>}
            <EnhancedButton variant="ghost" size="sm" onClick={handleExitKiosk} className="text-muted-foreground hover:text-destructive" title="Exit Kiosk Mode">
              <LogOut className="mr-1 h-4 w-4" />
              Exit
            </EnhancedButton>
            <Avatar className="h-9 w-9">
              <AvatarFallback className="bg-primary/10">
                <Settings className="h-5 w-5 text-primary" />
              </AvatarFallback>
            </Avatar>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="flex-1 p-3 overflow-hidden">
        <div className="w-full max-w-4xl mx-auto h-full">
          <ScrollArea className="h-full w-full pr-4">
            <AnimatePresence mode="wait">
            {step === 'welcome' && <motion.div key="welcome" initial={{
              opacity: 0,
              y: 20
            }} animate={{
              opacity: 1,
              y: 0
            }} exit={{
              opacity: 0,
              y: -20
            }} className="space-y-4">
                <div className="text-center space-y-4">
                  <div className="space-y-2">
                    <h2 className="text-3xl font-bold text-foreground">
                      Welcome to {kioskData?.kiosk_name || 'Our Clinic'}
                    </h2>
                    {kioskData?.doctor_name && <p className="text-xl text-primary font-semibold">
                        With Dr. {kioskData.doctor_name}
                      </p>}
                    <p className="text-lg text-muted-foreground">
                      Please check in to begin your visit
                    </p>
                  </div>
                  <EnhancedButton size="lg" onClick={() => setStep('search')} className="h-16 px-12 text-lg text-white">
                    Start Check-In
                  </EnhancedButton>
                </div>

                {/* Checked-in waiting strip */}
                <CheckedInPatientsStrip
                  patients={checkedInPatients}
                  onSelect={handleSelectCheckedIn}
                  title="Waiting now — tap your name"
                />



                {/* Advertisement Section on Welcome */}
                <motion.div initial={{
                opacity: 0,
                y: 20
              }} animate={{
                opacity: 1,
                y: 0
              }} transition={{
                delay: 0.4
              }} className="mt-6">
                  <h3 className="text-xl font-bold text-center mb-3">Our Services</h3>
                  <div className="bg-muted/30 rounded-lg p-4 border">
                    <div className="h-48">
                      <AdvertisementCarousel advertisements={doctorServices} autoPlayInterval={4000} />
                    </div>
                  </div>
                </motion.div>
              </motion.div>}

            {step === 'search' && <motion.div key="search" initial={{
              opacity: 0,
              y: 20
            }} animate={{
              opacity: 1,
              y: 0
            }} exit={{
              opacity: 0,
              y: -20
            }} className="space-y-4">
                {/* About Section - Doctor's Services */}
                <div className="text-center space-y-2 mb-4">
                  
                  <p className="text-sm text-muted-foreground">
                    Welcome to our clinic. Find your profile below to get started.
                  </p>
                </div>

                {/* Checked-in waiting strip */}
                <CheckedInPatientsStrip
                  patients={checkedInPatients}
                  onSelect={handleSelectCheckedIn}
                  title="Checked in today"
                />

                {/* Display doctor services if available */}
                {doctorServices.length > 0}
                
                {/* Dropdown Search */}
                <div className="space-y-3">
                  <h3 className="text-base font-semibold text-center">Find Your Profile</h3>
                  
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button 
                        variant="outline" 
                        className="w-full h-12 justify-between text-muted-foreground hover:text-foreground"
                      >
                        <span className="flex items-center gap-2">
                          <Search className="h-4 w-4" />
                          {selectedPatient ? selectedPatient.full_name : "Select your profile..."}
                        </span>
                        <ChevronDown className="h-4 w-4 opacity-50" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent 
                      className="w-[var(--radix-popover-trigger-width)] p-0" 
                      align="start"
                      sideOffset={4}
                    >
                      <div className="flex flex-col">
                        {/* Search Input Inside Dropdown */}
                        <div className="p-2 border-b">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input 
                              placeholder="Search by name, email, or phone..." 
                              value={searchQuery} 
                              onChange={(e) => setSearchQuery(e.target.value)} 
                              className="h-9 text-sm pl-10 border-0 focus-visible:ring-0 focus-visible:ring-offset-0" 
                            />
                          </div>
                        </div>

                        {/* Patient List */}
                        {isSearching ? (
                          <div className="flex items-center justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-primary" />
                          </div>
                        ) : (
                          <ScrollArea className="max-h-[300px]">
                            <div className="p-2 space-y-1">
                              {(() => {
                                const filteredPatients = searchResults.filter(
                                  patient =>
                                    patient.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                    patient.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                    patient.phone?.toLowerCase().includes(searchQuery.toLowerCase())
                                );
                                
                                if (filteredPatients.length > 0) {
                                  return filteredPatients.map((patient) => (
                                    <div
                                      key={patient.id}
                                      onClick={() => handleSelectPatient(patient)}
                                      className="flex items-center justify-between p-2 rounded-md hover:bg-accent cursor-pointer transition-colors group"
                                    >
                                      <div className="flex items-center space-x-2">
                                        <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                                          <User className="w-4 h-4 text-primary" />
                                        </div>
                                        <div>
                                          <h4 className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors">
                                            {patient.full_name}
                                          </h4>
                                          <p className="text-xs text-muted-foreground">{patient.email}</p>
                                          {patient.phone && (
                                            <p className="text-[10px] text-muted-foreground">{patient.phone}</p>
                                          )}
                                        </div>
                                      </div>
                                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                                    </div>
                                  ));
                                } else if (searchQuery) {
                                  return (
                                    <div className="text-center py-6">
                                      <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                                      <h3 className="text-sm font-medium mb-1">No Patients Found</h3>
                                      <p className="text-xs text-muted-foreground">
                                        No patients match your search criteria.
                                      </p>
                                    </div>
                                  );
                                } else {
                                  return (
                                    <div className="text-center py-6">
                                      <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                                      <h3 className="text-sm font-medium mb-1">No Active Patients</h3>
                                      <p className="text-xs text-muted-foreground">
                                        You have no active patients yet.
                                      </p>
                                    </div>
                                  );
                                }
                              })()}
                            </div>
                          </ScrollArea>
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="pt-4 border-t border-border">
                  <EnhancedButton variant="outline" size="lg" onClick={handleNewPatient} className="w-full h-12">
                    <UserPlus className="mr-2 h-5 w-5" />
                    I'm a New Patient
                  </EnhancedButton>
                </div>
              </motion.div>}


            {step === 'new-patient' && <motion.div key="new-patient" initial={{
              opacity: 0,
              y: 20
            }} animate={{
              opacity: 1,
              y: 0
            }} exit={{
              opacity: 0,
              y: -20
            }}>
                <KioskNewPatientForm onSubmit={async (patientData) => {
                if (!kioskData) return;
                
                const newPatient = {
                  id: '',
                  full_name: patientData.full_name,
                  email: patientData.email,
                  phone: patientData.phone,
                  birth_date: patientData.birth_date,
                  gender: patientData.gender,
                  medical_conditions: patientData.medical_conditions,
                  allergies: patientData.allergies,
                  type: 'new'
                };
                
                setSelectedPatient(newPatient);
                setLoading(true);
                
                try {
                  // Automatically register the new patient
                  const { data, error } = await supabase.functions.invoke('kiosk-patient-register', {
                    body: {
                      session_token: sessionToken,
                      doctor_id: kioskData.doctor_id,
                      patient_data: newPatient,
                      action_type: 'register_new'
                    }
                  });
                  
                  if (error) throw error;
                  
                  if (data?.success && data.patient?.id) {
                    // Update patient with the new ID
                    setSelectedPatient({
                      ...newPatient,
                      id: data.patient.id
                    });
                    setIsNewPatient(true);
                    toast.success('Patient registered successfully!');
                    // Go directly to baseline session creation
                    setStep('session_creation');
                  } else {
                    toast.error('Registration failed');
                    setStep('search');
                  }
                } catch (error: any) {
                  console.error('Registration error:', error);
                  toast.error('Failed to register patient');
                  setStep('search');
                } finally {
                  setLoading(false);
                }
              }} onCancel={() => setStep('search')} />
              </motion.div>}


            {/* Session Creation Step */}
            {step === 'session_creation' && selectedPatient && kioskData && <motion.div key="session-creation" initial={{
              opacity: 0
            }} animate={{
              opacity: 1
            }} exit={{
              opacity: 0
            }} className="h-full">
                <SessionWizard 
                  preSelectedPatientId={selectedPatient.id} 
                  isKioskMode={true} 
                  kioskId={kioskId} 
                  isNewPatient={isNewPatient}
                  doctorId={kioskData.doctor_id}
                  branchId={kioskBranchId}
                  onSessionCreated={(sessionId: string, sessionType: string, analysisType: string) => {
                console.log('Session created in kiosk:', {
                  sessionId,
                  sessionType,
                  analysisType
                });
                setCurrentSessionId(sessionId);
                setCurrentSessionType(sessionType);
                setCurrentAnalysisType(analysisType);
                setIsNewPatient(false);
                setStep('scanning');
              }} onCancel={() => {
                setStep('search');
                setIsNewPatient(false);
              }} />
              </motion.div>}

            {/* Scanning Step */}
            {step === 'scanning' && selectedPatient && kioskData && currentSessionId && <motion.div key="scanning" initial={{
              opacity: 0
            }} animate={{
              opacity: 1
            }} exit={{
              opacity: 0
            }} className="h-full">
                <UnifiedScanRouter patientId={selectedPatient.id} sessionId={currentSessionId} sessionType={currentSessionType} analysisType={currentAnalysisType} isKioskMode={true} kioskId={kioskId} onScanComplete={(analysisId: string, analysisData: any) => {
                console.log('Scan completed in kiosk:', {
                  analysisId
                });
                setCompletedAnalysisId(analysisId);
                setCompletedAnalysisData(analysisData);
                setStep('thank-you');
              }} onCancel={() => {
                setStep('session_creation');
              }} />
              </motion.div>}

            {/* Thank You Step */}
            {step === 'thank-you' && selectedPatient && kioskData && <motion.div key="thank-you" initial={{
              opacity: 0
            }} animate={{
              opacity: 1
            }} exit={{
              opacity: 0
            }} className="h-full">
                <KioskThankYouScreen patientName={selectedPatient.full_name} doctorName={kioskData.doctor_name} clinicName={kioskData.kiosk_name} message={`✅ Analysis complete! Results have been shared with Dr. ${kioskData.doctor_name}`} onComplete={() => setStep('complete')} autoResetSeconds={10} />
              </motion.div>}

            {/* Complete Step - Show Report */}
            {step === 'complete' && completedAnalysisData && selectedPatient && <motion.div key="complete" initial={{
              opacity: 0
            }} animate={{
              opacity: 1
            }} exit={{
              opacity: 0
            }} className="h-full flex flex-col">
                <div className="flex-1 overflow-auto">
                  <UnifiedDoctorFacialReport analysis={completedAnalysisData} patientName={selectedPatient.full_name} mode="embedded" showClinicalActions={false} />
                </div>
                
                <div className="border-t bg-card p-6 shadow-lg">
                  <div className="flex gap-4 max-w-4xl mx-auto">
                    <EnhancedButton onClick={async () => {
                      await safePrint({
                        documentTitle: `Report - ${selectedPatient?.full_name || 'Patient'} - ${new Date().toLocaleDateString()}`,
                        onError: (error) => {
                          console.error('Print error:', error);
                          toast.error('Print failed. Please try again.');
                        }
                      });
                    }} variant="outline" className="flex-1" size="lg">
                      Print Report
                    </EnhancedButton>
                    <EnhancedButton onClick={resetKiosk} className="flex-1" size="lg">
                      Next Patient
                    </EnhancedButton>
                    <EnhancedButton variant="ghost" onClick={handleExitKiosk} size="lg">
                      <LogOut className="mr-2 h-5 w-5" />
                      Exit
                    </EnhancedButton>
                  </div>
                </div>
              </motion.div>}

            {step === 'confirm' && selectedPatient && <motion.div key="confirm" initial={{
              opacity: 0,
              y: 20
            }} animate={{
              opacity: 1,
              y: 0
            }} exit={{
              opacity: 0,
              y: -20
            }} className="space-y-4">
                <div className="text-center">
                  <h2 className="text-2xl font-bold text-foreground">
                    Confirm Your Information
                  </h2>
                </div>

                <EnhancedCard className="p-4">
                  <div className="space-y-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Full Name</p>
                      <p className="text-base font-semibold">{selectedPatient.full_name}</p>
                    </div>
                    {selectedPatient.email && <div>
                        <p className="text-xs text-muted-foreground">Email</p>
                        <p className="text-sm">{selectedPatient.email}</p>
                      </div>}
                    {selectedPatient.phone && <div>
                        <p className="text-xs text-muted-foreground">Phone</p>
                        <p className="text-sm">{selectedPatient.phone}</p>
                      </div>}
                    {selectedPatient.birth_date && <div>
                        <p className="text-xs text-muted-foreground">Date of Birth</p>
                        <p className="text-sm">{new Date(selectedPatient.birth_date).toLocaleDateString()}</p>
                      </div>}
                  </div>
                </EnhancedCard>

                <div className="flex gap-3">
                  <EnhancedButton variant="outline" size="lg" onClick={() => setStep('search')} className="flex-1 h-12">
                    Go Back
                  </EnhancedButton>
                  <EnhancedButton size="lg" onClick={handleConfirmPatient} disabled={loading} className="flex-1 h-12">
                    {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <>
                        <Check className="mr-2 h-5 w-5" />
                        Confirm & Check In
                      </>}
                  </EnhancedButton>
                </div>
              </motion.div>}

            {step === 'success' && <motion.div key="success" initial={{
              opacity: 0,
              scale: 0.9
            }} animate={{
              opacity: 1,
              scale: 1
            }} exit={{
              opacity: 0,
              scale: 0.9
            }} className="text-center space-y-4">
                <motion.div initial={{
                scale: 0
              }} animate={{
                scale: 1
              }} transition={{
                delay: 0.2,
                type: 'spring'
              }} className="mx-auto w-20 h-20 rounded-full bg-scoring-excellent/10 flex items-center justify-center">
                  <Check className="h-10 w-10 text-scoring-excellent" />
                </motion.div>
                
                <div className="space-y-2">
                  <h2 className="text-2xl font-bold text-foreground">
                    Check-In Complete!
                  </h2>
                  <p className="text-base text-muted-foreground">
                    Please have a seat. Our staff will assist you shortly.
                  </p>
                </div>

                <EnhancedButton size="lg" variant="outline" onClick={resetKiosk} className="h-12 px-8">
                  Start New Check-In
                </EnhancedButton>
              </motion.div>}
            </AnimatePresence>
          </ScrollArea>
        </div>
      </div>
    </div>;
};