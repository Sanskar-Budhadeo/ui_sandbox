import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Camera, RotateCcw, X, Check } from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { useNativeCamera } from '@/hooks/useNativeCamera';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { FrameAlignmentGuide } from './FrameAlignmentGuide';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (imageBase64: string) => void;
  title?: string;
  description?: string;
}

export const CameraModal: React.FC<CameraModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  title = "Take a Photo",
  description = "Position yourself in the frame and capture a clear photo"
}) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const { capturePhoto } = useNativeCamera();

  const isNative = Capacitor.isNativePlatform();

  // Start camera stream for web
  const startCamera = useCallback(async () => {
    if (isNative || stream) return; // Don't restart if already have stream
    
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 }
        },
        audio: false
      });
      
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        // Wait for loadedmetadata before playing
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(console.error);
        };
      }
    } catch (error) {
      console.error('Camera access failed:', error);
      toast.error("Failed to access camera. Please check permissions.");
    }
  }, [isNative, stream]);

  // Stop camera stream
  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, [stream]);

  // Handle modal open/close
  useEffect(() => {
    if (isOpen && !capturedImage) {
      startCamera();
    } else if (!isOpen) {
      stopCamera();
      setCapturedImage(null);
      setCountdown(null);
    }

    return () => {
      if (!isOpen) {
        stopCamera();
      }
    };
  }, [isOpen, capturedImage]); // Removed startCamera and stopCamera from deps to prevent loops

  // Capture photo
  const handleCapture = async () => {
    setIsCapturing(true);
    
    try {
      if (isNative) {
        // Native camera
        const photoUri = await capturePhoto(95);
        if (photoUri) {
          setCapturedImage(photoUri);
        }
      } else {
        // Web camera with countdown
        if (!videoRef.current) {
          throw new Error('Camera not ready');
        }

        // Countdown
        for (let i = 3; i > 0; i--) {
          setCountdown(i);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        setCountdown(null);

        // Capture frame
        const canvas = document.createElement('canvas');
        const video = videoRef.current;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas context not available');
        }
        
        ctx.drawImage(video, 0, 0);
        
        // Convert to base64 with data URL prefix
        const base64Image = canvas.toDataURL('image/jpeg', 0.95);
        setCapturedImage(base64Image);
      }
    } catch (error) {
      console.error('Capture failed:', error);
      toast.error("Failed to capture photo. Please try again.");
    } finally {
      setIsCapturing(false);
    }
  };

  // Confirm capture
  const handleConfirm = () => {
    if (capturedImage) {
      onCapture(capturedImage);
      onClose();
    }
  };

  // Retake photo
  const handleRetake = () => {
    setCapturedImage(null);
    setCountdown(null);
    // Camera should already be running, no need to restart
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md mx-auto">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="text-heading-md">{title}</DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-6 w-6 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-body-sm text-muted-foreground">{description}</p>
        </DialogHeader>

        <div className="space-y-4">
          {/* Camera Preview / Captured Image */}
          <div className="relative aspect-square bg-muted rounded-lg overflow-hidden">
            {capturedImage ? (
              // Show captured image
              <img
                src={capturedImage}
                alt="Captured"
                className="w-full h-full object-cover"
              />
            ) : (
              // Show camera preview or native placeholder
              <>
                {!isNative && (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                    style={{ transform: 'scaleX(-1)' }} // Mirror effect for better UX
                  />
                )}
                {isNative && (
                  <div className="w-full h-full flex items-center justify-center bg-muted">
                    <Camera className="h-12 w-12 text-muted-foreground" />
                  </div>
                )}

                {/* Frame alignment guide — helps center the label, turns green when aligned */}
                <FrameAlignmentGuide
                  videoRef={videoRef}
                  active={!isNative && !capturedImage && countdown === null}
                  hint="Center the label inside the frame"
                />
              </>
            )}

            {/* Countdown Overlay */}
            <AnimatePresence>
              {countdown && (
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  className="absolute inset-0 flex items-center justify-center bg-black/50"
                >
                  <motion.div
                    key={countdown}
                    initial={{ scale: 1.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="text-6xl font-bold text-white"
                  >
                    {countdown}
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Tips */}
          <div className="bg-primary/5 rounded-lg p-3">
            <h4 className="text-label-md font-medium mb-2">Tips for best results:</h4>
            <ul className="text-label-sm text-muted-foreground space-y-1">
              <li>• Ensure good lighting</li>
              <li>• Remove makeup if possible</li>
              <li>• Look directly at the camera</li>
              <li>• Keep your face centered</li>
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            {!capturedImage ? (
              <Button
                onClick={handleCapture}
                disabled={isCapturing || countdown !== null}
                className="flex-1"
                size="lg"
              >
                {isCapturing ? (
                  <>
                    <Camera className="h-4 w-4 mr-2 animate-pulse" />
                    {countdown ? `${countdown}` : 'Capturing...'}
                  </>
                ) : (
                  <>
                    <Camera className="h-4 w-4 mr-2" />
                    Capture Photo
                  </>
                )}
              </Button>
            ) : (
              <>
                <Button
                  onClick={handleRetake}
                  variant="outline"
                  className="flex-1"
                >
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Retake
                </Button>
                <Button
                  onClick={handleConfirm}
                  className="flex-1"
                >
                  <Check className="h-4 w-4 mr-2" />
                  Use Photo
                </Button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};