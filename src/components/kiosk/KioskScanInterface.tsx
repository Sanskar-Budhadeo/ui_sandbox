import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CheckCircle, RotateCcw, ArrowRight } from 'lucide-react';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { EnhancedCard, EnhancedCardContent } from '@/components/ui/enhanced-card';
import { useToast } from '@/components/ui/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { invokeWithRetry } from '@/lib/invokeWithRetry';
import { GuidedImageCapture } from './GuidedImageCapture';

interface KioskScanInterfaceProps {
  sessionToken: string;
  patientId: string;
  onComplete: () => void;
  language: string;
  externalScanType?: 'facial' | 'hair' | 'targeted_skin';
  externalGuidedStep?: { 
    index: number; 
    instruction: string; 
    total: number; 
  };
  onImageCaptured?: (index: number, dataUrl: string) => void;
  onRequestNextStep?: () => void;
  guidanceMessage?: { 
    type: 'angle' | 'distance' | 'lighting' | 'general'; 
    instruction: string; 
  } | null;
}

type ScanStep = 'intro' | 'capture' | 'guided_capture' | 'processing' | 'results';
type ScanType = 'facial' | 'hair' | 'targeted_skin';

interface ScanInstruction {
  title: string;
  description: string;
  position: string;
}

export const KioskScanInterface: React.FC<KioskScanInterfaceProps> = ({
  sessionToken,
  patientId,
  onComplete,
  language,
  externalScanType,
  externalGuidedStep,
  onImageCaptured,
  onRequestNextStep,
  guidanceMessage
}) => {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [currentStep, setCurrentStep] = useState<ScanStep>(externalScanType ? 'guided_capture' : 'intro');
  const [selectedScanType, setSelectedScanType] = useState<ScanType>(externalScanType || 'facial');
  const [currentInstruction, setCurrentInstruction] = useState(0);
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [scanResults, setScanResults] = useState<any>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [useGuidedCapture, setUseGuidedCapture] = useState(true);

  const scanTypes = [
    {
      type: 'facial' as ScanType,
      title: 'Facial Skin Analysis',
      description: 'Comprehensive 5-image analysis of facial skin conditions (forehead, cheeks, nose, chin)',
      icon: '👤',
      duration: '3-4 minutes'
    },
    {
      type: 'hair' as ScanType,
      title: 'Hair & Scalp Analysis', 
      description: 'Detailed 6-angle examination including frontal, crown, sides, back, and macro views',
      icon: '💇',
      duration: '4-5 minutes'
    },
    {
      type: 'targeted_skin' as ScanType,
      title: 'Targeted Skin Analysis',
      description: 'Focused single-image analysis of specific skin areas',
      icon: '🔍',
      duration: '1-2 minutes'
    }
  ];

  const getInstructions = (scanType: ScanType): ScanInstruction[] => {
    switch (scanType) {
      case 'facial':
        return [
          {
            title: 'Forehead Analysis',
            description: 'Look directly at the camera to capture your forehead area',
            position: 'Center your face with forehead clearly visible'
          },
          {
            title: 'Right Cheek Analysis',
            description: 'Turn slightly to show your right cheek clearly',
            position: 'Right cheek should fill the center of the frame'
          },
          {
            title: 'Left Cheek Analysis',
            description: 'Turn to show your left cheek area',
            position: 'Left cheek should be prominently visible'
          },
          {
            title: 'Nose Area Analysis',
            description: 'Face forward to capture your nose and surrounding area',
            position: 'Focus on the central facial area with nose centered'
          },
          {
            title: 'Chin and Jaw Analysis',
            description: 'Slightly tilt your chin up to show the jaw area clearly',
            position: 'Chin and jawline should be the main focus'
          }
        ];
      
      case 'hair':
        return [
          {
            title: 'Frontal Hairline',
            description: 'Face the camera showing your hairline and forehead clearly',
            position: 'Center your head with hairline visible'
          },
          {
            title: 'Crown Area',
            description: 'Tilt your head down to show the crown and part line',
            position: 'Top of head should fill the frame'
          },
          {
            title: 'Left Side Profile',
            description: 'Turn left to show the left side hairline and temple',
            position: 'Left side profile with ear and temple visible'
          },
          {
            title: 'Right Side Profile', 
            description: 'Turn right to show the right side hairline and temple',
            position: 'Right side profile with ear and temple visible'
          },
          {
            title: 'Back View',
            description: 'Turn around to show the back of your head and hair',
            position: 'Back of head centered in frame'
          },
          {
            title: 'Macro Close-up',
            description: 'Get close to show hair texture and scalp detail',
            position: 'Close-up view of hair strands and scalp'
          }
        ];
      
      case 'targeted_skin':
        return [
          {
            title: 'Target Area',
            description: 'Position the specific area you want analyzed',
            position: 'Fill the frame with the area of concern'
          }
        ];
      
      default:
        return [];
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: 1280, 
          height: 720,
          facingMode: 'user'
        } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
      }
    } catch (error) {
      console.error('Error accessing camera:', error);
      toast({
        title: "Camera Error",
        description: "Failed to access camera",
        variant: "destructive",
      });
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      setCameraActive(false);
    }
  };

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const imageData = canvas.toDataURL('image/jpeg', 0.8);
        
        setCapturedImages(prev => [...prev, imageData]);
        
        // Notify parent component (AI system) about captured image
        if (onImageCaptured) {
          onImageCaptured(currentInstruction, imageData);
        }
        
        // Don't auto-advance instruction index - let AI control the flow
        // The AI will handle progression through handleConfirmationResult
        if (onRequestNextStep) {
          onRequestNextStep();
        }
      }
    }
  };

  const processImages = async () => {
    setIsProcessing(true);
    
    try {
      // Look up latest baseline for this patient. If found, this becomes a follow_up
      // (DB constraint: follow_up requires baseline_session_id). Otherwise baseline.
      const { data: priorBaseline } = await supabase
        .from('patient_scan_sessions')
        .select('id')
        .eq('patient_id', patientId)
        .eq('session_type', 'baseline')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const isFollowUp = !!priorBaseline?.id;

      // Create a patient scan session
      const { data: sessionData, error: sessionError } = await supabase
        .from('patient_scan_sessions')
        .insert({
          patient_id: patientId,
          doctor_id: 'kiosk-doctor', // Will be replaced with actual doctor ID
          session_type: isFollowUp ? 'follow_up' : 'baseline',
          baseline_session_id: isFollowUp ? priorBaseline!.id : null,
          required_analyses: [selectedScanType],
          session_status: 'in_progress',
        })
        .select()
        .single();

      if (sessionError) throw sessionError;

      // Upload images and start analysis
      let analysisResult;
      
      switch (selectedScanType) {
        case 'facial':
          analysisResult = await invokeWithRetry<any>('analyze-comprehensive-facial', {
            patient_id: patientId,
            session_id: sessionData.id,
            images: capturedImages
          }, { timeoutMs: 180_000 });
          break;
          
        case 'hair':
          analysisResult = await invokeWithRetry<any>('analyze-comprehensive-hair', {
            patient_id: patientId,
            session_id: sessionData.id,
            images: capturedImages
          }, { timeoutMs: 180_000 });
          break;
          
        case 'targeted_skin':
          analysisResult = await invokeWithRetry<any>('analyze-targeted-skin', {
            patient_id: patientId,
            session_id: sessionData.id,
            image: capturedImages[0]
          }, { timeoutMs: 180_000 });
          break;
      }

      if (analysisResult.error) throw analysisResult.error;

      setScanResults(analysisResult.data);
      setCurrentStep('results');
      
      toast({
        title: "Analysis Complete",
        description: "Your scan has been processed successfully",
      });

    } catch (error) {
      console.error('Error processing images:', error);
      toast({
        title: "Processing Error",
        description: "Failed to process your scan",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const retakePhoto = () => {
    if (currentInstruction > 0) {
      setCurrentInstruction(prev => prev - 1);
      setCapturedImages(prev => prev.slice(0, -1));
    }
  };

  const startScan = async () => {
    if (useGuidedCapture) {
      setCurrentStep('guided_capture');
    } else {
      setCurrentStep('capture');
      await startCamera();
    }
    setCurrentInstruction(0);
    setCapturedImages([]);
  };

  const handleGuidedCapture = (imageData: string) => {
    setCapturedImages(prev => [...prev, imageData]);
    
    // Notify parent component (AI system) about captured image
    if (onImageCaptured) {
      onImageCaptured(currentInstruction, imageData);
    }
  };

  const handleGuidedRetake = () => {
    if (capturedImages.length > 0) {
      setCapturedImages(prev => prev.slice(0, -1));
      if (currentInstruction > 0) {
        setCurrentInstruction(prev => prev - 1);
      }
    }
  };

  const handleGuidedComplete = () => {
    const instructions = getInstructions(selectedScanType);
    
    // Always notify the AI system that an image was captured
    // Don't auto-advance - let the AI control the flow completely
    if (onRequestNextStep) {
      onRequestNextStep();
    }
  };

  const renderIntro = () => {
    // Hide intro if AI is controlling the scan type
    if (externalScanType) {
      return null;
    }
    
    return (
      <div className="max-w-3xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h2 className="text-display-sm font-bold text-foreground mb-4">
            Choose Your Scan Type
          </h2>
          <p className="text-body-lg text-muted-foreground">
            Select the type of analysis you'd like to perform
          </p>
        </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {scanTypes.map((scan, index) => (
          <motion.div
            key={scan.type}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <EnhancedCard
              variant={selectedScanType === scan.type ? "elevated" : "interactive"}
              className={`cursor-pointer transition-all duration-200 ${
                selectedScanType === scan.type ? 'ring-2 ring-primary' : ''
              }`}
              onClick={() => setSelectedScanType(scan.type)}
            >
              <EnhancedCardContent className="p-6 text-center">
                <div className="text-4xl mb-4">{scan.icon}</div>
                <h3 className="text-heading-sm font-semibold text-foreground mb-2">
                  {scan.title}
                </h3>
                <p className="text-body-sm text-muted-foreground mb-4">
                  {scan.description}
                </p>
                <div className="text-label-sm text-primary font-medium">
                  {scan.duration}
                </div>
              </EnhancedCardContent>
            </EnhancedCard>
          </motion.div>
        ))}
      </div>

      <EnhancedButton
        onClick={startScan}
        size="lg"
        className="px-8"
      >
        Start {scanTypes.find(s => s.type === selectedScanType)?.title}
        <ArrowRight className="ml-2 h-5 w-5" />
      </EnhancedButton>
    </div>
    );
  };

  const renderCapture = () => {
    const instructions = getInstructions(selectedScanType);
    const currentInstr = instructions[currentInstruction];

    if (useGuidedCapture) {
      return (
        <div className="relative">
          <GuidedImageCapture
            scanType={selectedScanType}
            currentImageIndex={externalGuidedStep ? externalGuidedStep.index : currentInstruction}
            totalImages={getInstructions(selectedScanType).length}
            instruction={externalGuidedStep?.instruction || instructions[externalGuidedStep ? externalGuidedStep.index : currentInstruction]?.description || ''}
            onCapture={handleGuidedCapture}
            onRetake={handleGuidedRetake}
            onComplete={handleGuidedComplete}
            isProcessing={isProcessing}
          />
          
          {/* Show AI guidance overlay */}
          {guidanceMessage && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute top-4 left-1/2 transform -translate-x-1/2 z-30"
            >
              <div className="bg-primary text-primary-foreground px-4 py-2 rounded-lg shadow-lg">
                <div className="text-label-sm font-medium">
                  {guidanceMessage.type === 'angle' && '📐'} 
                  {guidanceMessage.type === 'distance' && '📏'} 
                  {guidanceMessage.type === 'lighting' && '💡'} 
                  {guidanceMessage.type === 'general' && 'ℹ️'} 
                  {guidanceMessage.instruction}
                </div>
              </div>
            </motion.div>
          )}
        </div>
      );
    }

    return (
      <div className="max-w-4xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Camera View */}
          <div className="space-y-4">
            <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              
              <canvas
                ref={canvasRef}
                className="hidden"
              />
              
              {cameraActive && (
                <motion.div
                  className="absolute inset-4 border-2 border-primary rounded-lg"
                  animate={{
                    borderColor: ['rgba(139, 92, 246, 0.5)', 'rgba(139, 92, 246, 1)', 'rgba(139, 92, 246, 0.5)']
                  }}
                  transition={{ duration: 2, repeat: Infinity }}
                />
              )}
            </div>

            <div className="flex justify-center gap-4">
              <EnhancedButton
                onClick={captureImage}
                disabled={!cameraActive}
                size="lg"
                className="px-8"
              >
                <Camera className="mr-2 h-5 w-5" />
                Capture Photo
              </EnhancedButton>
              
              {capturedImages.length > 0 && (
                <EnhancedButton
                  onClick={retakePhoto}
                  variant="outline"
                  size="lg"
                >
                  <RotateCcw className="mr-2 h-5 w-5" />
                  Retake
                </EnhancedButton>
              )}
            </div>
          </div>

          {/* Instructions */}
          <div className="space-y-6">
            <div>
              <h3 className="text-heading-md font-bold text-foreground mb-4">
                Step {currentInstruction + 1} of {instructions.length}
              </h3>
              
              <EnhancedCard>
                <EnhancedCardContent className="p-6">
                  <h4 className="text-heading-sm font-semibold text-foreground mb-2">
                    {currentInstr.title}
                  </h4>
                  <p className="text-body-md text-muted-foreground mb-4">
                    {currentInstr.description}
                  </p>
                  <div className="text-label-sm text-primary font-medium">
                    📍 {currentInstr.position}
                  </div>
                </EnhancedCardContent>
              </EnhancedCard>
            </div>

            {/* Progress */}
            <div className="space-y-3">
              <div className="flex justify-between text-label-sm">
                <span>Progress</span>
                <span>{capturedImages.length} / {instructions.length}</span>
              </div>
              
              <div className="w-full bg-muted rounded-full h-2">
                <motion.div
                  className="bg-primary h-2 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${(capturedImages.length / instructions.length) * 100}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>

            {/* Captured Images Preview */}
            {capturedImages.length > 0 && (
              <div className="space-y-3">
                <h4 className="text-heading-sm font-semibold text-foreground">
                  Captured Images
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {capturedImages.map((image, index) => (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="relative aspect-square bg-muted rounded-lg overflow-hidden"
                    >
                      <img
                        src={image}
                        alt={`Capture ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-1 right-1 w-6 h-6 bg-scoring-excellent rounded-full flex items-center justify-center">
                        <CheckCircle className="h-4 w-4 text-white" />
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderProcessing = () => (
    <div className="max-w-md mx-auto text-center">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
        className="w-16 h-16 mx-auto mb-6 rounded-full border-4 border-primary border-t-transparent"
      />
      
      <h3 className="text-heading-md font-bold text-foreground mb-4">
        Processing Your Scan
      </h3>
      
      <p className="text-body-lg text-muted-foreground mb-8">
        Our AI is analyzing your images. This may take a few moments...
      </p>
      
      <div className="space-y-2 text-left">
        <div className="flex items-center gap-3">
          <CheckCircle className="h-5 w-5 text-scoring-excellent" />
          <span className="text-body-sm">Images uploaded</span>
        </div>
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
            className="h-5 w-5 rounded-full bg-primary"
          />
          <span className="text-body-sm">AI analysis in progress</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 rounded-full border-2 border-muted" />
          <span className="text-body-sm text-muted-foreground">Generating report</span>
        </div>
      </div>
    </div>
  );

  const renderResults = () => (
    <div className="max-w-2xl mx-auto text-center">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        className="w-20 h-20 mx-auto mb-6 rounded-full bg-scoring-excellent/10 flex items-center justify-center"
      >
        <CheckCircle className="h-10 w-10 text-scoring-excellent" />
      </motion.div>
      
      <h3 className="text-heading-lg font-bold text-foreground mb-4">
        Scan Complete!
      </h3>
      
      <p className="text-body-lg text-muted-foreground mb-8">
        Your {scanTypes.find(s => s.type === selectedScanType)?.title.toLowerCase()} has been successfully analyzed and sent to your doctor.
      </p>
      
      <div className="bg-muted/50 rounded-lg p-6 mb-8">
        <h4 className="text-heading-sm font-semibold text-foreground mb-4">
          What happens next?
        </h4>
        <div className="space-y-3 text-left">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white text-xs flex items-center justify-center font-bold">1</div>
            <span className="text-body-sm">Your doctor will review the analysis results</span>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white text-xs flex items-center justify-center font-bold">2</div>
            <span className="text-body-sm">You'll receive a detailed report via email</span>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-primary text-white text-xs flex items-center justify-center font-bold">3</div>
            <span className="text-body-sm">Follow-up recommendations will be provided</span>
          </div>
        </div>
      </div>
      
      <EnhancedButton
        onClick={onComplete}
        size="lg"
        className="px-8"
      >
        Complete Session
      </EnhancedButton>
    </div>
  );

  return (
    <div className="w-full">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.3 }}
        >
          {currentStep === 'intro' && renderIntro()}
          {currentStep === 'capture' && renderCapture()}
          {currentStep === 'guided_capture' && renderCapture()}
          {currentStep === 'processing' && renderProcessing()}
          {currentStep === 'results' && renderResults()}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};