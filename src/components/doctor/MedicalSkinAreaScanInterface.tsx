
import React, { useState, useRef, useEffect } from 'react';
import { useHardwareShutter } from '@/shared/hooks/useHardwareShutter';

import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Camera, Upload, RotateCcw, CheckCircle, Scan } from 'lucide-react';
import { motion } from 'framer-motion';
import { useImageUpload } from '@/hooks/useImageUpload';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
  };
}

interface MedicalSkinAreaScanInterfaceProps {
  onSuccess: (scanId: string, imageUrl: string) => void;
  patient: Patient;
  isProcessing: boolean;
}

export const MedicalSkinAreaScanInterface = ({ 
  onSuccess, 
  patient, 
  isProcessing 
}: MedicalSkinAreaScanInterfaceProps) => {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const { toast } = useToast();
  const { uploadImageForScan, isProcessing: uploading } = useImageUpload();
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
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: 1280, height: 720 }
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
      const file = new File([blob], 'skin-area-scan.jpg', { type: 'image/jpeg' });
      
      const result = await uploadImageForScan(file, 'skin', 'Medical Skin Area Analysis');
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
    <div className="relative w-full max-w-4xl mx-auto">
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden">
        {/* Patient Info Header */}
        <div className="bg-blue-50 p-4 border-b">
          <div className="flex items-center space-x-3">
            <Scan className="w-5 h-5 text-blue-600" />
            <div>
              <h3 className="font-semibold text-blue-800">
                Skin Area Analysis for {patient.patient.full_name}
              </h3>
              <p className="text-sm text-blue-600">Body skin condition assessment</p>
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
                className="w-full h-full object-cover"
              />
              
              {/* Skin Area Focus */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="relative">
                  <motion.div
                    className="w-80 h-60 border-2 border-blue-400 rounded-lg"
                    animate={{ 
                      boxShadow: [
                        '0 0 0 2px rgba(59, 130, 246, 0.3)',
                        '0 0 20px 4px rgba(59, 130, 246, 0.5)',
                        '0 0 0 2px rgba(59, 130, 246, 0.3)'
                      ]
                    }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    {/* Corner markers */}
                    <div className="absolute top-0 left-0 w-8 h-8 border-l-4 border-t-4 border-blue-400 rounded-tl-lg" />
                    <div className="absolute top-0 right-0 w-8 h-8 border-r-4 border-t-4 border-blue-400 rounded-tr-lg" />
                    <div className="absolute bottom-0 left-0 w-8 h-8 border-l-4 border-b-4 border-blue-400 rounded-bl-lg" />
                    <div className="absolute bottom-0 right-0 w-8 h-8 border-r-4 border-b-4 border-blue-400 rounded-br-lg" />
                    
                    <div className="absolute inset-0 flex items-center justify-center">
                      <motion.div
                        animate={{ opacity: [0.3, 0.8, 0.3] }}
                        transition={{ duration: 2, repeat: Infinity }}
                        className="text-blue-400 text-center"
                      >
                        <div className="w-8 h-0.5 bg-blue-400 mx-auto mb-1" />
                        <div className="w-0.5 h-8 bg-blue-400 mx-auto" />
                      </motion.div>
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* Guidance Text */}
              <div className="absolute top-4 left-0 right-0 px-4">
                <div className="bg-black/80 backdrop-blur-lg rounded-lg p-3 mx-auto max-w-sm text-center">
                  <p className="text-white text-sm font-medium">Position skin area in frame</p>
                  <p className="text-blue-300 text-xs mt-1">Ensure clear view of the area to be analyzed</p>
                </div>
              </div>
            </>
          ) : (
            <img
              src={capturedImage}
              alt="Captured skin area"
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
                className="bg-blue-600 hover:bg-blue-700"
              >
                <Camera className="w-5 h-5 mr-2" />
                {isCapturing ? 'Capturing...' : 'Capture Area'}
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
                disabled={isProcessing || uploading}
                size="lg"
                className="bg-blue-600 hover:bg-blue-700"
              >
                <CheckCircle className="w-5 h-5 mr-2" />
                {isProcessing || uploading ? 'Processing...' : 'Analyze Area'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
