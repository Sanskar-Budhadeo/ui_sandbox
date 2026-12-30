import { saveClinicPatientReferral } from '@/lib/patients/patientReferral';
import { appointmentRef } from '@/lib/displayRef';
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, 
  Search, 
  UserPlus, 
  Loader2, 
  Settings, 
  LogOut, 
  ChevronDown, 
  MapPin, 
  Stethoscope, 
  Syringe, 
  Check,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Calendar,
  Clock,
  FlaskConical,
  ShieldAlert
} from 'lucide-react';
import { CancerScreeningCapture } from '@/components/cancer/CancerScreeningCapture';
import { LeprosyScreeningWizard } from '@/components/leprosy/LeprosyScreeningWizard';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { KioskNewPatientForm } from '@/components/kiosk/KioskNewPatientForm';
import { AdvertisementCarousel } from '@/components/kiosk/AdvertisementCarousel';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { SessionWizard } from '@/shared/components/scan/SessionWizard';
import { UnifiedScanRouter } from '@/shared/components/scan/UnifiedScanRouter';
import { ComprehensiveFacialScanInterface } from '@/shared/components/scan/ComprehensiveFacialScanInterface';
import { ComprehensiveHairScanInterface } from '@/shared/components/scan/ComprehensiveHairScanInterface';
import { KioskThankYouScreen } from '@/components/kiosk/KioskThankYouScreen';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useKioskAuth } from '@/hooks/useKioskAuth';
import { useActivePractitioner } from '@/contexts/ActivePractitionerContext';
import { ThermalTokenPrinter, TokenSlipData } from '@/staff/components/checkin/ThermalTokenPrinter';
import { useProcedureCheckIn } from '@/hooks/useProcedureCheckIn';
import { useAppointmentIntegration } from '@/hooks/useAppointmentIntegration';
import { useBranchDoctors } from '@/hooks/useBranchDoctors';
import { Label } from '@/components/ui/label';
import { LabTestBookingDialog } from '@/components/lab/LabTestBookingDialog';

import { useAuth } from '@/shared/hooks';
import { SelectProcedureStep } from '@/shared/components/procedures/booking/SelectProcedureStep';
import { ConfigureBookingStep } from '@/shared/components/procedures/booking/ConfigureBookingStep';
import { SetupRemindersStep } from '@/shared/components/procedures/booking/SetupRemindersStep';
import { useProcedureBookings } from '@/hooks/useProcedureBookings';

import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';
const MEDIKNO_LOGO = MEDIKNO_LOGO_URL;

type SessionMode = 'clinical' | 'procedure' | 'appointment' | 'lab_test' | 'cancer_screening' | 'leprosy_screening';
type KioskStep = 'welcome' | 'search' | 'new-patient' | 'session_creation' | 'scanning' | 'thank-you' | 'procedure_list' | 'procedure_scanning' | 'procedure_impromptu' | 'appointment_list' | 'appointment_checkin' | 'lab_test_booking' | 'cancer_screening' | 'leprosy_screening';

interface TodayAppointment {
  id: string;
  appointment_date: string;
  appointment_type: string;
  status: string;
  notes: string | null;
  patient_id: string;
  patient_name: string;
  patient_phone?: string;
  procedure_name?: string;
  duration_minutes?: number;
}

interface Patient {
  id: string;
  clinic_patient_id?: string | null;
  patient_code?: string | null;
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
  device_name?: string;
  doctor_name?: string;
  clinic_id?: string;
  clinic_logo_url?: string;
  clinic_name?: string;
  branch_id?: string;
  branch_name?: string;
}

