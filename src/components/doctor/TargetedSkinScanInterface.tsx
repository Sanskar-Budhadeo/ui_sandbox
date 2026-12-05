
import React, { useState, useRef, useEffect } from 'react';
import { useHardwareShutter } from '@/shared/hooks/useHardwareShutter';

import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Camera, Upload, RotateCcw, CheckCircle, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { EnhancedBodyRegionSelector } from './EnhancedBodyRegionSelector';
import { useTargetedSkinAnalysis } from '@/hooks/useTargetedSkinAnalysis';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useImageUpload } from '@/hooks/useImageUpload';
import { ProcessingOverlay } from '@/components/camera/ProcessingOverlay';
import { CameraSwitchButton } from '@/components/camera/CameraSwitchButton';
import { resolveScanRegion } from '@/dermatoscope/lib/resolveScanRegion';
import { toScanRegionKey, toScanSubcategoryKey } from '@/dermatoscope/lib/regionToTaxonomy';


interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
  };
}

interface TargetedSkinScanInterfaceProps {
  onSuccess: (analysisId: string, analysis: any) => void;
  patient: Patient;
  sessionId?: string;
  scanId?: string;
  isKioskMode?: boolean;
  /** Region chosen upstream (dermatoscope wizard) — skips the body diagram. */
  initialRegion?: string | null;
  initialSubcategory?: string | null;
  /** Selected scan type, used by "Auto" to derive the region. */
  scanType?: string | null;
  /** Appointment reason / service / notes, used by "Auto" keyword inference. */
  regionContextText?: string | null;
}

