
import React, { useState, useRef, useEffect } from 'react';
import { useHardwareShutter } from '@/shared/hooks/useHardwareShutter';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Camera, Upload, RotateCcw, CheckCircle, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useImageUpload } from '@/hooks/useImageUpload';
import { useFaceSegmentation } from '@/hooks/useFaceSegmentation';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
  };
}

interface MedicalFaceScanInterfaceProps {
  onSuccess: (scanId: string, imageUrl: string) => void;
  patient: Patient;
  isProcessing: boolean;
}

export const MedicalFaceScanInterface = ({ 
  onSuccess, 
  patient, 
  isProcessing 
}: MedicalFaceScanInterfaceProps) => {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const { toast } = useToast();
  const { uploadImageForScan, isProcessing: uploading } = useImageUpload();
  const { processImageBlob, isDetecting } = useFaceSegmentation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    try {
      // Progressive fallback constraints for better iPad compatibility
      const constraints = [
        // Ideal iPad constraints
        { video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } } },
        // Standard constraints
        { video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } },
        // Fallback constraints
        { video: { facingMode: 'user', width: 640, height: 480 } },
        // Basic constraints
        { video: { facingMode: 'user' } },
        // Last resort
        { video: true }
      ];

      let stream = null;
      let lastError = null;

      for (const constraint of constraints) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraint);
          break;
        } catch (error) {
          console.log('Camera constraint failed:', constraint, error);
          lastError = error;
          continue;
        }
      }

      if (!stream) {
        throw lastError || new Error('No camera available');
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
      }
    } catch (error) {
      console.error('Camera error:', error);
      toast({
        title: "Camera Error",
        description: "Unable to access camera. Please check permissions or try uploading an image.",
        variant: "destructive",
      });
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    setIsCapturing(true);
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const context = canvas.getContext('2d');

    if (context) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      context.drawImage(video, 0, 0);
      
      canvas.toBlob((blob) => {
        if (blob) {
          const imageUrl = URL.createObjectURL(blob);
          setCapturedImage(imageUrl);
          stopCamera();
        }
        setIsCapturing(false);
      }, 'image/jpeg', 0.9);
    }
  };

  useHardwareShutter(capturePhoto, { enabled: !capturedImage && !isCapturing });

  const retakePhoto = () => {

    setCapturedImage(null);
    startCamera();
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const imageUrl = URL.createObjectURL(file);
    setCapturedImage(imageUrl);
    stopCamera();
  };

  const processImage = async () => {
    if (!capturedImage) return;

    try {
      // Convert data URL to blob
      const response = await fetch(capturedImage);
      const blob = await response.blob();
      
      // Process face segmentation
      const faceResult = await processImageBlob(blob);
      
      // Use segmented face if detection successful, otherwise use original
      const imageToUpload = faceResult.success && faceResult.segmentedImageUrl 
        ? faceResult.segmentedImageUrl 
        : capturedImage;
      
      if (faceResult.success) {
        toast({
          title: "Face Detected",
          description: `Face detected with ${Math.round((faceResult.confidence || 0) * 100)}% confidence`,
        });
      } else {
        toast({
          title: "No Face Detected",
          description: "Using full image for analysis",
          variant: "destructive",
        });
      }
      
      // Convert final image to blob for upload
      const finalResponse = await fetch(imageToUpload);
      const finalBlob = await finalResponse.blob();
      const file = new File([finalBlob], `face-scan-${Date.now()}.jpg`, { type: 'image/jpeg' });
      
      // Upload the image
      const result = await uploadImageForScan(file, 'skin', 'Medical Face Analysis');
      
      if (result.success && result.scanId && result.imageUrl) {
        onSuccess(result.scanId, result.imageUrl);
      } else {
        toast({
          title: "Upload Failed", 
          description: result.error || "Failed to upload image",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('Error processing image:', error);
      toast({
        title: "Processing Error",
        description: "Failed to process the captured image",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="relative w-full max-w-4xl mx-auto">
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        {/* Patient Info Header */}
        <div className="bg-green-50 p-4 border-b">
          <div className="flex items-center space-x-3">
            <User className="w-5 h-5 text-green-600" />
            <div>
              <h3 className="font-semibold text-green-800">
                Facial Analysis for {patient.patient.full_name}
              </h3>
              <p className="text-sm text-green-600">Medical-grade facial skin profiling</p>
            </div>
          </div>
        </div>

        {/* Camera/Image Area */}
        <div className="relative aspect-[4/3] bg-black">
          {!capturedImage ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onClick={capturePhoto}
                className="w-full h-full object-cover cursor-pointer"
              />
              
              {/* Face Guidance Overlay */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative">
                  <motion.div
                    className="w-80 h-96 border-2 border-green-400 rounded-full"
                    animate={{ 
                      boxShadow: [
                        '0 0 0 2px rgba(34, 197, 94, 0.3)',
                        '0 0 20px 4px rgba(34, 197, 94, 0.5)',
                        '0 0 0 2px rgba(34, 197, 94, 0.3)'
                      ]
                    }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center">
                      <motion.div
                        animate={{ opacity: [0.3, 0.8, 0.3] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="text-green-400 text-center"
                      >
                        <div className="w-8 h-0.5 bg-green-400 mx-auto mb-1" />
                        <div className="w-0.5 h-8 bg-green-400 mx-auto" />
                      </motion.div>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Guidance Text */}
              <div className="absolute top-4 left-0 right-0 px-4">
                <div className="bg-black/80 backdrop-blur-lg rounded-lg p-3 mx-auto max-w-sm text-center">
                  <p className="text-white text-sm font-medium">Position face within the oval</p>
                  <p className="text-green-300 text-xs mt-1">Ensure good lighting and face the camera directly</p>
                  <p className="text-green-300 text-xs mt-1">✨ Tap anywhere to capture</p>
                </div>
              </div>
            </>
          ) : (
            <img
              src={capturedImage}
              alt="Captured face"
              className="w-full h-full object-cover"
            />
          )}
          
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Controls */}
        <div className="p-6 bg-gray-50">
          {!capturedImage ? (
            <div className="flex justify-center space-x-4">
              <Button
                onClick={capturePhoto}
                disabled={isCapturing}
                size="lg"
                className="bg-green-600 hover:bg-green-700"
              >
                <Camera className="w-5 h-5 mr-2" />
                {isCapturing ? 'Capturing...' : 'Capture Face'}
              </Button>
              
              <label className="cursor-pointer">
                <Button variant="outline" size="lg" asChild>
                  <span>
                    <Upload className="w-5 h-5 mr-2" />
                    Upload Image
                  </span>
                </Button>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          ) : (
            <div className="flex justify-center space-x-4">
              <Button
                onClick={retakePhoto}
                variant="outline"
                size="lg"
              >
                <RotateCcw className="w-5 h-5 mr-2" />
                Retake
              </Button>
              
              <Button
                onClick={processImage}
                disabled={isProcessing || uploading || isDetecting}
                size="lg"
                className="bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="w-5 h-5 mr-2" />
                {isDetecting ? 'Detecting Face...' : isProcessing || uploading ? 'Processing...' : 'Analyze Face'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