export const KioskDashboard = () => {
  const navigate = useNavigate();
  const { kioskSession, logoutKiosk } = useKioskAuth();
  const { activePractitioner, lock } = useActivePractitioner();
  const [tokenSlip, setTokenSlip] = useState<TokenSlipData | null>(null);
  const { checkIn, isCheckingIn } = useProcedureCheckIn();
  const { user } = useAuth();
  const { findAppointmentForPatient, markAppointmentScanCompleted, createWalkInAppointment } = useAppointmentIntegration();
  
  // Support both kiosk mode (with staff session) and doctor-embedded mode
  const isEmbeddedMode = !kioskSession && !!user;
  const [sessionMode, setSessionMode] = useState<SessionMode | null>(null);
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
  const [currentAppointmentId, setCurrentAppointmentId] = useState<string | null>(null);

  // Walk-in doctor selection (for clinical session) and clinic doctors list
  const [clinicDoctors, setClinicDoctors] = useState<Array<{ id: string; full_name: string }>>([]);
  const [walkInDoctorId, setWalkInDoctorId] = useState<string | null>(null);
  const [walkInBranchId, setWalkInBranchId] = useState<string | null>(null);
  const [clinicBranches, setClinicBranches] = useState<Array<{ id: string; branch_name: string }>>([]);
  const { data: branchDoctors = [] } = useBranchDoctors(kioskData?.clinic_id, walkInBranchId || kioskData?.branch_id);

  // Default the walk-in doctor to the kiosk's assigned doctor whenever kiosk loads
  useEffect(() => {
    if (kioskData?.doctor_id && !walkInDoctorId) {
      setWalkInDoctorId(kioskData.doctor_id);
    }
  }, [kioskData?.doctor_id, walkInDoctorId]);

  // Default the walk-in branch and load clinic branches for the operator to switch
  useEffect(() => {
    if (kioskData?.branch_id && !walkInBranchId) {
      setWalkInBranchId(kioskData.branch_id);
    }
  }, [kioskData?.branch_id, walkInBranchId]);

  useEffect(() => {
    const loadClinicBranches = async () => {
      if (!kioskData?.clinic_id) return;
      const { data } = await supabase
        .from('clinic_branches')
        .select('id, branch_name')
        .eq('clinic_id', kioskData.clinic_id)
        .eq('is_active', true)
        .order('branch_name');
      setClinicBranches(data || []);
    };
    loadClinicBranches();
  }, [kioskData?.clinic_id]);

  // Embedded mode branch selection
  const [embeddedBranchId, setEmbeddedBranchId] = useState<string | null>(null);
  const [doctorBranches, setDoctorBranches] = useState<Array<{ id: string; branch_name: string }>>([]);
  const [showBranchSelector, setShowBranchSelector] = useState(isEmbeddedMode);
  const [completedAnalysisData, setCompletedAnalysisData] = useState<any>(null);
  const [staffPermissions, setStaffPermissions] = useState<any>(null);
  const [doctorServices, setDoctorServices] = useState<Array<{
    title: string;
    description: string;
    image: string;
  }>>([]);
  
  // Procedure flow state
  const [scheduledProcedures, setScheduledProcedures] = useState<any[]>([]);
  const [selectedProcedureSession, setSelectedProcedureSession] = useState<any>(null);
  const [procedureScanType, setProcedureScanType] = useState<'facial' | 'hair' | null>(null);
  const [isImpromptu, setIsImpromptu] = useState(false);
  
  // Appointment flow state
  const [todayAppointments, setTodayAppointments] = useState<TodayAppointment[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<TodayAppointment | null>(null);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [impromptuStep, setImpromptuStep] = useState<'select' | 'configure'>(  'select');
  const [impromptuBookingData, setImpromptuBookingData] = useState<any>({
    patient_id: null,
    procedure_id: null,
    branch_id: null,
    start_date: new Date().toISOString().split('T')[0],
    start_time: '10:00',
    total_sessions: 1,
    session_frequency: 'weekly',
    custom_interval_days: 7,
    notes: '',
    reminders: {
      pre_procedure: true,
      daily_care: false,
      daily_care_days: 0,
      session_reminder: true
    }
  });
  const { createBooking } = useProcedureBookings();

  // Debug impromptu booking state
  useEffect(() => {
    if (isImpromptu && impromptuStep === 'configure') {
      console.log('🔍 Impromptu Booking Debug:', {
        procedure_id: impromptuBookingData.procedure_id,
        start_date: impromptuBookingData.start_date,
        start_time: impromptuBookingData.start_time,
        total_sessions: impromptuBookingData.total_sessions,
        buttonShouldBeEnabled: !!(impromptuBookingData.procedure_id && impromptuBookingData.start_date && impromptuBookingData.start_time && !loading)
      });
    }
  }, [isImpromptu, impromptuStep, impromptuBookingData, loading]);

  // Load doctor branches for embedded mode selection
  useEffect(() => {
    const loadDoctorBranches = async () => {
      if (!user || !isEmbeddedMode) return;
      
      try {
        const { data: doctorProfile } = await supabase
          .from('doctor_profiles')
          .select('clinic_id')
          .eq('user_id', user.id)
          .single();

        if (doctorProfile?.clinic_id) {
          const { data: branches } = await supabase
            .from('clinic_branches')
            .select('id, branch_name')
            .eq('clinic_id', doctorProfile.clinic_id)
            .eq('is_active', true)
            .order('branch_name');
          
          setDoctorBranches(branches || []);
          
          // Auto-select if only one branch
          if (branches && branches.length === 1) {
            setEmbeddedBranchId(branches[0].id);
            setShowBranchSelector(false);
          }
        }
      } catch (error) {
        console.error('Error loading branches:', error);
      }
    };

    loadDoctorBranches();
  }, [user, isEmbeddedMode]);

  useEffect(() => {
    const loadEmbeddedKioskData = async () => {
      if (!user || !embeddedBranchId) return;
      
      try {
        // Fetch doctor's profile with clinic data
        const { data: doctorProfile } = await supabase
          .from('doctor_profiles')
          .select('clinic_id, clinic_name, clinic_logo_url')
          .eq('user_id', user.id)
          .single();

        const { data: profile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', user.id)
          .single();

        const { data: branch } = await supabase
          .from('clinic_branches')
          .select('branch_name')
          .eq('id', embeddedBranchId)
          .single();

        setKioskData({
          id: 'embedded',
          kiosk_identifier: 'doctor-embedded',
          doctor_id: user.id,
          kiosk_name: 'Doctor Kiosk',
          doctor_name: profile?.full_name || 'Doctor',
          clinic_id: doctorProfile?.clinic_id,
          clinic_name: doctorProfile?.clinic_name || 'Clinic',
          clinic_logo_url: doctorProfile?.clinic_logo_url,
          branch_id: embeddedBranchId,
          branch_name: branch?.branch_name
        });

        // Create session token for embedded mode
        const token = `DOCTOR_EMBEDDED_${user.id}_${Date.now()}`;
        setSessionToken(token);

        // Load doctor's services
        const { data: servicesData } = await supabase
          .from('doctor_services')
          .select('service_name, description, image_url')
          .eq('doctor_id', user.id)
          .eq('is_active', true)
          .order('display_order', { ascending: true });

        if (servicesData && servicesData.length > 0) {
          const formattedServices = servicesData.map(service => ({
            title: service.image_url ? `${service.image_url} ${service.service_name}` : service.service_name,
            description: service.description,
            image: service.image_url || '🔬'
          }));
          setDoctorServices(formattedServices);
        } else {
          // Set default services if none configured
          setDoctorServices([
            {
              title: '🌟 Premium Skin Analysis',
              description: 'Get comprehensive insights into your skin health with our AI-powered analysis',
              image: '🔬'
            },
            {
              title: '💆‍♀️ Advanced Hair Treatment',
              description: 'Restore your hair health with personalized treatment plans',
              image: '💇'
            },
            {
              title: '🎯 Personalized Care',
              description: 'Receive customized recommendations based on your unique analysis',
              image: '📋'
            }
          ]);
        }
      } catch (error) {
        console.error('Error loading embedded kiosk data:', error);
        toast.error('Failed to load kiosk data');
      }
    };

    if (kioskSession?.kioskId) {
      loadKioskData();
    } else if (isEmbeddedMode && user && embeddedBranchId) {
      loadEmbeddedKioskData();
    }
  }, [kioskSession, isEmbeddedMode, user, embeddedBranchId]);

  // Load all patients when entering search step
  useEffect(() => {
    const timer = setTimeout(() => {
    if (step === 'search' && kioskData?.doctor_id) {
      loadAllPatients();
    }
    }, 300);
    return () => clearTimeout(timer);
  }, [step, kioskData?.doctor_id, searchQuery]);

  const loadKioskData = async () => {
    if (!kioskSession) return;
    
    try {
      // Fetch kiosk data using kioskId from session
      const { data, error } = await supabase
        .from('kiosk_devices')
        .select(`
          *,
          clinic_branches!inner(branch_name)
        `)
        .eq('id', kioskSession.kioskId)
        .eq('status', 'active')
        .single();

      if (error) throw error;
      if (!data) {
        toast.error('Kiosk not found');
        logoutKiosk();
        navigate('/kiosk/login');
        return;
      }

      // Fetch doctor's profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', data.doctor_id)
        .single();

      // Fetch doctor's clinic profile with logo
      const { data: doctorProfileData } = await supabase
        .from('doctor_profiles')
        .select('clinic_id, clinic_logo_url, clinic_name')
        .eq('user_id', data.doctor_id)
        .single();

      const kioskWithDoctor = {
        id: data.id,
        kiosk_identifier: data.device_code,
        doctor_id: data.doctor_id,
        kiosk_name: data.device_name,
        device_name: data.device_name,
        doctor_name: profileData?.full_name || 'Doctor',
        clinic_id: doctorProfileData?.clinic_id,
        clinic_logo_url: doctorProfileData?.clinic_logo_url,
        clinic_name: doctorProfileData?.clinic_name,
        branch_id: data.branch_id,
        branch_name: data.clinic_branches?.branch_name
      };
      
      setKioskData(kioskWithDoctor);

      // Fetch doctor's services
      const { data: servicesData } = await supabase
        .from('doctor_services')
        .select('service_name, description, image_url')
        .eq('doctor_id', data.doctor_id)
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (servicesData && servicesData.length > 0) {
        const formattedServices = servicesData.map(service => ({
          title: service.image_url ? `${service.image_url} ${service.service_name}` : service.service_name,
          description: service.description,
          image: service.image_url || '🔬'
        }));
        setDoctorServices(formattedServices);
      } else {
        // Default services if none are configured
        setDoctorServices([
          {
            title: '🌟 Premium Skin Analysis',
            description: 'Get comprehensive insights into your skin health with our AI-powered analysis',
            image: '🔬'
          },
          {
            title: '💆‍♀️ Advanced Hair Treatment',
            description: 'Restore your hair health with personalized treatment plans',
            image: '💇'
          },
          {
            title: '🎯 Personalized Care',
            description: 'Receive customized recommendations based on your unique analysis',
            image: '📋'
          }
        ]);
      }

      // Create session token
      const token = `KIOSK_${data.device_code}_${Date.now()}`;
      setSessionToken(token);

      // Load staff permissions if staff is assigned
      if (kioskSession?.staffRole) {
        const { getPermissions } = await import('@/staff/utils/permissions');
        const permissions = getPermissions(kioskSession.staffRole as any);
        setStaffPermissions(permissions);
      }
    } catch (error) {
      console.error('Error loading kiosk:', error);
      toast.error('Failed to load kiosk');
      logoutKiosk();
      navigate('/kiosk/login');
    }
  };

  const loadAllPatients = async () => {
    if (!kioskData?.doctor_id) return;
    setIsSearching(true);
    try {
      const { data, error } = await supabase.functions.invoke('kiosk-patient-search', {
        body: {
          doctor_id: kioskData.doctor_id,
          branch_id: embeddedBranchId || kioskData.branch_id,
          search_query: searchQuery
        }
      });

      if (error) throw error;

      const formatted = (data?.patients || [])
        .filter((p: any) => p.patient_type === 'existing')
        .map((patient: any) => ({
          id: patient.id,
          full_name: patient.full_name,
          email: patientContactEmail(patient.email),
          phone: patient.phone,
          clinic_patient_id: patient.clinic_patient_id,
          patient_code: patient.patient_code,
          has_relationship: patient.has_relationship,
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

  // Load today's appointments for the branch
  const loadTodayAppointments = async () => {
    if (!kioskData?.doctor_id) return;
    setLoadingAppointments(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const branchId = embeddedBranchId || kioskData.branch_id;
      
      let query = supabase
        .from('appointments')
        .select(`
          id,
          appointment_date,
          appointment_type,
          status,
          notes,
          patient_id,
          duration_minutes,
          profiles!appointments_patient_id_fkey(full_name, phone),
          appointment_services(service_name)
        `)
        .eq('doctor_id', kioskData.doctor_id)
        .gte('appointment_date', `${today}T00:00:00`)
        .lte('appointment_date', `${today}T23:59:59`)
        .in('status', ['scheduled', 'booked', 'confirmed', 'waiting'])
        .is('deleted_at', null)
        .order('appointment_date', { ascending: true });

      // Filter by branch if available
      if (branchId) {
        query = query.eq('branch_id', branchId);
      }

      const { data, error } = await query;

      if (error) throw error;

      const formatted: TodayAppointment[] = (data || []).map((apt: any) => ({
        id: apt.id,
        appointment_date: apt.appointment_date,
        appointment_type: apt.appointment_type,
        status: apt.status,
        notes: apt.notes,
        patient_id: apt.patient_id,
        patient_name: apt.profiles?.full_name || 'Unknown Patient',
        patient_phone: apt.profiles?.phone,
        procedure_name: apt.appointment_services?.[0]?.service_name,
        duration_minutes: apt.duration_minutes
      }));

      setTodayAppointments(formatted);
    } catch (error) {
      console.error('Error loading appointments:', error);
      toast.error('Failed to load today\'s appointments');
    } finally {
      setLoadingAppointments(false);
    }
  };

  // Handle appointment check-in selection
  const handleSelectAppointment = async (appointment: TodayAppointment) => {
    setSelectedAppointment(appointment);
    
    // Auto-select the patient
    const patient: Patient = {
      id: appointment.patient_id,
      full_name: appointment.patient_name,
      email: '',
      phone: appointment.patient_phone || '',
      type: 'existing'
    };
    setSelectedPatient(patient);
    setStep('appointment_checkin');
  };

  // Start scan from appointment check-in
  const handleAppointmentCheckIn = async () => {
    if (!selectedAppointment || !selectedPatient || !kioskData) return;
    
    setLoading(true);
    try {
      const attendedBy = activePractitioner?.name || kioskSession?.staffName || null;

      // Update appointment status to 'checked_in'
      const { error: updateError } = await supabase
        .from('appointments')
        .update({ 
          status: 'checked_in',
          checked_in_at: new Date().toISOString(),
          checked_in_by: activePractitioner?.userId ?? null,
          checked_in_by_name: attendedBy,
        })
        .eq('id', selectedAppointment.id);

      if (updateError) throw updateError;

      toast.success('Patient checked in successfully!');

      // Queue slip the patient can carry, naming who checked them in.
      setTokenSlip({
        tokenNumber: (selectedAppointment as any).token_number || appointmentRef((selectedAppointment as any).start_time, 'T'),
        patientName: selectedPatient.full_name,
        doctorName: kioskData.doctor_name || 'Attending Doctor',
        roomName: kioskData.branch_name || 'Reception',
        clinicName: kioskData.clinic_name,
        branchName: kioskData.branch_name,
        arrivalTime: new Date().toISOString(),
        checkedInBy: attendedBy || undefined,
      });
      
      // Proceed to session creation for scanning
      setStep('session_creation');
    } catch (error) {
      console.error('Check-in error:', error);
      toast.error('Failed to check in patient');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectPatient = async (patient: Patient) => {
    setSelectedPatient(patient);
    setSearchQuery('');
    // Don't auto-navigate, let user click Next button
  };

  const loadScheduledProcedures = async (patientId: string) => {
    if (!kioskData?.doctor_id) return;
    setIsSearching(true);
    try {
      const { data, error } = await supabase
        .from('procedure_sessions')
        .select(`
          id,
          session_number,
          scheduled_date,
          status,
          booking_id,
          procedure_bookings!inner(
            id,
            patient_id,
            total_sessions,
            clinic_procedures!inner(
              procedure_name,
              procedure_category,
              treatment_category_id,
              treatment_categories(
                analysis_category
              )
            )
          )
        `)
        .eq('procedure_bookings.patient_id', patientId)
        .eq('procedure_bookings.doctor_id', kioskData.doctor_id)
        .in('status', ['scheduled', 'rescheduled'])
        .gte('scheduled_date', new Date().toISOString().split('T')[0])
        .order('scheduled_date', { ascending: true });

      if (error) throw error;
      setScheduledProcedures(data || []);
    } catch (error) {
      console.error('Error loading procedures:', error);
      toast.error('Failed to load scheduled procedures');
      setScheduledProcedures([]);
    } finally {
      setIsSearching(false);
    }
  };


  const handleConfirmImpromptuBooking = async () => {
    if (!selectedPatient || !impromptuBookingData.procedure_id || !kioskData) return;

    setLoading(true);
    try {
      // 1) Create booking + sessions + reminders + calendar appointment via edge function.
      //    Service role bypasses RLS and rolls back on failure.
      const { data: bookingResp, error: bookingErr } = await supabase.functions.invoke(
        'kiosk-create-procedure-booking',
        {
          body: {
            doctor_id: walkInDoctorId || kioskData.doctor_id,
            patient_id: selectedPatient.id,
            procedure_id: impromptuBookingData.procedure_id,
            branch_id: walkInBranchId || kioskData.branch_id,
            start_date: impromptuBookingData.start_date,
            start_time: impromptuBookingData.start_time,
            total_sessions: impromptuBookingData.total_sessions,
            session_frequency: impromptuBookingData.session_frequency,
            custom_interval_days: impromptuBookingData.custom_interval_days,
            notes: impromptuBookingData.notes,
            reminders: impromptuBookingData.reminders,
          },
        }
      );

      if (bookingErr) throw new Error(bookingErr.message || 'Booking service unavailable');
      if (!bookingResp?.success) {
        throw new Error(bookingResp?.error || 'Booking creation failed');
      }

      // 2) Determine scan type from procedure category
      const { data: procRow } = await supabase
        .from('clinic_procedures')
        .select('treatment_categories(analysis_category)')
        .eq('id', impromptuBookingData.procedure_id)
        .maybeSingle();
      const scanType: 'facial' | 'hair' =
        (procRow as any)?.treatment_categories?.analysis_category === 'hair' ? 'hair' : 'facial';

      // 3) Create the patient_scan_sessions row via existing edge function
      const { data: sessionData, error: sessionError } = await supabase.functions.invoke(
        'kiosk-create-session',
        {
          body: {
            patientId: selectedPatient.id,
            doctorId: walkInDoctorId || kioskData.doctor_id,
            sessionType: 'baseline',
            analysisType: scanType,
            kioskId: kioskData.id,
            branchId: walkInBranchId || kioskData.branch_id,
            simpleMode: true,
          },
        }
      );

      if (sessionError) throw new Error(sessionError.message || 'Scan session service unavailable');
      if (!sessionData?.sessionId) throw new Error('Scan session was not created');

      // Pull first procedure_session row so downstream scanning has it
      const firstSession = bookingResp.sessions?.[0] ?? null;

      setCurrentSessionId(sessionData.sessionId);
      setSelectedProcedureSession({ ...(firstSession || {}), patient_scan_session_id: sessionData.sessionId });
      setProcedureScanType(scanType);
      setStep('procedure_scanning');

      // Single, final success toast — only after every step succeeds
      toast.success('Session ready. Starting scan...');
    } catch (error: any) {
      console.error('Impromptu booking error:', error);
      const detail = error?.message || error?.error || 'Unknown error';
      toast.error(`Could not start session: ${detail}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectProcedureSession = async (session: any) => {
    setLoading(true);
    try {
      // Determine scan type from procedure type
      const analysisCategory = session.procedure_bookings?.clinic_procedures?.treatment_categories?.analysis_category;
      const scanType = analysisCategory === 'hair' ? 'hair' : 'facial';
      
      // Create session via edge function (bypasses RLS with service role)
      const { data: sessionData, error: sessionError } = await supabase.functions.invoke('kiosk-create-session', {
        body: {
          patientId: selectedPatient!.id,
          doctorId: walkInDoctorId || kioskData!.doctor_id,
          sessionType: 'baseline',
          analysisType: scanType,
          kioskId: kioskData!.id,
          branchId: walkInBranchId || kioskData!.branch_id,
          simpleMode: true // Just create session, no image processing
        }
      });

      if (sessionError) throw sessionError;

      // Store the patient_scan_sessions ID for the scan interface
      setCurrentSessionId(sessionData.sessionId);
      setSelectedProcedureSession({ ...session, patient_scan_session_id: sessionData.sessionId });
      setProcedureScanType(scanType as 'facial' | 'hair');
      
      setStep('procedure_scanning');
    } catch (error) {
      console.error('Error preparing procedure scan:', error);
      toast.error('Failed to prepare scan session');
    } finally {
      setLoading(false);
    }
  };

  const handleProcedureScanComplete = async (analysisId: string, analysisData: any) => {
    if (!selectedProcedureSession) return;
    
    // Get the user ID based on mode (embedded vs kiosk)
    const checkedInById = isEmbeddedMode ? user?.id : kioskSession?.staffUserId;
    if (!checkedInById) {
      console.error('❌ No user ID available for check-in');
      // Still transition to thank-you even if check-in fails
      setCompletedAnalysisId(analysisId);
      setCompletedAnalysisData(analysisData);
      setStep('thank-you');
      return;
    }
    
    try {
      console.log('✅ Procedure scan complete, linking to session:', selectedProcedureSession.id);
      
      // Link scan to procedure session and wait for completion
      await checkIn({
        sessionId: selectedProcedureSession.id,
        analysisId,
        analysisData,
        checkedInBy: checkedInById
      });
      
      console.log('✅ Check-in complete, navigating to thank you screen');

      // Ensure procedure scans also create/link a same-day walk-in appointment
      // so the doctor's calendar/today list reflects them.
      if (selectedPatient && kioskData) {
        try {
          const today = new Date().toISOString().split('T')[0];
          const doctorIdForLink = kioskData.doctor_id;
          let appointmentId = await findAppointmentForPatient(
            selectedPatient.id,
            doctorIdForLink,
            today
          );
          if (appointmentId) {
            await markAppointmentScanCompleted(appointmentId, analysisId);
          } else {
            appointmentId = await createWalkInAppointment({
              patientId: selectedPatient.id,
              doctorId: doctorIdForLink,
              branchId: walkInBranchId || kioskData.branch_id || null,
              analysisId,
              notes: 'Walk-in procedure scan from kiosk',
            });
          }
          if (appointmentId) {
            console.log('✅ Procedure scan linked to appointment:', appointmentId);
          }
        } catch (e) {
          console.error('Failed to link/create appointment for procedure scan:', e);
        }
      }

      // Store completed analysis data
      setCompletedAnalysisId(analysisId);
      setCompletedAnalysisData(analysisData);

      // Navigate to thank you screen
      setStep('thank-you');

      toast.success('Procedure session completed successfully');
    } catch (error) {
      console.error('❌ Error linking scan to procedure:', error);
      toast.error('Failed to complete check-in');
      // Still go to thank-you on error so user isn't stuck
      setCompletedAnalysisId(analysisId);
      setCompletedAnalysisData(analysisData);
      setStep('thank-you');
    }
  };

  const handleNewPatient = () => {
    setStep('new-patient');
  };

  const handleConfirmPatient = async () => {
    if (!selectedPatient || !kioskData) return;
    setLoading(true);
    try {
      const actionType = selectedPatient.type === 'new' ? 'register_new' : 'link_existing';
      const { data, error } = await supabase.functions.invoke('kiosk-patient-register', {
        body: {
          session_token: sessionToken,
          doctor_id: kioskData.doctor_id,
          patient_data: selectedPatient,
          action_type: actionType
        }
      });

      if (error) throw error;

      if (data?.success) {
        if (data.patient_id && selectedPatient.type === 'new') {
          setSelectedPatient({
            ...selectedPatient,
            id: data.patient_id
          });
        }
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

  const resetKiosk = useCallback(() => {
    setSessionMode(null);
    setStep('welcome');
    setSearchQuery('');
    setSearchResults([]);
    setSelectedPatient(null);
    const token = `KIOSK_${kioskData?.kiosk_identifier}_${Date.now()}`;
    setSessionToken(token);
    setCurrentSessionId(null);
    setCurrentSessionType(null);
    setCurrentAnalysisType(null);
    setCurrentAppointmentId(null);
    setCompletedAnalysisId(null);
    setCompletedAnalysisData(null);
    setScheduledProcedures([]);
    setSelectedProcedureSession(null);
    setProcedureScanType(null);
    setIsImpromptu(false);
    setImpromptuStep('select');
    setImpromptuBookingData({
      patient_id: null,
      procedure_id: null,
      branch_id: null,
      start_date: new Date().toISOString().split('T')[0],
      start_time: new Date().toTimeString().slice(0, 5),
      total_sessions: 1,
      session_frequency: 'weekly',
      custom_interval_days: 7,
      notes: '',
      reminders: {
        pre_procedure: true,
        daily_care: false,
        daily_care_days: 0,
        session_reminder: true
      }
    });
  }, [kioskData?.kiosk_identifier]);

  const handleExitKiosk = () => {
    if (step !== 'welcome' && !confirm('Are you sure you want to exit kiosk mode?')) {
      return;
    }
    
    if (isEmbeddedMode) {
      // In embedded mode, navigate back to doctor dashboard
      navigate('/doctor');
    } else {
      // In standalone kiosk mode, logout and go to kiosk login
      logoutKiosk();
      navigate('/kiosk/login');
    }
  };

  // Show branch selector for embedded mode if not yet selected
  if (isEmbeddedMode && showBranchSelector && doctorBranches.length > 1) {
    return (
      <div className="fixed inset-0 bg-background flex items-center justify-center">
        <Card className="w-full max-w-[400px] mx-4 shadow-lg">
          <CardContent className="p-6 space-y-4">
            <div className="text-center space-y-2">
              <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                <MapPin className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-bold">Select Branch</h2>
              <p className="text-sm text-muted-foreground">
                Choose the branch for this kiosk session
              </p>
            </div>
            
            <Select 
              value={embeddedBranchId || ''} 
              onValueChange={(branchId) => {
                setEmbeddedBranchId(branchId);
              }}
            >
              <SelectTrigger className="h-12">
                <SelectValue placeholder="Select a branch..." />
              </SelectTrigger>
              <SelectContent>
                {doctorBranches.map(branch => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.branch_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex gap-3 pt-2">
              <EnhancedButton
                variant="outline"
                className="flex-1"
                onClick={() => navigate('/doctor')}
              >
                Cancel
              </EnhancedButton>
              <EnhancedButton
                className="flex-1"
                disabled={!embeddedBranchId}
                onClick={() => setShowBranchSelector(false)}
              >
                Start Kiosk
              </EnhancedButton>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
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
            <h1 className="sr-only">Kiosk Station</h1>
            <h2 className="text-xl font-bold text-foreground">
              {kioskData?.kiosk_name || 'Loading...'}
            </h2>
            {kioskData?.doctor_name && (
              <p className="text-sm text-neutral-600 font-medium">
                {kioskData.doctor_name.trim().toLowerCase().startsWith('dr.') ? kioskData.doctor_name.trim() : `Dr. ${kioskData.doctor_name.trim()}`}
              </p>
            )}
            {(activePractitioner?.name || kioskSession?.staffName) && (
              <p className="text-xs text-emerald-700 font-medium mt-1 flex items-center justify-center gap-2">
                <span>At the desk: {activePractitioner?.name || kioskSession?.staffName}</span>
                <Button variant="outline" size="sm" className="h-6 px-2.5 text-xs rounded-md border-neutral-200 hover:bg-neutral-950 hover:text-white" onClick={lock}>
                  Switch
                </Button>
              </p>
            )}
          </div>

          {/* Clinic Logo & Buttons - Right */}
          <div className="flex items-center gap-3 min-w-[200px] justify-end">
            {/* Clinic Logo */}
            {kioskData?.clinic_logo_url && (
              <div className="flex flex-col items-center">
                <img src={kioskData.clinic_logo_url} alt="Clinic Logo" className="h-10 w-auto object-contain" />
                {kioskData?.clinic_name && (
                  <span className="text-[10px] font-semibold text-muted-foreground mt-0.5">
                    {kioskData.clinic_name}
                  </span>
                )}
              </div>
            )}
            {step !== 'welcome' && step !== 'thank-you' && step !== 'session_creation' && step !== 'scanning' && step !== 'procedure_scanning' && (
              <EnhancedButton
                variant="outline"
                size="sm"
                onClick={() => {
                  if (step === 'search') {
                    setStep('welcome');
                    setSessionMode(null);
                  } else if (step === 'new-patient') {
                    setStep('search');
                  } else if (step === 'procedure_list') {
                    if (isImpromptu) {
                      if (impromptuStep === 'configure') {
                        setImpromptuStep('select');
                      } else {
                        setIsImpromptu(false);
                        setStep('search');
                      }
                    } else {
                      setStep('search');
                    }
                  } else if (step === 'procedure_impromptu') {
                    setStep('procedure_list');
                  }
                }}
              >
                <ArrowLeft className="mr-1 h-4 w-4" />
                Back
              </EnhancedButton>
            )}
            <EnhancedButton
              variant="ghost"
              size="sm"
              onClick={handleExitKiosk}
              className="text-muted-foreground hover:text-destructive"
              title="Exit Kiosk Mode"
            >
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
        <div className="w-full h-full">
          <ScrollArea className="h-full w-full pr-4">
            <AnimatePresence mode="wait">
              {step === 'welcome' && (
                <motion.div
                  key="welcome"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-4"
                >
                  <div className="text-center space-y-5">
                    <div className="space-y-2 rounded-2xl border border-neutral-200 bg-[#FAF8F4]/70 px-6 py-5">
                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950">
                        Welcome to {kioskData?.kiosk_name || 'Our Clinic'}
                      </h2>
                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        {kioskData?.doctor_name && (
                          <span className="inline-flex items-center rounded-full bg-neutral-950 text-white px-3.5 py-1 text-sm font-semibold">
                            With {kioskData.doctor_name.trim().toLowerCase().startsWith('dr.') ? kioskData.doctor_name.trim() : `Dr. ${kioskData.doctor_name.trim()}`}
                          </span>
                        )}
                        {kioskData?.branch_name && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 text-emerald-800 px-3 py-1 text-xs font-medium">
                            <MapPin className="w-3.5 h-3.5" />
                            {kioskData.branch_name} Branch
                          </span>
                        )}
                      </div>
                      <p className="text-sm sm:text-base text-neutral-600 pt-1">
                        Please select your session type
                      </p>
                    </div>
                    
                    {/* Session Mode Grid (Balanced 3x2 on desktop, 2x3 on tablet, 1-col on mobile) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
                      {/* Appointment Check-In */}
                      <Card 
                        className="cursor-pointer hover:border-category-cosmetic transition-all hover:shadow-lg"
                        onClick={() => {
                          setSessionMode('appointment');
                          loadTodayAppointments();
                          setStep('appointment_list');
                        }}
                      >
                        <CardContent className="p-6 flex flex-col items-center space-y-3">
                          <div className="w-16 h-16 rounded-full bg-category-cosmetic/10 flex items-center justify-center">
                            <Calendar className="w-8 h-8 text-category-cosmetic" />
                          </div>
                          <div className="text-center">
                            <h3 className="text-xl font-bold">Appointment</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              Check-in for Booked Visit
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                      
                      {/* Clinical Session */}
                      <Card 
                        className="cursor-pointer hover:border-primary transition-all hover:shadow-lg"
                        onClick={() => {
                          setSessionMode('clinical');
                          setStep('search');
                        }}
                      >
                        <CardContent className="p-6 flex flex-col items-center space-y-3">
                          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                            <Stethoscope className="w-8 h-8 text-primary" />
                          </div>
                          <div className="text-center">
                            <h3 className="text-xl font-bold">Clinical Session</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              Skin/Hair Analysis
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                      
                      {/* Procedure Session */}
                      <Card 
                        className="cursor-pointer hover:border-scoring-good transition-all hover:shadow-lg"
                        onClick={() => {
                          setSessionMode('procedure');
                          setStep('search');
                        }}
                      >
                        <CardContent className="p-6 flex flex-col items-center space-y-3">
                          <div className="w-16 h-16 rounded-full bg-scoring-good/10 flex items-center justify-center">
                            <Syringe className="w-8 h-8 text-scoring-good" />
                          </div>
                          <div className="text-center">
                            <h3 className="text-xl font-bold">Procedure</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              Treatment Check-in
                            </p>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Lab Test */}
                      <Card 
                        className="cursor-pointer hover:border-category-medicine transition-all hover:shadow-lg"
                        onClick={() => {
                          setSessionMode('lab_test');
                          setStep('search');
                        }}
                      >
                        <CardContent className="p-6 flex flex-col items-center space-y-3">
                          <div className="w-16 h-16 rounded-full bg-category-medicine/10 flex items-center justify-center">
                            <FlaskConical className="w-8 h-8 text-category-medicine" />
                          </div>
                          <div className="text-center">
                            <h3 className="text-xl font-bold">Lab Tests</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              Book Lab Investigation
                            </p>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Skin Cancer Screening */}
                      <Card
                        className="cursor-pointer hover:border-scoring-critical transition-all hover:shadow-lg"
                        onClick={() => {
                          setSessionMode('cancer_screening');
                          setStep('search');
                        }}
                      >
                        <CardContent className="p-6 flex flex-col items-center space-y-3">
                          <div className="w-16 h-16 rounded-full bg-scoring-critical/10 flex items-center justify-center">
                            <ShieldAlert className="w-8 h-8 text-scoring-critical" />
                          </div>
                          <div className="text-center">
                            <h3 className="text-xl font-bold">Skin Cancer</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              Mole / Lesion Screening
                            </p>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Hansen's / Patch Check */}
                      <Card
                        className="cursor-pointer hover:border-primary transition-all hover:shadow-lg"
                        onClick={() => {
                          setSessionMode('leprosy_screening');
                          setStep('search');
                        }}
                      >
                        <CardContent className="p-6 flex flex-col items-center space-y-3">
                          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                            <ShieldAlert className="w-8 h-8 text-primary" />
                          </div>
                          <div className="text-center">
                            <h3 className="text-xl font-bold">Patch Check</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                              Hansen's / Numb Patch Screening
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Advertisement Section */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="mt-6"
                  >
                    <h3 className="text-xl font-bold text-center mb-3">Our Services</h3>
                    <div className="bg-muted/30 rounded-lg p-4 border">
                      <div className="h-48">
                        <AdvertisementCarousel advertisements={doctorServices} autoPlayInterval={4000} />
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}

              {step === 'search' && (
                <motion.div
                  key="search"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-4"
                >
                  <div className="text-center space-y-2 mb-4">
                    <p className="text-sm text-muted-foreground">
                      Welcome to our clinic. Find your profile below to get started.
                    </p>
                  </div>

                  {/* Inline Search */}
                  <div className="space-y-3">
                    <h3 className="text-base font-semibold text-center">Find Your Profile</h3>
                    
                    {/* Search Input - Always Visible */}
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <Input 
                        placeholder="Type clinic patient ID, name, phone, or email..."
                        value={searchQuery} 
                        onChange={(e) => setSearchQuery(e.target.value)} 
                        className="h-14 text-base pl-12 pr-4"
                        autoFocus
                      />
                    </div>

                    {/* Inline Results - Shows only when typing */}
                    {searchQuery.length > 0 && (
                      <div className="border rounded-lg bg-background shadow-sm">
                        {isSearching ? (
                          <div className="flex items-center justify-center py-6">
                            <Loader2 className="h-5 w-5 animate-spin text-primary" />
                          </div>
                        ) : (
                          <ScrollArea className="max-h-[200px]">
                            <div className="p-2 space-y-1">
                              {(() => {
                                const filteredPatients = searchResults.filter(
                                  patient =>
                                    (clinicPatientDisplayId(patient).toLowerCase().includes(searchQuery.toLowerCase()) && !!clinicPatientDisplayId(patient)) ||
                                    patient.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                    patient.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                    patient.phone?.toLowerCase().includes(searchQuery.toLowerCase())
                                );

                                if (filteredPatients.length === 0) {
                                  return (
                                    <div className="text-center py-4 text-sm text-muted-foreground">
                                      No patients found matching "{searchQuery}"
                                    </div>
                                  );
                                }

                                return filteredPatients.map(patient => (
                                  <div
                                    key={patient.id}
                                    onClick={() => handleSelectPatient(patient)}
                                    className="p-3 rounded-md hover:bg-muted cursor-pointer active:bg-muted/80 min-h-[56px] flex items-center"
                                  >
                                    <div className="flex flex-col gap-0.5">
                                      <div className="font-medium">{patient.full_name}</div>
                                      {clinicPatientDisplayId(patient) && <div className="text-xs text-muted-foreground">ID: {clinicPatientDisplayId(patient)}</div>}
                                      <div className="text-xs text-muted-foreground">
                                        {patient.phone || patient.email}
                                      </div>
                                    </div>
                                  </div>
                                ));
                              })()}
                            </div>
                          </ScrollArea>
                        )}
                      </div>
                    )}

                    {/* Selected Patient Confirmation */}
                    {selectedPatient && (
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Check className="h-5 w-5 text-green-600" />
                          <span className="font-medium">{selectedPatient.full_name}</span>
                        </div>
                      </div>
                    )}

                    {/* New Patient Button */}
                    <div className="pt-2">
                      <EnhancedButton
                        onClick={handleNewPatient}
                        variant="outline"
                        className="w-full h-12"
                      >
                        <UserPlus className="mr-2 h-4 w-4" />
                        I'm a New Patient
                      </EnhancedButton>
                    </div>
                  </div>

                  {/* Navigation Buttons */}
                  <div className="flex justify-between pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setStep('welcome');
                        setSessionMode(null);
                        setSelectedPatient(null);
                        setSearchQuery('');
                      }}
                      className="flex items-center gap-1.5 h-8"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      Previous
                    </Button>

                    {selectedPatient && (
                      <Button
                        size="sm"
                        onClick={() => {
                          if (sessionMode === 'procedure') {
                            loadScheduledProcedures(selectedPatient.id);
                            setStep('procedure_list');
                          } else if (sessionMode === 'cancer_screening') {
                            setStep('cancer_screening');
                          } else if (sessionMode === 'leprosy_screening') {
                            setStep('leprosy_screening');
                          } else {
                            setStep('session_creation');
                          }
                        }}
                        className="flex items-center gap-1.5 h-8"
                      >
                        Next
                        <ArrowRight className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                </motion.div>
              )}

              {step === 'new-patient' && (
                <motion.div
                  key="new-patient"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <KioskNewPatientForm
                    clinicId={kioskData?.clinic_id}
                    onSubmit={async (data) => {
                      const newPatient: Patient = {
                        id: '',
                        full_name: data.full_name || '',
                        email: data.email || '',
                        phone: data.phone || '',
                        birth_date: data.birth_date,
                        gender: data.gender,
                        medical_conditions: data.medical_conditions,
                        allergies: data.allergies,
                        type: 'new'
                      };
                      setSelectedPatient(newPatient);
                      setLoading(true);
                      
                      try {
                        // Register the new patient first to get their ID
                        const { data: registrationData, error } = await supabase.functions.invoke('kiosk-patient-register', {
                          body: {
                            session_token: sessionToken,
                            doctor_id: kioskData?.doctor_id,
                            patient_data: newPatient,
                            action_type: 'register_new'
                          }
                        });

                        if (error) throw error;

                        if (registrationData?.success && registrationData?.patient?.id) {
                          if (data.referral && kioskData?.clinic_id) {
                            saveClinicPatientReferral({ clinicId: kioskData.clinic_id, patientId: registrationData.patient.id, value: data.referral })
                              .catch((e) => console.warn('Kiosk referral not saved', e));
                          }
                          // Update patient with the new ID
                          setSelectedPatient({
                            ...newPatient,
                            id: registrationData.patient.id
                          });
                          toast.success('Patient registered successfully!');
                          // Refresh patient list to include newly registered patient
                          loadAllPatients();
                          setStep('session_creation');
                        } else {
                          throw new Error('Failed to get patient ID');
                        }
                      } catch (error) {
                        console.error('Registration error:', error);
                        toast.error('Failed to register patient. Please try again.');
                        setLoading(false);
                      } finally {
                        setLoading(false);
                      }
                    }}
                    onCancel={() => setStep('search')}
                  />
                </motion.div>
              )}

              {step === 'session_creation' && selectedPatient && kioskData && (
                <motion.div
                  key="session_creation"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-4"
                >
                  {clinicBranches.length > 1 && (
                    <Card>
                      <CardContent className="p-4 space-y-2">
                        <Label className="text-sm font-medium">Branch</Label>
                        <Select
                          value={walkInBranchId || kioskData.branch_id || ''}
                          onValueChange={(v) => {
                            setWalkInBranchId(v);
                            // Reset doctor when branch changes so default re-applies
                            setWalkInDoctorId(kioskData.doctor_id || null);
                          }}
                        >
                          <SelectTrigger className="h-12">
                            <SelectValue placeholder="Select branch" />
                          </SelectTrigger>
                          <SelectContent>
                            {clinicBranches.map((b) => (
                              <SelectItem key={b.id} value={b.id}>
                                {b.branch_name}
                                {b.id === kioskData.branch_id ? ' (default)' : ''}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </CardContent>
                    </Card>
                  )}
                  {branchDoctors.length > 1 && (
                    <Card>
                      <CardContent className="p-4 space-y-2">
                        <Label className="text-sm font-medium">Consulting Doctor</Label>
                        <Select
                          value={walkInDoctorId || kioskData.doctor_id}
                          onValueChange={(v) => setWalkInDoctorId(v)}
                        >
                          <SelectTrigger className="h-12">
                            <SelectValue placeholder="Select doctor" />
                          </SelectTrigger>
                          <SelectContent>
                            {branchDoctors.map((d) => (
                              <SelectItem key={d.user_id} value={d.user_id}>
                                Dr. {d.full_name}
                                {d.user_id === kioskData.doctor_id ? ' (default)' : ''}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Defaulted to clinic doctor — change if the patient is seeing another doctor today.
                        </p>
                      </CardContent>
                    </Card>
                  )}
                  <SessionWizard
                    key={`${walkInDoctorId || kioskData.doctor_id}-${walkInBranchId || kioskData.branch_id}`}
                    preSelectedPatientId={selectedPatient.id}
                    isKioskMode={true}
                    kioskId={kioskData.id}
                    doctorId={walkInDoctorId || kioskData.doctor_id}
                    branchId={walkInBranchId || kioskData.branch_id}
                    isNewPatient={selectedPatient.type === 'new'}
                    onSessionCreated={async (sessionId, sessionType, analysisType) => {
                      setCurrentSessionId(sessionId);
                      setCurrentSessionType(sessionType);
                      setCurrentAnalysisType(analysisType);

                      // Pre-create or link a same-day walk-in appointment so the
                      // doctor's calendar/today list shows the patient before scan completes.
                      if (selectedPatient && kioskData) {
                        try {
                          const today = new Date().toISOString().split('T')[0];
                          const doctorIdForLink = walkInDoctorId || kioskData.doctor_id;
                          let appointmentId = await findAppointmentForPatient(
                            selectedPatient.id,
                            doctorIdForLink,
                            today
                          );
                          if (!appointmentId) {
                            appointmentId = await createWalkInAppointment({
                              patientId: selectedPatient.id,
                              doctorId: doctorIdForLink,
                              branchId: walkInBranchId || kioskData.branch_id || null,
                              notes: 'Walk-in scan from kiosk',
                            });
                          }
                          if (appointmentId) {
                            setCurrentAppointmentId(appointmentId);
                            console.log('✅ Kiosk pre-linked appointment:', appointmentId);
                          }
                        } catch (e) {
                          console.error('Pre-link/create appointment failed:', e);
                        }
                      }

                      setStep('scanning');
                    }}
                    onCancel={() => setStep('search')}
                  />
                </motion.div>
              )}

              {step === 'scanning' && currentSessionId && currentAnalysisType && kioskData && (
                <motion.div
                  key="scanning"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <UnifiedScanRouter
                    sessionId={currentSessionId}
                    analysisType={currentAnalysisType}
                    patientId={selectedPatient?.id || ''}
                    sessionType={currentSessionType || 'baseline'}
                    isKioskMode={true}
                    kioskId={kioskData.id}
                    appointmentId={currentAppointmentId}
                    onScanComplete={async (analysisId, analysisData) => {
                      setCompletedAnalysisId(analysisId);
                      setCompletedAnalysisData(analysisData);

                      // Fallback: if pre-link didn't run for some reason,
                      // ensure the scan is linked to a same-day walk-in appointment.
                      if (selectedPatient && kioskData) {
                        try {
                          const today = new Date().toISOString().split('T')[0];
                          const doctorIdForLink = walkInDoctorId || kioskData.doctor_id;
                          let appointmentId = currentAppointmentId;
                          if (!appointmentId) {
                            appointmentId = await findAppointmentForPatient(
                              selectedPatient.id,
                              doctorIdForLink,
                              today
                            );
                          }
                          if (appointmentId) {
                            await markAppointmentScanCompleted(appointmentId, analysisId);
                            console.log('✅ Linked clinical scan to appointment:', appointmentId);
                          } else {
                            const newAppointmentId = await createWalkInAppointment({
                              patientId: selectedPatient.id,
                              doctorId: doctorIdForLink,
                              branchId: walkInBranchId || kioskData.branch_id || null,
                              analysisId,
                              notes: 'Walk-in scan from kiosk',
                            });
                            if (newAppointmentId) {
                              console.log('✅ Created walk-in appointment for kiosk scan:', newAppointmentId);
                            }
                          }
                        } catch (error) {
                          console.error('Failed to link/create appointment for scan:', error);
                        }
                      }

                      setStep('thank-you');
                    }}
                    onCancel={() => setStep('session_creation')}
                  />
                </motion.div>
              )}

              {step === 'procedure_list' && selectedPatient && (
                <motion.div
                  key="procedure_list"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-4"
                >
                  <div className="text-center mb-4">
                    <h2 className="text-2xl font-bold">Scheduled Procedures</h2>
                    <p className="text-muted-foreground">for {selectedPatient.full_name}</p>
                  </div>

                  {isSearching ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  ) : scheduledProcedures.length > 0 ? (
                    <div className="space-y-3">
                      {scheduledProcedures.map((session) => (
                        <Card 
                          key={session.id}
                          className="cursor-pointer hover:border-primary transition-all"
                          onClick={() => handleSelectProcedureSession(session)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="space-y-1">
                                <h3 className="font-semibold">
                                  {session.procedure_bookings?.clinic_procedures?.procedure_name}
                                </h3>
                                <p className="text-sm text-muted-foreground">
                                  Session {session.session_number} of {session.procedure_bookings?.total_sessions}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {new Date(session.scheduled_date).toLocaleDateString()} at {new Date(session.scheduled_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </p>
                              </div>
                              <Badge>{session.procedure_bookings?.clinic_procedures?.procedure_category}</Badge>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : !isImpromptu && (
                    <div className="text-center py-6">
                      <p className="text-muted-foreground mb-4">No scheduled procedures found</p>
                    </div>
                  )}

                  {/* Impromptu Procedure Option */}
                  {!isImpromptu && (
                    <EnhancedButton
                      variant="outline"
                      className="w-full h-12"
                      onClick={() => {
                        setIsImpromptu(true);
                        setImpromptuStep('select');
                        setImpromptuBookingData(prev => ({
                          ...prev,
                          patient_id: selectedPatient?.id,
                          branch_id: kioskData?.branch_id
                        }));
                      }}
                    >
                      <UserPlus className="mr-2 h-4 w-4" />
                      Book Impromptu Procedure
                    </EnhancedButton>
                  )}

                  {isImpromptu && (
                    <div className="space-y-4">
                      {impromptuStep === 'select' && (
                        <div className="space-y-4">
                          <SelectProcedureStep
                            selectedProcedureId={impromptuBookingData.procedure_id}
                            onSelectProcedure={(procedureId) => {
                              setImpromptuBookingData(prev => ({ ...prev, procedure_id: procedureId }));
                            }}
                            doctorId={walkInDoctorId || kioskData?.doctor_id}
                          />
                        </div>
                      )}

                      {impromptuStep === 'configure' && (
                        <div className="space-y-4">
                          <ConfigureBookingStep
                            bookingData={impromptuBookingData}
                            onUpdate={(updates) => setImpromptuBookingData(prev => ({ ...prev, ...updates }))}
                          />

                          <SetupRemindersStep
                            reminders={impromptuBookingData.reminders}
                            onUpdate={(reminders) => setImpromptuBookingData(prev => ({ ...prev, reminders }))}
                            bookingData={impromptuBookingData}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Navigation Buttons */}
                  <div className="flex justify-between pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (isImpromptu) {
                          if (impromptuStep === 'configure') {
                            setImpromptuStep('select');
                          } else {
                            setIsImpromptu(false);
                            setImpromptuStep('select');
                          }
                        } else {
                          setStep('search');
                        }
                      }}
                      className="flex items-center gap-1.5 h-8"
                    >
                      <ArrowLeft className="w-3 h-3" />
                      Previous
                    </Button>

                    {isImpromptu && impromptuStep === 'select' && impromptuBookingData.procedure_id && (
                      <Button
                        size="sm"
                        onClick={() => setImpromptuStep('configure')}
                        className="flex items-center gap-1.5 h-8"
                      >
                        Next
                        <ArrowRight className="w-3 h-3" />
                      </Button>
                    )}

                    {isImpromptu && impromptuStep === 'configure' && (
                      <Button
                        size="sm"
                        onClick={handleConfirmImpromptuBooking}
                        disabled={!impromptuBookingData.procedure_id || !impromptuBookingData.start_date || !impromptuBookingData.start_time || loading}
                        className="flex items-center gap-1.5 h-8"
                      >
                        {loading ? 'Creating...' : 'Start Scan'}
                        <CheckCircle className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                </motion.div>
              )}

              {step === 'procedure_scanning' && procedureScanType && selectedPatient && selectedProcedureSession && (
                <motion.div
                  key="procedure_scanning"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  {procedureScanType === 'facial' ? (
                    <ComprehensiveFacialScanInterface
                      patient={{
                        id: selectedPatient.id,
                        patient: {
                          id: selectedPatient.id,
                          full_name: selectedPatient.full_name,
                          email: selectedPatient.email
                        }
                      }}
                      onSuccess={handleProcedureScanComplete}
                      isProcessing={false}
                      sessionId={currentSessionId || selectedProcedureSession.patient_scan_session_id}
                    />
                  ) : (
                    <ComprehensiveHairScanInterface
                      patient={{
                        id: selectedPatient.id,
                        patient: {
                          id: selectedPatient.id,
                          full_name: selectedPatient.full_name,
                          email: selectedPatient.email
                        }
                      }}
                      onSuccess={handleProcedureScanComplete}
                      isProcessing={false}
                      doctorId={walkInDoctorId || kioskData?.doctor_id || ''}
                      sessionId={currentSessionId || selectedProcedureSession.patient_scan_session_id}
                    />
                  )}
                </motion.div>
              )}

              {/* Appointment List View */}
              {step === 'appointment_list' && (
                <motion.div
                  key="appointment_list"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-4"
                >
                  <div className="text-center mb-4">
                    <h2 className="text-2xl font-bold">Today's Appointments</h2>
                    <p className="text-muted-foreground">Select your appointment to check in</p>
                  </div>

                  {loadingAppointments ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    </div>
                  ) : todayAppointments.length > 0 ? (
                    <div className="space-y-3">
                      {todayAppointments.map((apt) => (
                        <Card 
                          key={apt.id}
                          className="cursor-pointer hover:border-primary transition-all"
                          onClick={() => handleSelectAppointment(apt)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div className="space-y-1">
                                <h3 className="font-semibold">{apt.patient_name}</h3>
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <Clock className="h-4 w-4" />
                                  {new Date(apt.appointment_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                                {apt.procedure_name && (
                                  <p className="text-xs text-muted-foreground">{apt.procedure_name}</p>
                                )}
                              </div>
                              <Badge variant="outline">{apt.appointment_type}</Badge>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">No appointments scheduled for today</p>
                      <EnhancedButton
                        variant="outline"
                        className="mt-4"
                        onClick={() => setStep('welcome')}
                      >
                        Go Back
                      </EnhancedButton>
                    </div>
                  )}

                  <div className="flex justify-start pt-4">
                    <Button variant="outline" size="sm" onClick={() => setStep('welcome')}>
                      <ArrowLeft className="w-3 h-3 mr-1" /> Back
                    </Button>
                  </div>
                </motion.div>
              )}

              {/* Appointment Check-in Confirmation */}
              {step === 'appointment_checkin' && selectedAppointment && selectedPatient && (
                <motion.div
                  key="appointment_checkin"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-4"
                >
                  <div className="text-center mb-4">
                    <h2 className="text-2xl font-bold">Confirm Check-In</h2>
                  </div>

                  <Card className="border-primary">
                    <CardContent className="p-6 text-center space-y-4">
                      <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                        <Check className="w-8 h-8 text-primary" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold">{selectedPatient.full_name}</h3>
                        <p className="text-muted-foreground">
                          {new Date(selectedAppointment.appointment_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {selectedAppointment.appointment_type}
                        </p>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="flex gap-3 pt-4">
                    <Button variant="outline" className="flex-1" onClick={() => setStep('appointment_list')}>
                      <ArrowLeft className="w-3 h-3 mr-1" /> Back
                    </Button>
                    <EnhancedButton 
                      className="flex-1" 
                      onClick={handleAppointmentCheckIn}
                      disabled={loading}
                    >
                      {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                      Check In & Start Scan
                    </EnhancedButton>
                  </div>
                </motion.div>
              )}

              {/* Lab Test Booking Step */}
              {step === 'lab_test_booking' && selectedPatient && (
                <motion.div
                  key="lab_test_booking"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <LabTestBookingDialog
                    open={true}
                    onOpenChange={(open) => {
                      if (!open) {
                        setStep('thank-you');
                      }
                    }}
                    patientId={selectedPatient.id}
                    patientName={selectedPatient.full_name}
                    doctorId={walkInDoctorId || kioskData?.doctor_id}
                    branchId={kioskData?.branch_id}
                    collectPayment={false}
                    onSuccess={() => setStep('thank-you')}
                  />
                </motion.div>
              )}

              {step === 'leprosy_screening' && selectedPatient && (
                <motion.div
                  key="leprosy_screening"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <LeprosyScreeningWizard
                    patientId={selectedPatient.id}
                    patientName={selectedPatient.full_name}
                    doctorId={kioskData?.doctor_id}
                    branchId={kioskData?.branch_id}
                    clinicId={kioskData?.clinic_id}
                    view="kiosk"
                    source="kiosk"
                    onCancel={() => setStep('welcome')}
                    onDone={() => setStep('thank-you')}
                  />
                </motion.div>
              )}

              {step === 'cancer_screening' && selectedPatient && (
                <motion.div
                  key="cancer_screening"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <CancerScreeningCapture
                    patientId={selectedPatient.id}
                    doctorId={kioskData?.doctor_id}
                    branchId={kioskData?.branch_id}
                    source="kiosk"
                    consumerView
                    onDone={() => setStep('thank-you')}
                  />
                </motion.div>
              )}


              {step === 'thank-you' && (
                <motion.div
                  key="thank-you"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <KioskThankYouScreen
                    patientName={selectedPatient?.full_name || 'Patient'}
                    doctorName={kioskData?.doctor_name}
                    clinicName={kioskData?.clinic_name}
                    advertisements={doctorServices}
                    onComplete={resetKiosk}
                    autoResetSeconds={15}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </ScrollArea>
        </div>
      </div>

      <ThermalTokenPrinter
        open={!!tokenSlip}
        onOpenChange={open => {
          if (!open) setTokenSlip(null);
        }}
        tokenData={tokenSlip}
      />
    </div>
  );
};
