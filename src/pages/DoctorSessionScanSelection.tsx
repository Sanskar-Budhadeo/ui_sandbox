import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { 
  ArrowLeft, 
  User, 
  Calendar,
  Camera,
  Stethoscope,
  Brain,
  Zap,
  ChevronRight,
  Eye,
  Scissors
} from 'lucide-react';

interface Patient {
  id: string;
  full_name: string;
  email: string;
}

interface Session {
  id: string;
  session_type: string;
  session_date: string;
  session_status: string;
}

interface SessionStep {
  step: number;
  title: string;
  description: string;
  component: React.ReactNode;
}

export default function DoctorSessionScanSelection() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [scanType, setScanType] = useState<string>('');
  const [loading, setLoading] = useState(true);
  
  const patientId = searchParams.get('patientId');
  const sessionId = searchParams.get('sessionId');
  const sessionType = searchParams.get('sessionType');

  useEffect(() => {
    if (patientId && sessionId) {
      loadSessionData();
    }
  }, [patientId, sessionId]);

  const loadSessionData = async () => {
    if (!patientId || !sessionId) return;
    
    try {
      // Load patient data
      const { data: patientData, error: patientError } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .eq('id', patientId)
        .single();

      if (patientError) throw patientError;

      // Load session data
      const { data: sessionData, error: sessionError } = await supabase
        .from('patient_scan_sessions')
        .select('id, session_type, session_date, session_status')
        .eq('id', sessionId)
        .single();

      if (sessionError) throw sessionError;

      setPatient(patientData);
      setSession(sessionData);
    } catch (error) {
      console.error('Error loading session data:', error);
      toast({
        title: "Error",
        description: "Failed to load session data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStartAnalysis = () => {
    if (!scanType || !patientId || !sessionId) {
      toast({
        title: "Missing Information",
        description: "Please select an analysis type before proceeding",
        variant: "destructive",
      });
      return;
    }

    // Navigate to unified scan page with standardized parameters
    navigate(`/doctor/scan?patientId=${patientId}&sessionId=${sessionId}&sessionType=${sessionType}&type=${scanType.replace('-analysis', '')}`);
  };

  const handleBack = () => {
    navigate('/doctor/patients');
  };

  const scanTypes = [
    {
      id: 'facial',
      name: 'Facial Analysis',
      description: 'Multi-region comprehensive skin assessment',
      icon: Eye,
      features: ['5 facial regions', 'Zone mapping', '19+ skin metrics'],
      color: 'bg-green-50 border-green-200 text-green-700',
      recommended: true
    },
    {
      id: 'hair',
      name: 'Hair Analysis',
      description: 'Comprehensive trichological assessment',
      icon: Scissors,
      features: ['6 scalp regions', 'Density analysis', '14 categories'],
      color: 'bg-amber-50 border-amber-200 text-amber-700',
      recommended: true
    },
    {
      id: 'skin',
      name: 'Targeted Skin Analysis',
      description: 'Focused dermatological examination',
      icon: Stethoscope,
      features: ['Single targeted area', 'Detailed analysis', 'Quick assessment'],
      color: 'bg-blue-50 border-blue-200 text-blue-700'
    }
  ];

  // Step 1: Session Overview
  const Step1SessionOverview = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <User className="w-5 h-5 mr-2" />
          Session Overview
        </CardTitle>
        <CardDescription>Review session and patient details</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {patient && session && (
          <div className="space-y-3">
            <div className="p-4 bg-muted/50 rounded-lg">
              <h3 className="font-medium text-sm text-muted-foreground mb-2">Patient Information</h3>
              <div className="space-y-1">
                <div className="flex items-center">
                  <User className="w-4 h-4 mr-2 text-muted-foreground" />
                  <span className="font-medium">{patient.full_name}</span>
                </div>
                <p className="text-sm text-muted-foreground ml-6">{patient.email}</p>
              </div>
            </div>
            
            <div className="p-4 bg-muted/50 rounded-lg">
              <h3 className="font-medium text-sm text-muted-foreground mb-2">Session Details</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Session Type:</span>
                  <Badge variant="outline">{session.session_type}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Date:</span>
                  <span className="text-sm">{new Date(session.session_date).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Status:</span>
                  <Badge variant={session.session_status === 'active' ? 'default' : 'secondary'}>
                    {session.session_status}
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );

  // Step 2: Analysis Type Selection
  const Step2AnalysisType = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Camera className="w-5 h-5 mr-2" />
          Analysis Type
        </CardTitle>
        <CardDescription>Select the type of analysis to perform</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {scanTypes.map((type) => {
          const Icon = type.icon;
          return (
            <div
              key={type.id}
              className={`p-4 border rounded-lg cursor-pointer transition-colors ${
                scanType === type.id 
                  ? 'bg-primary/10 border-primary' 
                  : 'hover:bg-muted border-border'
              }`}
              onClick={() => setScanType(type.id)}
            >
              <div className="flex items-start space-x-3">
                <div className={`p-2 rounded-lg ${type.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium">{type.name}</h3>
                    {type.recommended && (
                      <Badge className="bg-green-600 text-white text-xs">Recommended</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">{type.description}</p>
                  <div className="flex flex-wrap gap-1">
                    {type.features.map((feature, idx) => (
                      <span key={idx} className="text-xs bg-muted px-2 py-1 rounded">
                        {feature}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );

  // Step 3: Ready to Start
  const Step3ReadyToStart = (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <Camera className="w-5 h-5 mr-2" />
          Ready to Start
        </CardTitle>
        <CardDescription>Review your selections and begin the analysis</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
          <h3 className="font-medium text-green-800 mb-2">Analysis Summary</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-green-700">Patient:</span>
              <span className="font-medium">{patient?.full_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-green-700">Session:</span>
              <span className="font-medium">{session?.session_type}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-green-700">Analysis:</span>
              <span className="font-medium">
                {scanTypes.find(t => t.id === scanType)?.name}
              </span>
            </div>
          </div>
        </div>
        
        <div className="p-4 bg-muted/50 rounded-lg">
          <h3 className="font-medium text-sm text-muted-foreground mb-2">What happens next?</h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Capture high-quality images as guided</li>
            <li>• AI analysis will process the images</li>
            <li>• Comprehensive report will be generated</li>
            <li>• Results will be available for review</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );

  const steps: SessionStep[] = [
    { step: 1, title: 'Overview', description: 'Session details', component: Step1SessionOverview },
    { step: 2, title: 'Analysis Type', description: 'Choose scan type', component: Step2AnalysisType },
    { step: 3, title: 'Ready', description: 'Start analysis', component: Step3ReadyToStart }
  ];

  const currentStepData = steps.find(s => s.step === currentStep);
  const canProceed = currentStep === 1 ? true : 
                    currentStep === 2 ? scanType : 
                    currentStep === 3 ? scanType : false;

  if (!patientId || !sessionId) {
    return (
      <div className="max-w-2xl mx-auto p-6 text-center">
        <h1 className="text-2xl font-bold text-red-600 mb-4">Invalid Session</h1>
        <p className="text-gray-600">Missing required session parameters.</p>
        <Button variant="outline" onClick={handleBack} className="mt-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Patients
        </Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-96 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 overflow-auto p-6">
        {/* Header */}
        <div className="max-w-4xl mx-auto mb-6">
          <Button variant="outline" onClick={handleBack} className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Patients
          </Button>
          
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              Session Analysis Setup
            </h1>
            <p className="text-gray-600">
              Configure and start your medical analysis session
            </p>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-center mb-8">
            {steps.map((step, index) => (
              <React.Fragment key={step.step}>
                <div className="flex flex-col items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium ${
                    currentStep >= step.step 
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-muted text-muted-foreground'
                  }`}>
                    {step.step}
                  </div>
                  <div className="mt-2 text-center">
                    <div className="text-sm font-medium">{step.title}</div>
                    <div className="text-xs text-muted-foreground">{step.description}</div>
                  </div>
                </div>
                {index < steps.length - 1 && (
                  <div className={`h-px w-16 mx-4 ${
                    currentStep > step.step ? 'bg-primary' : 'bg-muted'
                  }`} />
                )}
              </React.Fragment>
            ))}
          </div>

          {/* Current Step Content */}
          <div className="mb-8">
            {currentStepData?.component}
          </div>

          {/* Navigation */}
          <div className="flex justify-between">
            <Button
              variant="outline"
              onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
              disabled={currentStep === 1}
            >
              Previous
            </Button>
            
            <div className="flex space-x-2">
              {currentStep < 3 ? (
                <Button
                  onClick={() => setCurrentStep(currentStep + 1)}
                  disabled={!canProceed}
                  className="flex items-center"
                >
                  Next
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button
                  onClick={handleStartAnalysis}
                  disabled={!canProceed}
                  className="flex items-center bg-scoring-good hover:bg-scoring-good/90"
                >
                  Start Analysis
                  <Camera className="w-4 h-4 ml-2" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}