
import React, { useState, useRef, useEffect } from 'react';
import { useHardwareShutter } from '@/shared/hooks/useHardwareShutter';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Camera, Upload, RotateCcw, CheckCircle, Microscope } from 'lucide-react';
import { motion } from 'framer-motion';
import { useImageUpload } from '@/hooks/useImageUpload';

import { useMobileDetection } from '@/hooks/useMobileDetection';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
  };
}

interface MedicalHairScanInterfaceProps {
  onSuccess: (scanId: string, imageUrl: string) => void;
  patient: Patient;
  isProcessing: boolean;
}

export const MedicalHairScanInterface = ({ 
  onSuccess, 
  patient, 
  isProcessing 
}: MedicalHairScanInterfaceProps) => {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const { toast } = useToast();
  const { uploadImageForScan, isProcessing: uploading } = useImageUpload();
  const { isMobile } = useMobileDetection();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const isCompact = isMobile;

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 1280, height: 720 }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
      }
    } catch (error) {
      toast({
        title: "Camera Error",
        description: "Unable to access camera. Please check permissions.",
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
      const response = await fetch(capturedImage);
      const blob = await response.blob();
      const file = new File([blob], 'hair-scan.jpg', { type: 'image/jpeg' });
      
      const result = await uploadImageForScan(file, 'hair', 'Medical Hair Analysis');
      if (result.success && result.scanId && result.imageUrl) {
        onSuccess(result.scanId, result.imageUrl);
      }
      
    } catch (error) {
      toast({
        title: "Upload Error",
        description: "Failed to process image. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className={isCompact ? "relative w-full" : "relative w-full max-w-4xl mx-auto"}>
      <div className={isCompact ? "bg-white rounded-lg shadow-lg overflow-hidden" : "bg-white rounded-2xl shadow-lg overflow-hidden"}>
        {/* Patient Info Header */}
        <div className={isCompact ? "bg-amber-50 p-2 border-b" : "bg-amber-50 p-4 border-b"}>
          <div className={isCompact ? "flex items-center space-x-2" : "flex items-center space-x-3"}>
            <Microscope className={isCompact ? "w-4 h-4 text-amber-600" : "w-5 h-5 text-amber-600"} />
            <div>
              <h3 className={isCompact ? "text-sm font-semibold text-amber-800" : "font-semibold text-amber-800"}>
                {isCompact ? "Hair Analysis" : `Hair Analysis for ${patient.patient.full_name}`}
              </h3>
              {!isCompact && <p className="text-sm text-amber-600">Professional trichological assessment</p>}
            </div>
          </div>
        </div>

        {/* Camera/Image Area */}
        <div className={isCompact ? "relative aspect-[3/4] bg-black" : "relative aspect-[4/3] bg-black"}>
          {!capturedImage ? (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              
              {/* Hair Focus Area */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative">
                  <motion.div
                    className={isCompact ? "w-48 h-48 border-2 border-amber-400 rounded-lg" : "w-72 h-72 border-2 border-amber-400 rounded-lg"}
                    animate={{ 
                      boxShadow: [
                        '0 0 0 2px rgba(245, 158, 11, 0.3)',
                        '0 0 20px 4px rgba(245, 158, 11, 0.5)',
                        '0 0 0 2px rgba(245, 158, 11, 0.3)'
                      ]
                    }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center">
                      <motion.div
                        animate={{ opacity: [0.3, 0.8, 0.3] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="text-amber-400 text-center"
                      >
                        <div className={isCompact ? "w-6 h-0.5 bg-amber-400 mx-auto mb-1" : "w-8 h-0.5 bg-amber-400 mx-auto mb-1"} />
                        <div className={isCompact ? "w-0.5 h-6 bg-amber-400 mx-auto" : "w-0.5 h-8 bg-amber-400 mx-auto"} />
                      </motion.div>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Guidance Text */}
              <div className={isCompact ? "absolute top-2 left-0 right-0 px-2" : "absolute top-4 left-0 right-0 px-4"}>
                <div className={isCompact ? "bg-black/80 backdrop-blur-lg rounded-lg p-2 mx-auto max-w-xs text-center" : "bg-black/80 backdrop-blur-lg rounded-lg p-3 mx-auto max-w-sm text-center"}>
                  <p className={isCompact ? "text-white text-xs font-medium" : "text-white text-sm font-medium"}>
                    {isCompact ? "Position scalp in frame" : "Position scalp area in frame"}
                  </p>
                  {!isCompact && <p className="text-amber-300 text-xs mt-1">Show crown, parting, or problem areas clearly</p>}
                </div>
              </div>
            </>
          ) : (
            <img
              src={capturedImage}
              alt="Captured hair"
              className="w-full h-full object-cover"
            />
          )}
          
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {/* Controls */}
        <div className={isCompact ? "p-3 bg-gray-50" : "p-6 bg-gray-50"}>
          {!capturedImage ? (
            <div className={isCompact ? "flex justify-center space-x-2" : "flex justify-center space-x-4"}>
              <Button
                onClick={capturePhoto}
                disabled={isCapturing}
                size={isCompact ? "sm" : "lg"}
                className="bg-amber-600 hover:bg-amber-700"
              >
                <Camera className={isCompact ? "w-4 h-4 mr-1" : "w-5 h-5 mr-2"} />
                {isCapturing ? (isCompact ? 'Capturing...' : 'Capturing...') : (isCompact ? 'Capture' : 'Capture Hair')}
              </Button>
              
              <label className="cursor-pointer">
                <Button variant="outline" size={isCompact ? "sm" : "lg"} asChild>
                  <span>
                    <Upload className={isCompact ? "w-4 h-4 mr-1" : "w-5 h-5 mr-2"} />
                    {isCompact ? 'Upload' : 'Upload Image'}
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
            <div className={isCompact ? "flex justify-center space-x-2" : "flex justify-center space-x-4"}>
              <Button
                onClick={retakePhoto}
                variant="outline"
                size={isCompact ? "sm" : "lg"}
              >
                <RotateCcw className={isCompact ? "w-4 h-4 mr-1" : "w-5 h-5 mr-2"} />
                Retake
              </Button>
              
              <Button
                onClick={processImage}
                disabled={isProcessing || uploading}
                size={isCompact ? "sm" : "lg"}
                className="bg-amber-600 hover:bg-amber-700"
              >
                <CheckCircle className={isCompact ? "w-4 h-4 mr-1" : "w-5 h-5 mr-2"} />
                {isProcessing || uploading ? (isCompact ? 'Processing...' : 'Processing...') : (isCompact ? 'Analyze' : 'Analyze Hair')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