export const TargetedSkinScanInterface = ({ 
  onSuccess, 
  patient,
  sessionId,
  scanId,
  isKioskMode = false,
  initialRegion,
  initialSubcategory,
  scanType,
  regionContextText
}: TargetedSkinScanInterfaceProps) => {
  const autoResolved = React.useMemo(
    () =>
      resolveScanRegion({
        region: initialRegion,
        subcategory: initialSubcategory,
        scanType,
        contextText: regionContextText,
      }),
    [initialRegion, initialSubcategory, scanType, regionContextText]
  );

  const [selectedRegion, setSelectedRegion] = useState<string | null>(autoResolved.region);

  // Taxonomy keys drive the layered DB prompts (ORGAN + SCAN) and the
  // region-specific report schema in the analyze-targeted-skin function.
  const taxonomyKeys = React.useMemo(
    () => ({
      regionKey: toScanRegionKey(selectedRegion ?? initialRegion),
      subcategoryKey: toScanSubcategoryKey(initialSubcategory) ?? undefined,
    }),
    [selectedRegion, initialRegion, initialSubcategory]
  );

  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  
  const { toast } = useToast();
  const { user, doctorProfile } = useDoctorAuth();
  const { analyzeTargetedSkin, isAnalyzing } = useTargetedSkinAnalysis();
  const { uploadImageForScan } = useImageUpload();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const isProcessingRef = useRef(false);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (selectedRegion) {
      startCamera();
    }
    return () => {
      stopCamera();
    };
  }, [selectedRegion]);

  const startCamera = async (requestedFacingMode = facingMode) => {
    try {
      setCameraReady(false);
      
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: requestedFacingMode, width: 1280, height: 720 }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        videoRef.current.onloadedmetadata = () => setCameraReady(true);
      }
    } catch (error) {
      console.error('Camera error:', error);
      toast({
        title: "Camera Error",
        description: "Unable to access camera. Please check permissions.",
        variant: "destructive",
      });
    }
  };

  const handleCameraSwitch = async () => {
    try {
      const newFacingMode = facingMode === "user" ? "environment" : "user";
      stopCamera();
      await new Promise(resolve => setTimeout(resolve, 500));
      setFacingMode(newFacingMode);
      await startCamera(newFacingMode);
      toast({
        title: "Camera Switched",
        description: `Switched to ${newFacingMode === "user" ? "front" : "back"} camera`,
      });
    } catch (error) {
      console.error('Camera switch failed:', error);
      toast({
        title: "Camera Switch Failed",
        description: "Could not switch camera. Please try again.",
        variant: "destructive",
      });
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current || !selectedRegion || !cameraReady) return;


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

  useHardwareShutter(capturePhoto, { enabled: cameraReady && !capturedImage && !isCapturing });

  const retakePhoto = () => {

    setCapturedImage(null);
    startCamera();
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedRegion) return;

    const imageUrl = URL.createObjectURL(file);
    setCapturedImage(imageUrl);
    stopCamera();
  };

  const processImage = async () => {
    if (!capturedImage || !selectedRegion || !user) {
      toast({
        title: "Missing Information",
        description: "Doctor authentication or image data missing",
        variant: "destructive",
      });
      return;
    }

    // Guard against double-submission (two Analyze buttons / double-tap)
    if (isProcessingRef.current || isAnalyzing) {
      console.warn('processImage ignored: already processing');
      return;
    }
    isProcessingRef.current = true;
    setIsProcessing(true);

    try {
      console.log(`Starting enhanced targeted ${selectedRegion} analysis for patient: ${patient.patient.id}`, isKioskMode ? '(KIOSK MODE)' : '');
      
      // Set up session storage for doctor scan context
      sessionStorage.setItem('currentPatientId', patient.patient.id);
      sessionStorage.setItem('doctorId', user.id);
      if (sessionId) {
        sessionStorage.setItem('currentSessionId', sessionId);
      }
      
      // Convert image to File and upload it
      const response = await fetch(capturedImage);
      const blob = await response.blob();
      const file = new File([blob], `enhanced-${selectedRegion}-scan.jpg`, { type: 'image/jpeg' });
      
      // Upload image and create scan record
      const uploadResult = await uploadImageForScan(
        file, 
        'skin', 
        `Enhanced Targeted ${selectedRegion} Analysis`
      );
      
      if (!uploadResult.success || !uploadResult.scanId || !uploadResult.imageUrl) {
        throw new Error(uploadResult.error || 'Failed to upload image');
      }
      
      console.log(`Image uploaded successfully. Scan ID: ${uploadResult.scanId}`);
      
      const clinicId = doctorProfile?.clinic_id || (patient?.patient as any)?.clinic_id || sessionStorage.getItem('clinicId') || undefined;
      const targetPatientId = patient.patient.id;

      // KIOSK MODE: Fire-and-forget analysis, immediately show Thank You screen
      if (isKioskMode) {
        console.log('🚀 Kiosk mode: Triggering background analysis and proceeding immediately');

        // Fire background analysis (don't await). Send the uploaded public URL,
        // NOT base64 — a large base64 payload fails the fetch before reaching the edge function.
        analyzeTargetedSkin({
          imageUrl: uploadResult.imageUrl,
          region: selectedRegion,
          patientId: targetPatientId,
          doctorId: user.id,
          clinicId,
          sessionId,
          scanId: uploadResult.scanId,
          ...taxonomyKeys
        }).then(result => {
          console.log('✅ Background targeted analysis completed:', result?.analysisId);
        }).catch(err => {
          console.error('❌ Background targeted analysis error:', err);
        });

        // Immediately return to Thank You screen
        toast({
          title: "📤 Image Uploaded",
          description: "Your scan is being processed. Please wait for the doctor.",
        });

        onSuccess(uploadResult.scanId, {
          pending: true,
          analysisType: 'targeted_skin',
          type: 'targeted',
          message: 'Analysis processing in background'
        });

        isProcessingRef.current = false;
        setIsProcessing(false);
        return;
      }

      // DOCTOR MODE: Wait for analysis to complete. Send the uploaded public URL.
      try {
        const result = await analyzeTargetedSkin({
          imageUrl: uploadResult.imageUrl,
          region: selectedRegion,
          patientId: targetPatientId,
          doctorId: user.id,
          clinicId,
          sessionId,
          scanId: uploadResult.scanId,
          ...taxonomyKeys
        });

        if (result.success && result.analysisId && result.analysis) {
          toast({
            title: "✅ Enhanced Analysis Complete",
            description: `Advanced ${selectedRegion} analysis with anomaly detection completed`,
          });
          onSuccess(result.analysisId, result.analysis);
        }
      } finally {
        isProcessingRef.current = false;
        setIsProcessing(false);
      }

    } catch (error) {
      console.error('Enhanced targeted skin analysis error:', error);
      toast({
        title: "Analysis Error",
        description: error instanceof Error ? error.message : "Failed to process image. Please try again.",
        variant: "destructive",
      });
      isProcessingRef.current = false;
      setIsProcessing(false);
    }
  };

  if (!selectedRegion) {
    return (
      <div className="w-full">
        <EnhancedBodyRegionSelector
          selectedRegion={selectedRegion}
          onRegionSelect={setSelectedRegion}
        />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black flex flex-col pt-12">
      <ProcessingOverlay
        isVisible={isAnalyzing}
        category="skin"
        stage={isAnalyzing ? 'analyzing' : 'uploading'}
        message={isAnalyzing ? `Analyzing ${selectedRegion}...` : 'Processing...'}
      />
      
      {/* Camera Area - Full Screen */}
      <div className="flex-1 relative">
        {!capturedImage ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onClick={capturePhoto}
            className="absolute inset-0 w-full h-full object-cover cursor-pointer"
          />
        ) : (
          <img
            src={capturedImage}
            alt={`Captured ${selectedRegion}`}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        
        {/* Top Bar - Compact Header */}
        <div className="absolute top-0 left-0 right-0 p-2 bg-gradient-to-b from-black/80 to-transparent z-20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedRegion(null)}
                className="text-white hover:bg-white/10 p-1"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <span className="text-white text-sm font-medium">
                Targeted {selectedRegion?.charAt(0).toUpperCase() + selectedRegion?.slice(1)} Analysis
              </span>
            </div>
            <div className="flex items-center gap-2">
              {!capturedImage && (
                <CameraSwitchButton
                  onClick={handleCameraSwitch}
                  disabled={false}
                  category="skin"
                  facingMode={facingMode}
                />
              )}
            </div>
          </div>
        </div>

        {/* Focus Area Overlay */}
        {!capturedImage && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
            <div className="relative">
              <motion.div
                className="w-80 h-60 border-2 border-category-skin rounded-lg"
                animate={{ 
                  boxShadow: [
                    '0 0 0 2px hsl(var(--category-skin) / 0.3)',
                    '0 0 20px 4px hsl(var(--category-skin) / 0.5)',
                    '0 0 0 2px hsl(var(--category-skin) / 0.3)'
                  ]
                }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <div className="absolute top-0 left-0 w-8 h-8 border-l-4 border-t-4 border-category-skin rounded-tl-lg" />
                <div className="absolute top-0 right-0 w-8 h-8 border-r-4 border-t-4 border-category-skin rounded-tr-lg" />
                <div className="absolute bottom-0 left-0 w-8 h-8 border-l-4 border-b-4 border-category-skin rounded-bl-lg" />
                <div className="absolute bottom-0 right-0 w-8 h-8 border-r-4 border-b-4 border-category-skin rounded-br-lg" />
              </motion.div>
            </div>
          </div>
        )}
        
        {/* Instructions */}
        <div className="absolute bottom-40 md:bottom-24 left-2 right-2 z-20">
          <div className="bg-black/60 backdrop-blur-sm rounded px-2 py-1 text-white">
            {!capturedImage ? (
              <>
                <p className="text-xs text-center">Position {selectedRegion} clearly in the focus area</p>
                <p className="text-xs text-center text-category-skin mt-1">Tap anywhere on screen to capture</p>
              </>
            ) : (
              <p className="text-xs text-center">Image captured - ready for analysis</p>
            )}
          </div>
        </div>
        
        {/* Bottom Controls */}
        <div className="absolute bottom-4 left-0 right-0 z-20">
          <div className="flex justify-center gap-4 px-4">
            {!capturedImage ? (
              <>
                <Button
                  onClick={capturePhoto}
                  disabled={isCapturing || !cameraReady}
                  size="lg"
                  className="bg-category-skin hover:bg-category-skin/90 text-white rounded-full w-16 h-16 p-0"
                >
                  <Camera className="w-8 h-8" />
                </Button>
                
                <label className="cursor-pointer">
                  <Button variant="outline" size="lg" className="bg-white/10 border-white/20 text-white hover:bg-white/20" asChild>
                    <span className="flex items-center gap-2">
                      <Upload className="w-5 h-5" />
                      Upload
                    </span>
                  </Button>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </>
            ) : (
              <>
                <Button
                  onClick={retakePhoto}
                  variant="outline"
                  size="lg"
                  className="bg-white/10 border-white/20 text-white hover:bg-white/20"
                >
                  <RotateCcw className="w-5 h-5 mr-2" />
                  Retake
                </Button>
                
                <Button
                  onClick={processImage}
                  disabled={isAnalyzing || isProcessing}
                  size="lg"
                  className="bg-category-skin hover:bg-category-skin/90 text-white"
                >
                  {(isAnalyzing || isProcessing) ? 'Analyzing...' : `Analyze ${selectedRegion}`}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
      
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};
