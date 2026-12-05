import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CheckCircle, RotateCcw, Lightbulb, Eye } from 'lucide-react';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { EnhancedCard, EnhancedCardContent } from '@/components/ui/enhanced-card';
import { GuidanceText } from '@/components/camera/GuidanceText';
import { ProductCategory } from '@/components/reports/types';

interface GuidedImageCaptureProps {
  scanType: 'facial' | 'hair' | 'targeted_skin';
  currentImageIndex: number;
  totalImages: number;
  instruction: string;
  onCapture: (imageData: string) => void;
  onRetake: () => void;
  onComplete: () => void;
  isProcessing?: boolean;
}

interface CaptureInstruction {
  title: string;
  description: string;
  position: string;
  tips: string[];
}

export const GuidedImageCapture: React.FC<GuidedImageCaptureProps> = ({
  scanType,
  currentImageIndex,
  totalImages,
  instruction,
  onCapture,
  onRetake,
  onComplete,
  isProcessing = false
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [showTips, setShowTips] = useState(false);

  const getInstructions = (): CaptureInstruction[] => {
    switch (scanType) {
      case 'facial':
        return [
          {
            title: 'Forehead Analysis',
            description: 'Look directly at the camera with your forehead clearly visible',
            position: 'Face forward, eyes level with camera',
            tips: [
              'Keep your hair away from your forehead',
              'Ensure even lighting on your face',
              'Look directly at the camera lens',
              'Maintain a neutral expression'
            ]
          },
          {
            title: 'Right Cheek Analysis', 
            description: 'Turn slightly to show your right cheek area',
            position: 'Turn head 45° to your left',
            tips: [
              'Show the full right cheek area',
              'Keep the cheek in center of frame',
              'Avoid shadows from hair or clothing',
              'Maintain good posture'
            ]
          },
          {
            title: 'Left Cheek Analysis',
            description: 'Turn to show your left cheek clearly',
            position: 'Turn head 45° to your right',
            tips: [
              'Mirror the right cheek position',
              'Ensure consistent lighting',
              'Keep the left cheek prominent',
              'Avoid tilting head up or down'
            ]
          },
          {
            title: 'Nose Area Analysis',
            description: 'Face forward focusing on the nose and central area',
            position: 'Face directly forward, nose centered',
            tips: [
              'Center your nose in the frame',
              'Show the bridge and tip clearly',
              'Keep nostrils visible',
              'Maintain neutral lighting'
            ]
          },
          {
            title: 'Chin and Jaw Analysis',
            description: 'Slightly lift your chin to show the jaw area',
            position: 'Tilt chin up 15-20 degrees',
            tips: [
              'Show the jawline definition',
              'Keep chin and neck area visible',
              'Avoid extreme tilting',
              'Maintain comfortable position'
            ]
          }
        ];

      case 'hair':
        return [
          {
            title: 'Frontal Hairline',
            description: 'Face the camera showing your hairline clearly',
            position: 'Look straight ahead, hairline visible',
            tips: [
              'Pull hair back to show hairline',
              'Ensure forehead is well-lit',
              'Show temples and frontal area',
              'Keep head level and centered'
            ]
          },
          {
            title: 'Crown Area',
            description: 'Tilt your head to show the crown and part line',
            position: 'Lean forward, top of head to camera',
            tips: [
              'Show the crown area clearly',
              'Part your hair to expose scalp',
              'Ensure good lighting on scalp',
              'Avoid blocking with hands'
            ]
          },
          {
            title: 'Left Side Profile',
            description: 'Turn left to show the left side hairline',
            position: 'Turn head 90° to your right',
            tips: [
              'Show left temple and hairline',
              'Keep ear visible in frame',
              'Maintain profile position',
              'Avoid tilting head'
            ]
          },
          {
            title: 'Right Side Profile',
            description: 'Turn right to show the right side hairline',
            position: 'Turn head 90° to your left',
            tips: [
              'Mirror the left side position',
              'Show right temple clearly',
              'Keep ear in frame',
              'Maintain consistent lighting'
            ]
          },
          {
            title: 'Back View',
            description: 'Turn around to show the back of your head',
            position: 'Turn completely around',
            tips: [
              'Show the back of your head',
              'Keep head centered in frame',
              'Ensure good lighting',
              'Show neck hairline if applicable'
            ]
          },
          {
            title: 'Macro Close-up',
            description: 'Get close to show hair texture and scalp detail',
            position: 'Move closer to show hair strands',
            tips: [
              'Focus on hair texture and scalp',
              'Get within 6-12 inches',
              'Show individual hair strands',
              'Ensure sharp focus'
            ]
          }
        ];

      case 'targeted_skin':
        return [
          {
            title: 'Target Area Focus',
            description: 'Position the specific area you want analyzed',
            position: 'Fill frame with area of concern',
            tips: [
              'Center the area of interest',
              'Ensure good lighting',
              'Get close enough for detail',
              'Keep the area in sharp focus'
            ]
          }
        ];

      default:
        return [];
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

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
        
        setCapturedImage(imageData);
        onCapture(imageData);
      }
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    onRetake();
  };

  const instructions = getInstructions();
  const currentInstruction = instructions[currentImageIndex] || instructions[0];

  const getProductCategory = (): ProductCategory => {
    switch (scanType) {
      case 'facial':
      case 'targeted_skin':
        return 'skin';
      case 'hair':
        return 'hair';
      default:
        return 'neutral';
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Camera View */}
        <div className="lg:col-span-2 space-y-4">
          <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            
            <canvas ref={canvasRef} className="hidden" />
            
            <GuidanceText 
              isProcessing={isProcessing}
              category={getProductCategory()}
            />

            {cameraActive && !capturedImage && (
              <motion.div
                className="absolute inset-4 border-2 border-primary rounded-lg"
                animate={{
                  borderColor: [
                    'rgba(139, 92, 246, 0.5)', 
                    'rgba(139, 92, 246, 1)', 
                    'rgba(139, 92, 246, 0.5)'
                  ]
                }}
                transition={{ duration: 2, repeat: Infinity }}
              />
            )}

            {capturedImage && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="absolute inset-0 bg-black/80 flex items-center justify-center"
              >
                <div className="text-center text-white">
                  <CheckCircle className="w-16 h-16 mx-auto mb-4 text-scoring-excellent" />
                  <p className="text-heading-sm font-semibold">Image Captured!</p>
                  <p className="text-body-sm opacity-80">Review and confirm quality</p>
                </div>
              </motion.div>
            )}
          </div>

          <div className="flex justify-center gap-4">
            {!capturedImage ? (
              <EnhancedButton
                onClick={captureImage}
                disabled={!cameraActive || isProcessing}
                size="lg"
                className="px-12"
              >
                <Camera className="mr-3 h-6 w-6" />
                Capture Photo
              </EnhancedButton>
            ) : (
              <>
                <EnhancedButton
                  onClick={() => onComplete()}
                  size="lg"
                  className="px-8"
                >
                  <CheckCircle className="mr-2 h-5 w-5" />
                  Confirm & Continue
                </EnhancedButton>
                <EnhancedButton
                  onClick={handleRetake}
                  variant="outline"
                  size="lg"
                >
                  <RotateCcw className="mr-2 h-5 w-5" />
                  Retake
                </EnhancedButton>
              </>
            )}
          </div>
        </div>

        {/* Instructions Panel */}
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-heading-md font-bold text-foreground">
                Step {currentImageIndex + 1} of {totalImages}
              </h3>
              <div className="text-label-sm text-muted-foreground">
                {Math.round(((currentImageIndex + 1) / totalImages) * 100)}%
              </div>
            </div>
            
            <div className="w-full bg-muted rounded-full h-2 mb-6">
              <motion.div
                className="bg-primary h-2 rounded-full"
                initial={{ width: 0 }}
                animate={{ width: `${((currentImageIndex + 1) / totalImages) * 100}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </div>

          <EnhancedCard>
            <EnhancedCardContent className="p-6">
              <h4 className="text-heading-sm font-semibold text-foreground mb-3">
                {currentInstruction.title}
              </h4>
              <p className="text-body-md text-muted-foreground mb-4">
                {currentInstruction.description}
              </p>
              <div className="bg-primary/10 rounded-lg p-3 mb-4">
                <div className="flex items-center gap-2 text-primary font-medium text-label-sm mb-1">
                  <Eye className="h-4 w-4" />
                  Positioning Guide
                </div>
                <p className="text-body-sm text-foreground">
                  {currentInstruction.position}
                </p>
              </div>

              <div className="flex items-center justify-between">
                <div className="text-label-sm text-muted-foreground">
                  Need help?
                </div>
                <EnhancedButton
                  onClick={() => setShowTips(!showTips)}
                  variant="ghost"
                  size="sm"
                >
                  <Lightbulb className="mr-2 h-4 w-4" />
                  Tips
                </EnhancedButton>
              </div>

              <AnimatePresence>
                {showTips && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 space-y-2"
                  >
                    {currentInstruction.tips.map((tip, index) => (
                      <motion.div
                        key={index}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                        className="flex items-start gap-2 text-body-sm text-muted-foreground"
                      >
                        <div className="w-1.5 h-1.5 bg-primary rounded-full mt-2 flex-shrink-0" />
                        {tip}
                      </motion.div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </EnhancedCardContent>
          </EnhancedCard>

          {/* Quality Guidelines */}
          <EnhancedCard variant="minimal">
            <EnhancedCardContent className="p-4">
              <h5 className="text-heading-xs font-semibold text-foreground mb-2">
                Quality Checklist
              </h5>
              <div className="space-y-1 text-label-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-1 bg-scoring-excellent rounded-full" />
                  Good lighting, no harsh shadows
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-1 h-1 bg-scoring-excellent rounded-full" />
                  Area clearly visible and in focus
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-1 h-1 bg-scoring-excellent rounded-full" />
                  Stable positioning, no blur
                </div>
              </div>
            </EnhancedCardContent>
          </EnhancedCard>
        </div>
      </div>
    </div>
  );
};