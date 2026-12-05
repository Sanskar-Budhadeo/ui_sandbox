import React, { useState, useEffect, useRef } from 'react';
import { Camera, X, Info, CheckCircle2, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { EnhancedCard, EnhancedCardContent, EnhancedCardHeader, EnhancedCardTitle, EnhancedCardDescription } from '@/components/ui/enhanced-card';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { NativeCameraInterface } from '@/components/mobile/NativeCameraInterface';

interface EnhancedCameraInterfaceProps {
  category: 'skin' | 'hair';
  onPhotoCapture: (photo: string) => Promise<void>;
  onCancel: () => void;
  isAnalyzing?: boolean;
}

export const EnhancedCameraInterface: React.FC<EnhancedCameraInterfaceProps> = ({
  category,
  onPhotoCapture,
  onCancel,
  isAnalyzing = false,
}) => {
  const { isMobile } = useMobileDetection();
  const [showWebcam, setShowWebcam] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [captureProgress, setCaptureProgress] = useState(0);
  const [isVideoReady, setIsVideoReady] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startWebcam = async () => {
    try {
      console.log('📷 Requesting webcam access...');
      setVideoError(null);
      setIsVideoReady(false);
      
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: 'user', 
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
      });
      
      console.log('✅ Webcam access granted, stream obtained');
      console.log('📹 Stream details:', {
        active: mediaStream.active,
        tracks: mediaStream.getTracks().length,
        videoTrack: mediaStream.getVideoTracks()[0]?.label
      });
      
      setStream(mediaStream);
      setShowWebcam(true);
    } catch (error: any) {
      console.error('❌ Failed to start webcam:', error);
      const errorMessage = error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError'
        ? "Camera permission was denied. Please enable it in your browser settings."
        : error?.name === 'NotFoundError'
        ? "No camera device found."
        : "Unable to access camera. Please check permissions.";
      
      setVideoError(errorMessage);
      alert(errorMessage);
    }
  };

  const stopWebcam = () => {
    if (stream) {
      console.log('🛑 Stopping webcam stream');
      stream.getTracks().forEach((track) => {
        track.stop();
        console.log('✅ Track stopped:', track.label);
      });
      setStream(null);
    }
    setShowWebcam(false);
    setIsVideoReady(false);
    setVideoError(null);
  };

  const capturePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    // Capture animation
    setCaptureProgress(0);
    const interval = setInterval(() => {
      setCaptureProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 20;
      });
    }, 50);

    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0);
      const photoDataUrl = canvas.toDataURL('image/jpeg', 0.95);
      stopWebcam();
      setPreviewPhoto(photoDataUrl);
    }
  };

  useEffect(() => {
    if (stream && videoRef.current) {
      const video = videoRef.current;
      console.log('🎥 Setting up video element with stream');
      
      // Set up event listeners before assigning the stream
      const handleLoadedMetadata = () => {
        console.log('✅ Video metadata loaded', {
          videoWidth: video.videoWidth,
          videoHeight: video.videoHeight,
          readyState: video.readyState
        });
      };
      
      const handleCanPlay = () => {
        console.log('✅ Video can play');
        setIsVideoReady(true);
        setVideoError(null);
      };
      
      const handleError = (e: Event) => {
        console.error('❌ Video element error:', e);
        setVideoError('Failed to load video stream');
        setIsVideoReady(false);
      };
      
      video.addEventListener('loadedmetadata', handleLoadedMetadata);
      video.addEventListener('canplay', handleCanPlay);
      video.addEventListener('error', handleError);
      
      // Set video properties
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      
      // Explicitly start playing the video
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            console.log('✅ Video playback started successfully');
            setIsVideoReady(true);
          })
          .catch((error) => {
            console.error('❌ Error playing video:', error);
            setVideoError('Failed to start video playback');
            setIsVideoReady(false);
          });
      }
      
      // Cleanup
      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMetadata);
        video.removeEventListener('canplay', handleCanPlay);
        video.removeEventListener('error', handleError);
      };
    }
  }, [stream]);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  const categoryConfig = {
    skin: {
      title: 'Skin Assessment Photo',
      description: 'Take a clear, well-lit photo of your face',
      color: 'skin',
      tips: [
        'Ensure good lighting from the front',
        'Remove glasses and accessories',
        'Use a neutral expression',
        'Fill the frame with your face',
      ],
    },
    hair: {
      title: 'Hair Assessment Photo',
      description: 'Capture a clear photo of your hair and scalp',
      color: 'hair',
      tips: [
        'Use natural lighting when possible',
        'Show your scalp clearly',
        'Capture from multiple angles if needed',
        'Ensure hair is dry and unstyled',
      ],
    },
  };

  const config = categoryConfig[category];

  if (isMobile) {
    return (
      <EnhancedCard variant="elevated">
        <EnhancedCardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-category-{category}" />
              <EnhancedCardTitle>{config.title}</EnhancedCardTitle>
            </div>
            <EnhancedButton variant="ghost" size="icon" onClick={onCancel}>
              <X className="h-4 w-4" />
            </EnhancedButton>
          </div>
          <EnhancedCardDescription>{config.description}</EnhancedCardDescription>
        </EnhancedCardHeader>
        <EnhancedCardContent>
          <NativeCameraInterface onPhotoTaken={onPhotoCapture} category={category} />
        </EnhancedCardContent>
      </EnhancedCard>
    );
  }

  return (
    <EnhancedCard variant="elevated" className="overflow-hidden">
      <EnhancedCardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className={cn("h-5 w-5", `text-category-${category}`)} />
            <EnhancedCardTitle>{config.title}</EnhancedCardTitle>
          </div>
          <EnhancedButton variant="ghost" size="icon" onClick={() => { stopWebcam(); onCancel(); }}>
            <X className="h-4 w-4" />
          </EnhancedButton>
        </div>
        <EnhancedCardDescription>{config.description}</EnhancedCardDescription>
      </EnhancedCardHeader>

      <EnhancedCardContent className="space-y-4">
        <AnimatePresence mode="wait">
          {previewPhoto ? (
            <motion.div
              key="preview"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-4"
            >
              <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-border shadow-inner">
                <img
                  src={previewPhoto}
                  alt="Captured preview"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-md text-white px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 shadow-sm">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Photo Captured
                </div>
              </div>

              <div className="flex gap-3">
                <EnhancedButton
                  onClick={() => {
                    setPreviewPhoto(null);
                    startWebcam();
                  }}
                  variant="outline"
                  size="lg"
                  disabled={isAnalyzing}
                  className="flex-1"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Retake Photo
                </EnhancedButton>
                <EnhancedButton
                  onClick={async () => {
                    if (previewPhoto) {
                      await onPhotoCapture(previewPhoto);
                    }
                  }}
                  disabled={isAnalyzing}
                  size="lg"
                  className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Analyze Photo
                    </>
                  )}
                </EnhancedButton>
              </div>
            </motion.div>
          ) : !showWebcam ? (
            <motion.div
              key="start"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className={cn(
                "relative aspect-video rounded-xl overflow-hidden",
                "bg-gradient-to-br from-muted/50 to-muted",
                "border-2 border-dashed border-border",
                "flex items-center justify-center"
              )}>
                <div className="text-center space-y-3">
                  <div className={cn(
                    "mx-auto w-16 h-16 rounded-full flex items-center justify-center",
                    `bg-category-${category}-light`
                  )}>
                    <Camera className={cn("h-8 w-8", `text-category-${category}`)} />
                  </div>
                  <p className="text-sm text-muted-foreground">Click below to start your camera</p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Info className="h-4 w-4 text-primary" />
                  <span>Photography Tips</span>
                </div>
                <ul className="space-y-2">
                  {config.tips.map((tip, index) => (
                    <motion.li
                      key={index}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="flex items-start gap-2 text-sm text-muted-foreground"
                    >
                      <CheckCircle2 className={cn("h-4 w-4 mt-0.5 flex-shrink-0", `text-category-${category}`)} />
                      <span>{tip}</span>
                    </motion.li>
                  ))}
                </ul>
              </div>

              <EnhancedButton
                onClick={startWebcam}
                disabled={isAnalyzing}
                size="lg"
                className="w-full"
              >
                <Camera className="h-5 w-5 mr-2" />
                Start Camera
              </EnhancedButton>
            </motion.div>
          ) : (
            <motion.div
              key="capture"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-4"
            >
              <div className="relative aspect-video rounded-xl overflow-hidden bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                
                {/* Loading indicator */}
                {!isVideoReady && !videoError && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="text-center space-y-3">
                      <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent mx-auto"></div>
                      <p className="text-white text-sm font-medium">Initializing camera...</p>
                    </div>
                  </div>
                )}
                
                {/* Error indicator */}
                {videoError && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="text-center space-y-3 px-4">
                      <div className={cn(
                        "mx-auto w-12 h-12 rounded-full flex items-center justify-center",
                        "bg-destructive/20"
                      )}>
                        <X className="h-6 w-6 text-destructive" />
                      </div>
                      <p className="text-white text-sm font-medium">{videoError}</p>
                      <EnhancedButton
                        onClick={() => {
                          stopWebcam();
                          startWebcam();
                        }}
                        variant="outline"
                        size="sm"
                        className="bg-white/10 hover:bg-white/20"
                      >
                        Retry
                      </EnhancedButton>
                    </div>
                  </div>
                )}
                
                {captureProgress > 0 && captureProgress < 100 && (
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <Progress value={captureProgress} className="h-2" />
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <EnhancedButton
                  onClick={capturePhoto}
                  disabled={isAnalyzing || !isVideoReady}
                  size="lg"
                  className="flex-1"
                >
                  <Camera className="h-5 w-5 mr-2" />
                  {!isVideoReady ? 'Preparing...' : 'Capture Photo'}
                </EnhancedButton>
                <EnhancedButton
                  onClick={stopWebcam}
                  variant="outline"
                  size="lg"
                >
                  Cancel
                </EnhancedButton>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </EnhancedCardContent>
    </EnhancedCard>
  );
};
