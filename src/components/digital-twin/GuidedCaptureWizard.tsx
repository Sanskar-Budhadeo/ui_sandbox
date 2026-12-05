import { toast } from 'sonner';
import React, { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Camera, RotateCcw, Check, ChevronRight, ChevronLeft, X, User, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CaptureStep {
  id: string;
  label: string;
  instruction: string;
  silhouette: string;
}

const FACE_CAPTURE_STEPS: CaptureStep[] = [
  { id: 'front', label: 'Front', instruction: 'Face the camera directly, looking straight ahead', silhouette: 'front' },
  { id: 'left', label: 'Left Profile', instruction: 'Turn head 90° to show left side of face', silhouette: 'left' },
  { id: 'right', label: 'Right Profile', instruction: 'Turn head 90° to show right side of face', silhouette: 'right' },
  { id: 'top', label: 'Top-Down', instruction: 'Tilt head forward to expose scalp/crown area', silhouette: 'top' },
  { id: 'chin', label: 'Chin-Up', instruction: 'Tilt head back to show jawline and under-chin', silhouette: 'chin' },
];

const SCALP_CAPTURE_STEPS: CaptureStep[] = [
  { id: 'crown', label: 'Crown', instruction: 'Position camera directly above the crown area', silhouette: 'crown' },
  { id: 'frontal_hairline', label: 'Frontal Hairline', instruction: 'Show the frontal hairline and temples', silhouette: 'frontal_hairline' },
  { id: 'left_temporal', label: 'Left Temporal', instruction: 'Show the left side above the ear', silhouette: 'left_temporal' },
  { id: 'right_temporal', label: 'Right Temporal', instruction: 'Show the right side above the ear', silhouette: 'right_temporal' },
  { id: 'occipital', label: 'Occipital', instruction: 'Tilt head forward to show the back of the scalp', silhouette: 'occipital' },
];

// SVG silhouette guides for each angle
const SilhouetteOverlay: React.FC<{ type: string }> = ({ type }) => {
  const commonProps = "stroke-current text-primary/40 fill-none stroke-[2]";
  
  return (
    <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full pointer-events-none z-10 opacity-60">
      {/* Face silhouettes */}
      {type === 'front' && (
        <g className={commonProps}>
          <ellipse cx="100" cy="85" rx="45" ry="55" />
          <path d="M75 75 Q80 65 90 60 Q100 55 110 60 Q120 65 125 75" />
          <circle cx="82" cy="78" r="5" />
          <circle cx="118" cy="78" r="5" />
          <path d="M95 90 Q100 95 105 90" />
          <path d="M88 108 Q100 115 112 108" />
          <line x1="100" y1="140" x2="100" y2="155" strokeDasharray="4,4" />
        </g>
      )}
      {type === 'left' && (
        <g className={commonProps}>
          <path d="M120 30 Q140 50 140 80 Q140 100 135 110 Q130 120 125 130 Q120 140 115 145 L115 155" />
          <path d="M120 30 Q100 35 95 50 Q90 65 92 80 Q93 90 95 95" />
          <circle cx="130" cy="78" r="4" />
          <path d="M140 95 Q145 93 143 90" />
          <path d="M132 110 Q135 112 137 110" />
        </g>
      )}
      {type === 'right' && (
        <g className={commonProps}>
          <path d="M80 30 Q60 50 60 80 Q60 100 65 110 Q70 120 75 130 Q80 140 85 145 L85 155" />
          <path d="M80 30 Q100 35 105 50 Q110 65 108 80 Q107 90 105 95" />
          <circle cx="70" cy="78" r="4" />
          <path d="M60 95 Q55 93 57 90" />
          <path d="M68 110 Q65 112 63 110" />
        </g>
      )}
      {type === 'top' && (
        <g className={commonProps}>
          <ellipse cx="100" cy="100" rx="55" ry="40" />
          <path d="M55 105 Q100 120 145 105" strokeDasharray="4,4" />
          <text x="100" y="98" textAnchor="middle" fontSize="10" className="fill-primary/30">↓ Crown</text>
        </g>
      )}
      {type === 'chin' && (
        <g className={commonProps}>
          <path d="M70 60 Q70 40 100 35 Q130 40 130 60" />
          <path d="M70 60 Q70 90 85 105 Q100 115 115 105 Q130 90 130 60" />
          <path d="M85 75 Q100 80 115 75" strokeDasharray="3,3" />
          <text x="100" y="95" textAnchor="middle" fontSize="9" className="fill-primary/30">Jawline</text>
        </g>
      )}

      {/* Scalp silhouettes */}
      {type === 'crown' && (
        <g className={commonProps}>
          <ellipse cx="100" cy="100" rx="60" ry="50" />
          <ellipse cx="100" cy="100" rx="30" ry="22" strokeDasharray="4,4" />
          <text x="100" y="104" textAnchor="middle" fontSize="9" className="fill-primary/30">Crown</text>
          <path d="M70 80 Q100 65 130 80" strokeDasharray="3,3" />
        </g>
      )}
      {type === 'frontal_hairline' && (
        <g className={commonProps}>
          <ellipse cx="100" cy="110" rx="45" ry="55" />
          <path d="M55 85 Q70 55 100 48 Q130 55 145 85" strokeWidth="3" />
          <path d="M65 80 Q80 60 100 55 Q120 60 135 80" strokeDasharray="4,4" />
          <text x="100" y="68" textAnchor="middle" fontSize="9" className="fill-primary/30">Hairline</text>
        </g>
      )}
      {type === 'left_temporal' && (
        <g className={commonProps}>
          <path d="M130 35 Q150 55 150 90 Q150 115 140 130 Q130 145 120 150" />
          <path d="M130 35 Q110 40 105 55 Q100 70 102 85" />
          <circle cx="140" cy="88" r="4" />
          <path d="M105 55 Q95 50 90 60 Q85 75 88 85" strokeDasharray="3,3" />
          <text x="108" y="50" textAnchor="middle" fontSize="8" className="fill-primary/30">Temple</text>
        </g>
      )}
      {type === 'right_temporal' && (
        <g className={commonProps}>
          <path d="M70 35 Q50 55 50 90 Q50 115 60 130 Q70 145 80 150" />
          <path d="M70 35 Q90 40 95 55 Q100 70 98 85" />
          <circle cx="60" cy="88" r="4" />
          <path d="M95 55 Q105 50 110 60 Q115 75 112 85" strokeDasharray="3,3" />
          <text x="92" y="50" textAnchor="middle" fontSize="8" className="fill-primary/30">Temple</text>
        </g>
      )}
      {type === 'occipital' && (
        <g className={commonProps}>
          <path d="M65 50 Q65 30 100 25 Q135 30 135 50" />
          <path d="M65 50 Q60 80 65 100 Q70 120 100 135 Q130 120 135 100 Q140 80 135 50" />
          <path d="M75 70 Q100 60 125 70" strokeDasharray="3,3" />
          <text x="100" y="105" textAnchor="middle" fontSize="9" className="fill-primary/30">Occipital</text>
        </g>
      )}
    </svg>
  );
};

interface GuidedCaptureWizardProps {
  open: boolean;
  onClose: () => void;
  onComplete: (photos: { stepId: string; file: File }[]) => void;
  modelType: 'face' | 'scalp';
  previousTextureUrl?: string | null;
  isProcessing?: boolean;
}

export const GuidedCaptureWizard: React.FC<GuidedCaptureWizardProps> = ({
  open,
  onClose,
  onComplete,
  modelType,
  previousTextureUrl,
  isProcessing = false,
}) => {
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [captures, setCaptures] = useState<Record<string, string>>({});
  const [captureFiles, setCaptureFiles] = useState<Record<string, File>>({});
  const [useCamera, setUseCamera] = useState(true);
  const [cameraError, setCameraError] = useState(false);

  const steps = modelType === 'scalp' ? SCALP_CAPTURE_STEPS : FACE_CAPTURE_STEPS;
  const step = steps[currentStep];
  const progress = (Object.keys(captures).length / steps.length) * 100;
  const allCaptured = Object.keys(captures).length === steps.length;

  const dataURLtoFile = (dataUrl: string, filename: string): File => {
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/jpeg';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new File([u8arr], filename, { type: mime });
  };

  const handleCapture = useCallback(() => {
    if (!webcamRef.current) return;
    // KAN-113: react-webcam's getScreenshot() returns null when its internal
    // "ready" flag lags behind the stream (common on tablets/laptops), so fall
    // back to drawing the live <video> frame onto a canvas ourselves.
    let screenshot: string | null = null;
    try { screenshot = webcamRef.current.getScreenshot(); } catch { screenshot = null; }
    if (!screenshot) {
      const video: HTMLVideoElement | undefined = (webcamRef.current as any).video;
      if (video && video.videoWidth > 0 && video.videoHeight > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
        screenshot = canvas.toDataURL('image/jpeg', 0.9);
      }
    }
    if (!screenshot) {
      toast.error('Camera is still starting — please wait a second and press Capture again, or use Upload.');
      return;
    }
    {
      const file = dataURLtoFile(screenshot, `${step.id}_capture.jpg`);
      setCaptures(prev => ({ ...prev, [step.id]: screenshot }));
      setCaptureFiles(prev => ({ ...prev, [step.id]: file }));
      if (currentStep < steps.length - 1) {
        setTimeout(() => setCurrentStep(prev => prev + 1), 500);
      }
    }
  }, [currentStep, step.id, steps.length]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setCaptures(prev => ({ ...prev, [step.id]: dataUrl }));
      setCaptureFiles(prev => ({ ...prev, [step.id]: file }));
      if (currentStep < steps.length - 1) {
        setTimeout(() => setCurrentStep(prev => prev + 1), 500);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRetake = () => {
    setCaptures(prev => {
      const next = { ...prev };
      delete next[step.id];
      return next;
    });
    setCaptureFiles(prev => {
      const next = { ...prev };
      delete next[step.id];
      return next;
    });
  };

  const handleComplete = () => {
    const photos = steps.map(s => ({
      stepId: s.id,
      file: captureFiles[s.id],
    })).filter(p => p.file);
    onComplete(photos);
  };

  const handleReset = () => {
    setCurrentStep(0);
    setCaptures({});
    setCaptureFiles({});
  };

  const handleClose = () => {
    handleReset();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && handleClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5" />
            Guided {modelType === 'face' ? 'Facial' : 'Scalp'} Scan
            {previousTextureUrl && (
              <Badge variant="secondary" className="text-xs">Follow-Up</Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Step {currentStep + 1} of {steps.length}</span>
            <span>{Object.keys(captures).length}/{steps.length} captured</span>
          </div>
          <Progress value={progress} className="h-2" />
          
          {/* Step indicators */}
          <div className="flex gap-1 justify-center">
            {steps.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setCurrentStep(i)}
                className={cn(
                  "w-8 h-8 rounded-full text-xs font-medium flex items-center justify-center border transition-colors",
                  i === currentStep && "border-primary bg-primary text-primary-foreground",
                  captures[s.id] && i !== currentStep && "border-primary/50 bg-primary/10 text-primary",
                  !captures[s.id] && i !== currentStep && "border-border bg-muted text-muted-foreground"
                )}
              >
                {captures[s.id] ? <Check className="h-3 w-3" /> : i + 1}
              </button>
            ))}
          </div>
        </div>

        {/* Capture area */}
        <div className="space-y-3">
          <div className="text-center">
            <p className="text-sm font-medium">{step.label}</p>
            <p className="text-xs text-muted-foreground">{step.instruction}</p>
          </div>

          <div className="relative aspect-[4/3] bg-muted rounded-lg overflow-hidden">
            {/* Ghost overlay for follow-up */}
            {previousTextureUrl && (
              <img
                src={previousTextureUrl}
                alt="Previous scan overlay"
                className="absolute inset-0 w-full h-full object-cover z-20 opacity-30 pointer-events-none"
              />
            )}

            {captures[step.id] ? (
              <div className="relative w-full h-full">
                <img
                  src={captures[step.id]}
                  alt={`${step.label} capture`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 right-2">
                  <Badge className="bg-primary text-primary-foreground">
                    <Check className="h-3 w-3 mr-1" /> Captured
                  </Badge>
                </div>
              </div>
            ) : useCamera && !cameraError ? (
              <div className="relative w-full h-full">
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  screenshotQuality={0.9}
                  videoConstraints={{ facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } }}
                  forceScreenshotSourceSize
                  className="w-full h-full object-cover"
                  onUserMediaError={() => setCameraError(true)}
                />
                <SilhouetteOverlay type={step.silhouette} />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
                <SilhouetteOverlay type={step.silhouette} />
                <User className="h-12 w-12 opacity-30 z-20 relative" />
                <p className="text-sm z-20 relative">Upload a photo for this angle</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  className="z-20 relative"
                >
                  Choose File
                </Button>
                {cameraError && (
                  <p className="text-xs text-muted-foreground z-20 relative">Camera not available</p>
                )}
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleFileUpload}
          />

          {/* Action buttons */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
                disabled={currentStep === 0}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCurrentStep(Math.min(steps.length - 1, currentStep + 1))}
                disabled={currentStep === steps.length - 1}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="flex gap-2">
              {captures[step.id] ? (
                <Button size="sm" variant="outline" onClick={handleRetake}>
                  <RotateCcw className="h-4 w-4 mr-1" /> Retake
                </Button>
              ) : (
                <>
                  {useCamera && !cameraError && (
                    <Button size="sm" onClick={handleCapture}>
                      <Camera className="h-4 w-4 mr-1" /> Capture
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Upload
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Thumbnail strip */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {steps.map((s, i) => (
              <button
                key={s.id}
                onClick={() => setCurrentStep(i)}
                className={cn(
                  "shrink-0 w-16 h-12 rounded border overflow-hidden transition-all",
                  i === currentStep ? "ring-2 ring-primary" : "opacity-70 hover:opacity-100"
                )}
              >
                {captures[s.id] ? (
                  <img src={captures[s.id]} alt={s.label} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-muted flex items-center justify-center text-[10px] text-muted-foreground">
                    {s.label}
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>

        <DialogFooter className="flex-row justify-between sm:justify-between">
          <Button variant="outline" onClick={handleClose} disabled={isProcessing}>
            <X className="h-4 w-4 mr-1" /> Cancel
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={handleReset} disabled={isProcessing}>
              Reset
            </Button>
            <Button
              onClick={handleComplete}
              disabled={Object.keys(captures).length === 0 || isProcessing}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4 mr-1" />
                  {allCaptured ? 'Process All Photos' : `Process ${Object.keys(captures).length} Photo${Object.keys(captures).length > 1 ? 's' : ''}`}
                </>
              )}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
