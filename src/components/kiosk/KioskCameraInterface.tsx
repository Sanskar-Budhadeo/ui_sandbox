import { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, RotateCcw, Check, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Webcam from 'react-webcam';
import { CameraSwitchButton } from '@/components/camera/CameraSwitchButton';

type AnalysisType = 'facial' | 'hair';

interface CaptureStep {
  id: string;
  label: string;
  instruction: string;
}

const FACIAL_STEPS: CaptureStep[] = [
  { id: 'forehead', label: 'Forehead', instruction: 'Look straight ahead. We will capture your forehead area.' },
  { id: 'right_cheek', label: 'Right Cheek', instruction: 'Turn slightly to your left. We will capture your right cheek.' },
  { id: 'left_cheek', label: 'Left Cheek', instruction: 'Turn slightly to your right. We will capture your left cheek.' },
  { id: 'nose', label: 'Nose', instruction: 'Look straight ahead. We will capture your nose area.' },
  { id: 'chin', label: 'Chin', instruction: 'Tilt your head slightly up. We will capture your chin area.' },
];

const HAIR_STEPS: CaptureStep[] = [
  { id: 'frontal', label: 'Front View', instruction: 'Face the camera. We will capture the front of your hair.' },
  { id: 'crown', label: 'Crown', instruction: 'Tilt your head down. We will capture the crown area.' },
  { id: 'left_side', label: 'Left Side', instruction: 'Turn to your right. We will capture the left side of your hair.' },
  { id: 'right_side', label: 'Right Side', instruction: 'Turn to your left. We will capture the right side of your hair.' },
  { id: 'back', label: 'Back View', instruction: 'Turn around. We will capture the back of your hair.' },
  { id: 'macro', label: 'Close-up', instruction: 'We will take a close-up shot of your scalp.' },
];

interface KioskCameraInterfaceProps {
  analysisType: AnalysisType;
  onComplete: (capturedImages: Record<string, string>) => void;
  onCancel: () => void;
}

export const KioskCameraInterface = ({ analysisType, onComplete, onCancel }: KioskCameraInterfaceProps) => {
  const steps = analysisType === 'facial' ? FACIAL_STEPS : HAIR_STEPS;
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [capturedImages, setCapturedImages] = useState<Record<string, string>>({});
  const [isCapturing, setIsCapturing] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const webcamRef = useRef<Webcam>(null);
  const { toast } = useToast();

  const currentStep = steps[currentStepIndex];
  const progress = ((currentStepIndex + 1) / steps.length) * 100;

  const handleCapture = useCallback(() => {
    if (!webcamRef.current) return;
    
    const imageSrc = webcamRef.current.getScreenshot();
    if (imageSrc) {
      setPreviewImage(imageSrc);
    }
  }, [webcamRef]);

  const handleRetake = () => {
    setPreviewImage(null);
  };

  const handleSwitchCamera = () => {
    setFacingMode(prev => prev === 'user' ? 'environment' : 'user');
  };

  const handleConfirm = () => {
    if (!previewImage) return;

    const newCapturedImages = {
      ...capturedImages,
      [currentStep.id]: previewImage,
    };
    setCapturedImages(newCapturedImages);
    setPreviewImage(null);

    if (currentStepIndex < steps.length - 1) {
      setCurrentStepIndex(currentStepIndex + 1);
    } else {
      onComplete(newCapturedImages);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Progress Bar */}
      <div className="w-full h-3 bg-muted">
        <motion.div
          className="h-full bg-primary"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      {/* Header */}
      <div className="p-6 border-b">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-2xl font-bold">
            Step {currentStepIndex + 1} of {steps.length}: {currentStep.label}
          </h2>
          <Button variant="outline" onClick={onCancel} size="lg">
            Cancel
          </Button>
        </div>
        <p className="text-xl text-muted-foreground">{currentStep.instruction}</p>
      </div>

      {/* Camera/Preview Area */}
      <div className="flex-1 flex items-center justify-center p-8 bg-muted/30 relative">
        <AnimatePresence mode="wait">
          {previewImage ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-3xl aspect-video rounded-lg overflow-hidden border-4 border-primary"
            >
              <img
                src={previewImage}
                alt="Preview"
                className="w-full h-full object-cover"
              />
            </motion.div>
          ) : (
            <motion.div
              key="camera-view"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-3xl aspect-video rounded-lg overflow-hidden border-4 border-primary cursor-pointer"
              onClick={handleCapture}
            >
              <Webcam
                ref={webcamRef}
                audio={false}
                screenshotFormat="image/jpeg"
                videoConstraints={{
                  facingMode,
                  width: 1920,
                  height: 1080
                }}
                className="w-full h-full object-cover"
              />
              
              {/* Camera Switch Button */}
              <div className="absolute top-4 right-4 z-10">
                <CameraSwitchButton
                  onClick={handleSwitchCamera}
                  disabled={false}
                  facingMode={facingMode}
                />
              </div>

              {/* Click to capture hint */}
              <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-black/60 text-white px-6 py-3 rounded-full text-lg">
                Click anywhere to capture
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action Buttons */}
      <div className="p-8 border-t bg-background">
        {previewImage ? (
          <div className="flex gap-4 max-w-4xl mx-auto">
            <Button
              size="lg"
              variant="outline"
              onClick={handleRetake}
              className="flex-1 h-20 text-xl"
            >
              <RotateCcw className="w-6 h-6 mr-3" />
              Retake Photo
            </Button>
            <Button
              size="lg"
              onClick={handleConfirm}
              className="flex-1 h-20 text-xl"
            >
              <Check className="w-6 h-6 mr-3" />
              {currentStepIndex < steps.length - 1 ? 'Next Photo' : 'Complete'}
            </Button>
          </div>
        ) : (
          <Button
            size="lg"
            onClick={handleCapture}
            disabled={isCapturing}
            className="w-full max-w-4xl mx-auto h-20 text-2xl"
          >
            {isCapturing ? (
              <>
                <Loader2 className="w-6 h-6 mr-3 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Camera className="w-6 h-6 mr-3" />
                Capture Photo
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
};
