
import React, { useState, useRef, useCallback } from 'react';
import Webcam from 'react-webcam';
import { Camera, RefreshCw, Upload, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useImageUpload } from '@/hooks/useImageUpload';
import { useToast } from '@/components/ui/use-toast';
import { ProductCategory } from '@/components/reports/types';
import { CategoryFrameGuide } from '@/components/camera/CategoryFrameGuide';
import { motion, AnimatePresence } from 'framer-motion';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    medical_conditions?: string[];
    allergies?: string[];
  };
  consent_given: boolean;
  created_at: string;
}

interface DoctorCameraInterfaceProps {
  onSuccess: (scanId: string, imageUrl: string) => void;
  category: ProductCategory;
  patient: Patient;
  isProcessing: boolean;
}

export const DoctorCameraInterface = ({ 
  onSuccess, 
  category, 
  patient, 
  isProcessing 
}: DoctorCameraInterfaceProps) => {
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [isUploading, setIsUploading] = useState(false);
  
  const { uploadImageForScan } = useImageUpload();
  const { toast } = useToast();

  const videoConstraints = {
    width: 1280,
    height: 720,
    facingMode: facingMode
  };

  const capturePhoto = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      setCapturedImage(imageSrc);
    }
  }, []);

  const retryCapture = () => {
    setCapturedImage(null);
  };

  const switchCamera = () => {
    setFacingMode(prev => prev === "user" ? "environment" : "user");
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setCapturedImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const processDoctorScan = async () => {
    if (!capturedImage) return;

    setIsUploading(true);
    try {
      const productName = `${category} analysis for ${patient.patient.full_name}`;
      const result = await uploadImageForScan(
        capturedImage, 
        category, 
        productName
      );
      
      if (result.success && result.scanId && result.imageUrl) {
        onSuccess(result.scanId, result.imageUrl);
      } else {
        throw new Error(result.error || 'Failed to process scan');
      }
    } catch (error) {
      console.error('Error processing doctor scan:', error);
      toast({
        title: "❌ Upload failed",
        description: error instanceof Error ? error.message : "Failed to process scan. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const getCategoryColor = () => {
    switch (category) {
      case "medicine": return "#8B5CF6";
      case "cosmetic": return "#3B82F6";
      case "skin": return "#10B981";
      case "hair": return "#F59E0B";
      default: return "#6B7280";
    }
  };

  const getGuidanceText = () => {
    if (isProcessing) return `Processing ${category} analysis...`;
    if (isUploading) return "Uploading scan...";
    
    switch (category) {
      case 'skin': return "Position the patient's skin area in the circular frame";
      case 'hair': return "Position the patient's hair/scalp in the frame";
      case 'medicine': return "Position the medication clearly in the frame";
      case 'cosmetic': return "Position the cosmetic product clearly in the frame";
      default: return "Position the item clearly in the frame";
    }
  };

  return (
    <div className="relative min-h-screen bg-black">
      <Card className="h-screen rounded-none border-0">
        <CardContent className="p-0 h-full relative">
          <AnimatePresence mode="wait">
            {!capturedImage ? (
              <motion.div
                key="camera"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="relative h-full"
              >
                <Webcam
                  ref={webcamRef}
                  audio={false}
                  screenshotFormat="image/jpeg"
                  videoConstraints={videoConstraints}
                  className="w-full h-full object-cover"
                  mirrored={false}
                />
                
                <CategoryFrameGuide category={category} isActive={true} />
                
                {/* Guidance Text */}
                <div className="absolute top-8 left-0 right-0 flex justify-center z-20">
                  <div className="bg-black/70 backdrop-blur-lg px-6 py-3 rounded-full border border-white/10">
                    <p className="text-white/90 font-medium text-center">
                      {getGuidanceText()}
                    </p>
                  </div>
                </div>

                {/* Patient Info */}
                <div className="absolute top-20 left-4 z-20">
                  <div className="bg-black/70 backdrop-blur-lg px-4 py-2 rounded-lg border border-white/10">
                    <p className="text-white/90 text-sm font-medium">
                      Patient: {patient.patient.full_name}
                    </p>
                  </div>
                </div>

                {/* Camera Controls */}
                <div className="absolute bottom-8 left-0 right-0 flex justify-center items-center space-x-6 z-20">
                  <Button
                    variant="outline"
                    size="icon"
                    className="w-12 h-12 rounded-full bg-black/40 border-white/30"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="w-6 h-6 text-white" />
                  </Button>

                  <Button aria-label="Capture"
                    variant="outline"
                    size="icon"
                    className="w-16 h-16 rounded-full bg-white/90 border-4"
                    style={{ borderColor: getCategoryColor() }}
                    onClick={capturePhoto}
                  >
                    <Camera className="w-8 h-8" style={{ color: getCategoryColor() }} />
                  </Button>

                  <Button aria-label="Refresh"
                    variant="outline"
                    size="icon"
                    className="w-12 h-12 rounded-full bg-black/40 border-white/30"
                    onClick={switchCamera}
                  >
                    <RefreshCw className="w-6 h-6 text-white" />
                  </Button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </motion.div>
            ) : (
              <motion.div
                key="preview"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="relative h-full"
              >
                <img
                  src={capturedImage}
                  alt="Captured scan"
                  className="w-full h-full object-cover"
                />
                
                <CategoryFrameGuide category={category} isActive={false} />

                {/* Processing Overlay */}
                {(isProcessing || isUploading) && (
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-30">
                    <div className="bg-white/90 backdrop-blur-lg px-8 py-6 rounded-2xl text-center">
                      <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" style={{ color: getCategoryColor() }} />
                      <p className="font-medium text-gray-900">
                        {isUploading ? 'Uploading scan...' : `Processing ${category} analysis...`}
                      </p>
                      <p className="text-sm text-gray-600 mt-1">
                        Patient: {patient.patient.full_name}
                      </p>
                    </div>
                  </div>
                )}

                {/* Preview Controls */}
                {!isProcessing && !isUploading && (
                  <div className="absolute bottom-8 left-0 right-0 flex justify-center items-center space-x-6 z-20">
                    <Button
                      variant="outline"
                      size="lg"
                      className="bg-black/40 border-white/30 text-white hover:bg-black/60"
                      onClick={retryCapture}
                    >
                      <RefreshCw className="w-5 h-5 mr-2" />
                      Retake
                    </Button>

                    <Button
                      size="lg"
                      className="px-8"
                      style={{ backgroundColor: getCategoryColor() }}
                      onClick={processDoctorScan}
                    >
                      <Camera className="w-5 h-5 mr-2" />
                      Analyze {category}
                    </Button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </CardContent>
      </Card>
    </div>
  );
};
