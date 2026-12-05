import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { Settings, Power, ArrowLeft, X } from 'lucide-react';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { WebRTCChat, ChatMessage } from '@/utils/WebRTCChat';
import { KioskLanguageSelector } from './KioskLanguageSelector';
import { KioskAIAvatar } from './KioskAIAvatar';
import { KioskPatientRegistration } from './KioskPatientRegistration';
import { KioskScanInterface } from './KioskScanInterface';
import { KioskConfirmationModal } from './KioskConfirmationModal';
import { KioskBrandingHeader } from './KioskBrandingHeader';

type KioskStep = 'language' | 'avatar' | 'patient_search' | 'complete';

interface Patient {
  id: string;
  full_name: string;
  email: string;
  phone?: string;
  age?: number;
  has_relationship: boolean;
}

export const DoctorKiosk: React.FC = () => {
  const { kioskId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  // Kiosk State
  const [currentStep, setCurrentStep] = useState<KioskStep>('language');
  const [selectedLanguage, setSelectedLanguage] = useState({ code: 'en', name: 'English', flag: '🇺🇸' });
  const [sessionToken, setSessionToken] = useState<string>('');
  const [kioskInfo, setKioskInfo] = useState<any>(null);
  const [clinicName, setClinicName] = useState<string>('');
  const [clinicLogoUrl, setClinicLogoUrl] = useState<string | null>(null);
  
  // AI Assistant State
  const [isConnected, setIsConnected] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volumeEnabled, setVolumeEnabled] = useState(true);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const webrtcChatRef = useRef<WebRTCChat | null>(null);
  
  // Patient Registration State
  const [patients, setPatients] = useState<Patient[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [doctorId, setDoctorId] = useState<string>('');
  const [collectedPatientData, setCollectedPatientData] = useState<{
    full_name?: string;
    contact_info?: string;
    contact_type?: 'email' | 'phone';
    date_of_birth?: string;
  }>({});

  // Confirmation Modal State
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [confirmationData, setConfirmationData] = useState<any>(null);
  const [modalResolver, setModalResolver] = useState<((result: any) => void) | null>(null);

  // Removed scanning state - now handled by SessionWizard

  // Initialize kiosk session
  useEffect(() => {
    initializeKiosk();
    return () => {
      if (webrtcChatRef.current) {
        webrtcChatRef.current.disconnect();
      }
    };
  }, [kioskId]);

  const initializeKiosk = async () => {
    try {
      // Generate session token
      const token = `kiosk_${kioskId}_${Date.now()}`;
      setSessionToken(token);

      // Load kiosk info from database
      const { data: kioskData, error: kioskError } = await supabase
        .from('doctor_kiosks')
        .select('*, doctor_profiles!inner(clinic_name, clinic_logo_url)')
        .eq('id', kioskId)
        .single();

      if (kioskError) {
        console.error('Error loading kiosk:', kioskError);
        // Fallback to default data
        setKioskInfo({
          id: kioskId,
          name: 'Main Reception Kiosk',
          location: 'Reception Area'
        });
        setClinicName('Clinic');
      } else if (kioskData) {
        setKioskInfo({
          id: kioskData.id,
          name: kioskData.kiosk_name,
          location: kioskData.location
        });
        setDoctorId(kioskData.doctor_id);
        
        // Set clinic branding
        if (kioskData.doctor_profiles) {
          setClinicName(kioskData.doctor_profiles.clinic_name || 'Clinic');
          setClinicLogoUrl(kioskData.doctor_profiles.clinic_logo_url || null);
        }
      }

      console.log('Kiosk initialized:', { kioskId, sessionToken: token });
    } catch (error) {
      console.error('Error initializing kiosk:', error);
      toast({
        title: "Error",
        description: "Failed to initialize kiosk",
        variant: "destructive",
      });
    }
  };

  const connectToAI = async () => {
    try {
      console.log('Connecting to AI via WebRTC...');
      
      const webrtcConfig = {
        onMessage: (message: ChatMessage | any) => {
          // Handle regular chat messages
          if ('content' in message) {
            setChatMessages(prev => [...prev, message as ChatMessage]);
            
            if (message.type === 'assistant') {
              setIsSpeaking(true);
              // Audio is handled automatically by WebRTC
            }
          }

          // Handle special kiosk messages
          if (message.type === 'show_confirmation_popup') {
            setConfirmationData(message.data);
            setShowConfirmationModal(true);
          }
          // Removed start_guided_capture - now handled by SessionWizard
        },
        onConnectionChange: (connected: boolean) => {
          setIsConnected(connected);
          if (connected) {
            toast({
              title: "Connected",
              description: "AI assistant is ready",
            });
          } else if (!connected && webrtcChatRef.current) {
            toast({
              title: "Disconnected",
              description: "AI assistant connection lost",
              variant: "destructive",
            });
          }
        },
        onFunctionCall: handleAIFunctionCall,
        onSpeakingChange: (speaking: boolean) => {
          setIsSpeaking(speaking);
        },
        apiKey: '' // Not needed for server-side function call
      };

      webrtcChatRef.current = new WebRTCChat(webrtcConfig);
      await webrtcChatRef.current.init(selectedLanguage.name);
      
    } catch (error) {
      console.error('Error connecting to AI:', error);
      toast({
        title: "Connection Error",
        description: error instanceof Error ? error.message : "Failed to connect to AI assistant",
        variant: "destructive",
      });
    }
  };

  const handleAIFunctionCall = async (functionName: string, args: any) => {
    try {
      console.log('Handling function call:', functionName, args);

      let result;
      
      switch (functionName) {
        case 'collect_patient_name':
          setCollectedPatientData(prev => ({ ...prev, full_name: args.full_name }));
          return { success: true, message: `Name ${args.full_name} collected successfully` };

        case 'collect_contact_info':
          setCollectedPatientData(prev => ({ 
            ...prev, 
            contact_info: args.contact_info,
            contact_type: args.contact_type 
          }));
          return { success: true, message: `Contact ${args.contact_info} collected successfully` };

        case 'collect_date_of_birth':
          setCollectedPatientData(prev => ({ ...prev, date_of_birth: args.date_of_birth }));
          return { success: true, message: `Date of birth ${args.date_of_birth} collected successfully` };

        case 'search_patient_by_collected_data':
          const searchQuery = `${collectedPatientData.full_name || ''} ${collectedPatientData.contact_info || ''}`.trim();
          result = await handlePatientSearch(searchQuery);
          return result;

        case 'show_profile_confirmation':
          // Find the patient in our search results
          const foundPatient = patients.find(p => p.id === args.patient_id);
          return new Promise((resolve) => {
            setModalResolver(() => resolve);
            setConfirmationData({
              popup_type: 'profile_confirmation',
              title: 'Confirm Your Profile',
              message: args.message,
              patient_id: args.patient_id,
              patient_name: foundPatient?.full_name || args.patient_name,
              email: foundPatient?.email,
              phone: foundPatient?.phone,
              date_of_birth: collectedPatientData.date_of_birth,
              confirm_text: 'Yes, that\'s me',
              cancel_text: 'Not me'
            });
            setShowConfirmationModal(true);
          });

        case 'show_scan_options':
          return new Promise((resolve) => {
            setModalResolver(() => resolve);
            setConfirmationData({
              popup_type: 'scan_selection',
              title: 'Choose Your Scan Type',
              message: args.message,
              options: [
                {
                  value: 'facial',
                  label: 'Facial Skin Analysis',
                  description: 'Comprehensive 5-image analysis of facial skin conditions',
                  duration: '3-4 minutes'
                },
                {
                  value: 'hair',
                  label: 'Hair & Scalp Analysis',
                  description: 'Detailed 6-angle examination including frontal, crown, and sides',
                  duration: '4-5 minutes'
                },
                {
                  value: 'targeted_skin',
                  label: 'Targeted Skin Analysis',
                  description: 'Focused single-image analysis of specific skin areas',
                  duration: '1-2 minutes'
                }
              ]
            });
            setShowConfirmationModal(true);
          });

        case 'start_guided_capture':
          // Scanning now handled by SessionWizard - inform AI
          return { 
            success: true, 
            message: 'Patient confirmed. Redirecting to session setup.',
          };

        case 'show_image_confirmation':
          return new Promise((resolve) => {
            setModalResolver(() => resolve);
            setConfirmationData({
              popup_type: 'image_confirmation',
              title: 'Image Captured',
              message: args.message,
              image_purpose: args.image_purpose,
              confirm_text: 'Looks Good',
              cancel_text: 'Retake',
              next_instruction: args.next_instruction,
              image_index: args.image_index,
              total_images: args.total_images
            });
            setShowConfirmationModal(true);
          });

        case 'show_final_confirmation':
          return new Promise((resolve) => {
            setModalResolver(() => resolve);
            setConfirmationData({
              popup_type: 'final_confirmation',
              title: 'Ready for Analysis',
              message: args.message,
              total_images: args.total_images,
              scan_type: args.scan_type,
              confirm_text: 'Start Analysis',
              cancel_text: 'Review Images'
            });
            setShowConfirmationModal(true);
          });

        case 'provide_positioning_guidance':
          // Guidance now handled by SessionWizard
          return { success: true, message: 'Guidance will be provided in scan interface' };

        case 'explain_scan_purpose':
          toast({
            title: `${args.scan_type} Analysis`,
            description: args.explanation,
          });
          return { success: true, message: 'Explanation provided' };

        default:
          return { error: 'Unknown function' };
      }
      
    } catch (error) {
      console.error('Error handling function call:', error);
      return { error: error instanceof Error ? error.message : 'Function call failed' };
    }
  };

  const handleLanguageSelect = (language: typeof selectedLanguage) => {
    setSelectedLanguage(language);
    setCurrentStep('avatar');
    connectToAI();
  };

  const handlePatientSearch = async (query: string) => {
    setIsSearching(true);
    setSearchQuery(query);
    
    try {
      const { data, error } = await supabase.functions.invoke('kiosk-patient-search', {
        body: {
          session_token: sessionToken,
          search_query: query,
          doctor_id: doctorId || kioskInfo?.doctor_id || 'kiosk-doctor'
        }
      });

      if (error) throw error;

      setPatients(data.patients || []);
      return { success: true, patients: data.patients || [] };
    } catch (error) {
      console.error('Error searching patients:', error);
      toast({
        title: "Search Error",
        description: "Failed to search patients",
        variant: "destructive",
      });
      return { success: false, error: 'Failed to search patients' };
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectPatient = (patient: Patient) => {
    setSelectedPatient(patient);
  };

  const handleConfirmPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    
    // Navigate to SessionWizard with pre-filled patient information
    navigate(`/doctor/new-session?patientId=${patient.id}&kioskMode=true&kioskId=${kioskId}`);
    
    toast({
      title: "Patient Confirmed",
      description: `Welcome ${patient.full_name}! Starting your consultation.`,
    });
  };

  const handleRegisterPatient = async (patientData: any, actionType: 'register_new' | 'link_existing') => {
    setIsSearching(true);
    
    try {
      // First show registration confirmation popup
      const confirmed = await new Promise<boolean>((resolve) => {
        setModalResolver(() => (result: any) => resolve(result.confirmed));
        setConfirmationData({
          popup_type: 'registration_confirmation',
          title: 'Confirm Registration Details',
          patient_name: patientData.full_name,
          email: patientData.email,
          phone: patientData.phone,
          date_of_birth: patientData.date_of_birth,
          confirm_text: 'Confirm & Save',
          cancel_text: 'Edit Details'
        });
        setShowConfirmationModal(true);
      });

      if (!confirmed) {
        setIsSearching(false);
        return; // User chose to edit details
      }

      const { data, error } = await supabase.functions.invoke('kiosk-patient-register', {
        body: {
          session_token: sessionToken,
          doctor_id: doctorId || kioskInfo?.doctor_id || 'kiosk-doctor',
          patient_data: patientData,
          action_type: actionType
        }
      });

      if (error) throw error;

      if (data.success) {
        const registeredPatient = data.patient;
        setSelectedPatient(registeredPatient);
        
        toast({
          title: actionType === 'register_new' ? "Patient Registered" : "Patient Linked",
          description: `${registeredPatient.full_name} has been ${actionType === 'register_new' ? 'registered' : 'linked'} successfully.`,
        });
        
        // Notify AI about successful registration
        if (webrtcChatRef.current) {
          webrtcChatRef.current.sendMessage(`Patient ${registeredPatient.full_name} has been successfully registered. Ready to proceed with scan selection.`);
        }
      } else {
        throw new Error(data.error || 'Registration failed');
      }
    } catch (error) {
      console.error('Patient registration error:', error);
      toast({
        title: "Registration Error",
        description: "Failed to register patient. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const toggleMicrophone = async () => {
    try {
      if (!webrtcChatRef.current) {
        console.log('WebRTC not initialized, attempting to connect...');
        await connectToAI();
        return;
      }
      
      // Check if microphone is available
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log('Microphone test successful');
      stream.getTracks().forEach(track => track.stop()); // Clean up test stream
      
      toast({
        title: "Microphone Ready",
        description: "Microphone is working properly",
      });
    } catch (error: any) {
      console.error('Microphone error:', error);
      let errorMessage = 'Microphone not available. ';
      
      if (error.name === 'NotAllowedError') {
        errorMessage += 'Please allow microphone access in your browser settings.';
      } else if (error.name === 'NotFoundError') {
        errorMessage += 'No microphone detected on this device.';
      } else {
        errorMessage += error.message || 'Unknown error occurred.';
      }
      
      toast({
        title: "Microphone Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  };

  const toggleVolume = () => {
    setVolumeEnabled(!volumeEnabled);
  };

  // Removed handleStartScanning - navigation handled in handleConfirmPatient

  const handleExitKiosk = () => {
    if (webrtcChatRef.current) {
      webrtcChatRef.current.disconnect();
    }
    navigate('/doctor/dashboard');
  };

  const handleConfirmationResult = (result: any) => {
    setShowConfirmationModal(false);
    
    // Handle image confirmation specifically - auto-advance to next capture
    if (confirmationData?.popup_type === 'image_confirmation' && result.confirmed) {
      const nextIndex = (confirmationData.image_index || 0) + 1;
      // Image capture now handled by SessionWizard scanning interface
      
      // Notify AI about progression if needed
      if (webrtcChatRef.current) {
        webrtcChatRef.current.sendMessage(`Image confirmed. Ready for next capture.`);
      }
    }
    
    // Resolve the promise if there's a waiting resolver
    if (modalResolver) {
      modalResolver(result);
      setModalResolver(null);
    }
    
    // Handle other popup types
    if (confirmationData?.popup_type === 'profile_confirmation' && result.confirmed) {
      setSelectedPatient(patients.find(p => p.id === confirmationData.patient_id) || null);
    } else if (confirmationData?.popup_type === 'scan_selection' && result.scan_type) {
      // Scan selection now handled by SessionWizard
      console.log('Scan type selected:', result.scan_type);
    } else if (confirmationData?.popup_type === 'final_confirmation' && result.confirmed) {
      setCurrentStep('complete');
    }
    
    setConfirmationData(null);
  };

  const renderCurrentStep = () => {
    switch (currentStep) {
      case 'language':
        return (
          <KioskLanguageSelector
            onLanguageSelect={handleLanguageSelect}
            selectedLanguage={selectedLanguage.code}
          />
        );
        
      case 'avatar':
        return (
          <div className="flex flex-col items-center">
            <KioskAIAvatar
              isListening={false} // WebRTC handles listening state
              isSpeaking={isSpeaking}
              isConnected={isConnected}
              onToggleMic={toggleMicrophone}
              onToggleVolume={toggleVolume}
              volumeEnabled={volumeEnabled}
              currentLanguage={selectedLanguage.code}
            />
            
            {/* AI controls the flow - no manual button needed */}
          </div>
        );
        
      case 'patient_search':
        return (
          <KioskPatientRegistration
            patients={patients}
            isSearching={isSearching}
            onSearch={handlePatientSearch}
            onSelectPatient={handleSelectPatient}
            onConfirmPatient={handleConfirmPatient}
            onRegisterPatient={handleRegisterPatient}
            selectedPatient={selectedPatient}
            searchQuery={searchQuery}
          />
        );
        
        // Removed 'scanning' case - now handled by SessionWizard
        
        case 'complete':
        return (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center p-8"
          >
            <h2 className="text-display-sm font-bold text-foreground mb-4">
              Session Complete
            </h2>
            <p className="text-body-lg text-muted-foreground mb-8">
              Thank you! Your scan has been completed and sent to your doctor.
            </p>
            <EnhancedButton
              onClick={() => {
                setCurrentStep('language');
                setSelectedPatient(null);
                setPatients([]);
              }}
              size="lg"
            >
              Start New Session
            </EnhancedButton>
          </motion.div>
        );
        
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Branding Header */}
      <div className="p-6">
        <KioskBrandingHeader
          clinicName={clinicName}
          clinicLogoUrl={clinicLogoUrl}
          deviceName={kioskInfo?.name}
          showMediknoLogo={true}
        />
      </div>

      {/* Connection Status Bar */}
      <div className="px-6 pb-4">
        <div className="flex items-center justify-between p-3 bg-card rounded-lg border">
          <div className="flex items-center gap-3">
            <EnhancedButton
              variant="ghost"
              size="sm"
              onClick={handleExitKiosk}
              className="text-muted-foreground"
            >
              <ArrowLeft className="h-5 w-5 mr-2" />
              Exit Kiosk
            </EnhancedButton>
          </div>
          
          <div className="flex items-center gap-3">
            <div className={`px-3 py-1 rounded-full text-label-sm font-medium ${
              isConnected 
                ? 'bg-scoring-excellent/10 text-scoring-excellent' 
                : 'bg-scoring-critical/10 text-scoring-critical'
            }`}>
              {isConnected ? 'AI Connected' : 'Disconnected'}
            </div>
            
            <EnhancedButton
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
            >
              <Settings className="h-5 w-5" />
            </EnhancedButton>
            
            <EnhancedButton
              variant="ghost"
              size="icon"
              onClick={handleExitKiosk}
              className="text-muted-foreground hover:text-foreground hover:bg-muted"
              title="Close Kiosk"
            >
              <X className="h-6 w-6" />
            </EnhancedButton>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-4xl">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.3 }}
            >
              {renderCurrentStep()}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 text-center border-t bg-card">
        <p className="text-body-sm text-muted-foreground">
          Powered by Medikno AI • Session: {sessionToken.slice(-8)}
        </p>
      </div>

      {/* Confirmation Modal */}
      <KioskConfirmationModal
        isOpen={showConfirmationModal}
        onClose={() => setShowConfirmationModal(false)}
        onConfirm={handleConfirmationResult}
        data={confirmationData || {}}
      />
    </div>
  );
};