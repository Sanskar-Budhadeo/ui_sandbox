import React, { useState, useRef, useEffect } from 'react';
import { useHardwareShutter } from '@/shared/hooks/useHardwareShutter';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { Camera, CheckCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { motion } from 'framer-motion';
import { useImageUpload } from '@/hooks/useImageUpload';
import { useFaceSegmentation } from '@/hooks/useFaceSegmentation';
import { supabase } from '@/integrations/supabase/client';
import { ProcessingOverlay } from '@/components/camera/ProcessingOverlay';
import { CameraSwitchButton } from '@/components/camera/CameraSwitchButton';
import { AnalysisLoadingIndicator } from '@/components/analysis/AnalysisLoadingIndicator';
import { GuidedRegionPills } from './GuidedRegionPills';
import { withRequestDeadline } from '@/lib/requestDeadline';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
  };
}

interface FacialRegion {
  id: string;
  name: string;
  description: string;
  instructions: string;
}

interface CapturedImage {
  areaId: string;
  imageUrl: string;
  blob: Blob;
}

interface ComprehensiveFacialScanInterfaceProps {
  onSuccess: (scanId: string, analysisData: any) => void;
  patient: Patient;
  isProcessing: boolean;
  sessionId: string;
  isKioskMode?: boolean;
}

const FACIAL_REGIONS: FacialRegion[] = [
  {
    id: 'forehead',
    name: 'Forehead',
    description: 'Clear view of forehead area',
    instructions: 'Position forehead clearly in frame, ensure good lighting'
  },
  {
    id: 'right_cheek',
    name: 'Right Cheek',
    description: 'Right side of face profile',
    instructions: 'Turn slightly to show right cheek profile'
  },
  {
    id: 'left_cheek',
    name: 'Left Cheek',
    description: 'Left side of face profile',
    instructions: 'Turn slightly to show left cheek profile'
  },
  {
    id: 'nose',
    name: 'Nose Area',
    description: 'Central nose and surrounding area',
    instructions: 'Center nose in frame with straight-on view'
  },
  {
    id: 'chin',
    name: 'Chin',
    description: 'Chin and jawline area',
    instructions: 'Lower face showing chin and jawline clearly'
  }
];

export const ComprehensiveFacialScanInterface = ({ 
  onSuccess, 
  patient, 
  isProcessing,
  sessionId,
  isKioskMode = false
}: ComprehensiveFacialScanInterfaceProps) => {
  const [currentRegionIndex, setCurrentRegionIndex] = useState(0);
  const [capturedImages, setCapturedImages] = useState<CapturedImage[]>([]);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  
  const { toast } = useToast();
  const { uploadImageForScan } = useImageUpload();
  const { processImageBlob, isDetecting } = useFaceSegmentation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastCaptureAtRef = useRef<number>(0);

  const currentRegion = FACIAL_REGIONS[currentRegionIndex] ?? FACIAL_REGIONS[0];
  const progress = ((capturedImages.length) / FACIAL_REGIONS.length) * 100;
  const allRegionsCaptured = capturedImages.length === FACIAL_REGIONS.length;

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const startCamera = async (requestedFacingMode = facingMode) => {
    try {
      setCameraReady(false);

      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      // Enhanced iPad-compatible constraints with progressive fallback
      const constraints = [
        // iPad optimized - high resolution
        {
          video: {
            facingMode: { ideal: requestedFacingMode },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 }
          }
        },
        // Standard high resolution
        {
          video: {
            facingMode: { ideal: requestedFacingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 }
          }
        },
        // Medium resolution fallback
        {
          video: {
            facingMode: { ideal: requestedFacingMode },
            width: { ideal: 854 },
            height: { ideal: 480 }
          }
        },
        // Alternative camera fallback
        {
          video: {
            facingMode: { ideal: requestedFacingMode === 'environment' ? 'user' : 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        },
        // Basic constraints with requested facing mode
        {
          video: {
            facingMode: { ideal: requestedFacingMode }
          }
        },
        // Last resort - any available camera
        { video: true }
      ];

      let stream: MediaStream | null = null;
      let lastError = null;

      for (let i = 0; i < constraints.length; i++) {
        try {
          console.log(`Trying camera constraint ${i + 1}/${constraints.length}:`, constraints[i]);
          stream = await navigator.mediaDevices.getUserMedia(constraints[i]);
          console.log('Camera initialized successfully with constraint:', constraints[i]);
          break;
        } catch (error) {
          console.log(`Camera constraint ${i + 1} failed:`, error);
          lastError = error;
          continue;
        }
      }

      if (!stream) {
        throw lastError || new Error('No camera available');
      }

      if (videoRef.current && stream) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        videoRef.current.onloadedmetadata = () => {
          console.log('Camera metadata loaded, setting ready state');
          setCameraReady(true);
        };
      }
    } catch (error) {
      console.error('Camera error:', error);
      setCameraReady(false);
      toast({
        title: "Camera Unavailable",
        description: "We couldn't access your camera. You can upload photos instead.",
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

  const triggerFilePicker = () => fileInputRef.current?.click();

  const onFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const imageUrl = URL.createObjectURL(file);
    const newCapture: CapturedImage = {
      areaId: currentRegion.id,
      imageUrl,
      blob: file,
    };
    setCapturedImages(prev => [...prev.filter(img => img.areaId !== newCapture.areaId), newCapture]);
    if (currentRegionIndex < FACIAL_REGIONS.length - 1) {
      setTimeout(() => setCurrentRegionIndex(prev => prev + 1), 600);
    }
    // reset input
    e.target.value = '';
  };

  useHardwareShutter(() => captureImage(), { enabled: cameraReady && !isCapturing && !allRegionsCaptured });

  const captureImage = () => {

    if (!videoRef.current || !canvasRef.current || !cameraReady) return;
    if (isCapturing) return;
    const now = Date.now();
    if (now - lastCaptureAtRef.current < 800) return; // debounce taps
    lastCaptureAtRef.current = now;

    setIsCapturing(true);
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const context = canvas.getContext('2d');

    const finalizeCapture = (blob: Blob) => {
      const imageUrl = URL.createObjectURL(blob);
      const newCapture: CapturedImage = {
        areaId: currentRegion.id,
        imageUrl,
        blob
      };
      setCapturedImages(prev => [...prev.filter(img => img.areaId !== newCapture.areaId), newCapture]);
      if (currentRegionIndex < FACIAL_REGIONS.length - 1) {
        setTimeout(() => setCurrentRegionIndex(prev => prev + 1), 250);
      }
      setIsCapturing(false);
    };

    try {
      if (context) {
        // Work at ≤1024px on the long edge @ 0.8 quality — keeps AI diagnostic accuracy while reducing payload to <300KB
        const vw = video.videoWidth || 1280;
        const vh = video.videoHeight || 720;
        const scale = Math.min(1, 1024 / Math.max(vw, vh));
        canvas.width = Math.round(vw * scale);
        canvas.height = Math.round(vh * scale);
        context.drawImage(video, 0, 0, canvas.width, canvas.height);

        canvas.toBlob(async (blob) => {
          try {
            if (blob) {
              // Process face segmentation for facial regions
              const faceResult = await processImageBlob(blob);
              
              // Use segmented image if detection successful
              const finalBlob = faceResult.success && faceResult.segmentedImageUrl 
                ? await fetch(faceResult.segmentedImageUrl).then(r => r.blob())
                : blob;
                
              return finalizeCapture(finalBlob);
            }
            // Fallback for platforms where toBlob may return null
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            const res = await fetch(dataUrl);
            const fbBlob = await res.blob();
            finalizeCapture(fbBlob);
          } catch (e) {
            console.error('Capture failed:', e);
            toast({
              title: 'Capture Failed',
              description: 'Please try again or use Upload.',
              variant: 'destructive'
            });
            setIsCapturing(false);
          }
        }, 'image/jpeg', 0.9);
      }
    } catch (err) {
      console.error('Capture error:', err);
      setIsCapturing(false);
    }
  };

  const navigateToRegion = (index: number) => {
    if (index >= 0) setCurrentRegionIndex(index);
  };

  const retakeRegion = (regionId: string) => {
    setCapturedImages(prev => prev.filter(img => img.areaId !== regionId));
    navigateToRegion(FACIAL_REGIONS.findIndex(r => r.id === regionId));
  };

  const processAllImages = async () => {
    // Enhanced validation with defensive programming
    if (!capturedImages || capturedImages.length !== FACIAL_REGIONS.length) {
      console.error('Cannot process images - insufficient captured images');
      toast({
        title: "Incomplete Capture",
        description: "Please capture all facial regions before starting analysis.",
        variant: "destructive",
      });
      return;
    }

    // Validate each captured image
    const invalidImages = capturedImages.filter(img => !img?.blob || !img?.areaId);
    if (invalidImages.length > 0) {
      console.error('Invalid captured images found:', invalidImages);
      toast({
        title: "Invalid Images",
        description: "Some captured images are invalid. Please retake them.",
        variant: "destructive",
      });
      return;
    }

    setIsAnalyzing(true);
    try {
      console.log('Starting comprehensive facial analysis for', capturedImages.length, 'regions', isKioskMode ? '(KIOSK MODE)' : '');
      
      const uploadPromises = capturedImages.map(async (capture) => {
        try {
          const file = new File([capture.blob], `${capture.areaId}-scan.jpg`, { type: 'image/jpeg' });
          return await uploadImageForScan(file, 'skin', `Facial Analysis - ${capture.areaId}`);
        } catch (uploadError) {
          console.error(`Upload failed for ${capture.areaId}:`, uploadError);
          throw new Error(`Failed to upload ${capture.areaId} image: ${uploadError.message}`);
        }
      });

      const uploadResults = await Promise.all(uploadPromises);
      
      // Enhanced validation of upload results
      const failedUploads = uploadResults.filter(result => !result?.success);
      if (failedUploads.length > 0) {
        console.error('Upload failures:', failedUploads);
        throw new Error(`${failedUploads.length} image uploads failed. Please try again.`);
      }

      console.log('All images uploaded successfully');

      // KIOSK MODE: Fire-and-forget analysis, immediately show Thank You screen
      if (isKioskMode) {
        console.log('🚀 Kiosk mode: Triggering background analysis and proceeding immediately');
        
        // Fire background analysis (don't await)
        supabase.functions.invoke('analyze-comprehensive-facial', {
          body: {
            images: uploadResults.map((result, index) => ({
              scanId: result.scanId,
              imageUrl: result.imageUrl,
              area: capturedImages[index].areaId
            })),
            patientId: patient?.patient?.id || patient?.id,
            sessionId: sessionId
          },
        }).then(response => {
          console.log('✅ Background facial analysis completed:', response.data?.comprehensiveAnalysis?.id);
        }).catch(err => {
          console.error('❌ Background facial analysis error:', err);
        });
        
        // Immediately return to Thank You screen
        toast({
          title: "📤 Images Uploaded",
          description: "Your scan is being processed. Please wait for the doctor.",
        });
        
        onSuccess?.(uploadResults[0].scanId, { 
          pending: true, 
          analysisType: 'comprehensive_facial',
          type: 'facial',
          message: 'Analysis processing in background'
        });
        
        setIsAnalyzing(false);
        return;
      }

      // DOCTOR MODE: Wait for analysis to complete
      console.log('Starting analysis (doctor mode)...');

      // Enhanced analysis call with retry logic and timeout
      let analysisData, analysisError;
      let retryCount = 0;
      // One retry at most, and only for network drops: retrying server errors used to
      // stack four long attempts (~10 minutes) before showing any message.
      const maxRetries = 1;
      const retryDelay = 2000;

      while (retryCount <= maxRetries) {
        try {
          console.log(`Analysis attempt ${retryCount + 1}/${maxRetries + 1}`);
          
          const response = await withRequestDeadline(signal => supabase.functions.invoke(
            'analyze-comprehensive-facial',
            {
              signal,
              body: {
                images: uploadResults.map((result, index) => ({
                  scanId: result.scanId,
                  imageUrl: result.imageUrl,
                  area: capturedImages[index].areaId
                })),
                patientId: patient?.patient?.id || patient?.id,
                sessionId: sessionId
              },
            }
          ), 150000, 'The analysis took too long. Please tap Start Analysis to try again.');
          
          analysisData = response.data;
          analysisError = response.error;
          
          if (!analysisError) {
            console.log('Analysis request successful');
            break;
          }
          // Server answered with an error: show its reason, don't retry.
          try {
            const body = await (analysisError as any)?.context?.json?.();
            if (body?.error) analysisError = new Error(String(body.error));
          } catch { /* keep original */ }
          break;
          
        } catch (fetchError) {
          console.error(`Analysis attempt ${retryCount + 1} failed:`, fetchError);
          analysisError = fetchError;
          
          if (fetchError instanceof Error && fetchError.message.includes('took too long')) break;
          if (retryCount < maxRetries) {
            console.log(`Retrying in ${retryDelay / 1000} seconds...`);
            await new Promise(resolve => setTimeout(resolve, retryDelay));
          }
        }
        
        retryCount++;
      }

      if (analysisError) {
        console.error('Analysis error:', analysisError);
        throw new Error(`${analysisError.message || 'Unknown analysis error'}. Tap Start Analysis to try again.`);
      }
      
      if (!analysisData) {
        console.error('No analysis data received');
        throw new Error('No analysis data received from server');
      }

      console.log('Comprehensive facial analysis completed successfully');
      console.log('Analysis response:', analysisData);
      
      // Mark session as completed AFTER successful analysis (centralized: also links appointment)
      if (sessionId) {
        try {
          const { completeScanSession } = await import('@/lib/scan-session');
          await completeScanSession(sessionId, {
            analysisId: (analysisData as any)?.analysisId ?? (analysisData as any)?.id ?? null,
            completionPercentage: 100,
          });
          console.log('✅ Session marked as completed:', sessionId);
        } catch (sessionUpdateError) {
          console.error('Error updating session status:', sessionUpdateError);
        }
      }
      
      toast({
        title: "✅ Analysis Complete",
        description: "Comprehensive facial analysis completed successfully",
      });
      
      const analysisDataWithType = {
        ...analysisData,
        analysisType: 'comprehensive_facial',
        type: 'facial'
      };
      
      // Use the analysis ID from the response, not the scan ID
      const analysisId = analysisData?.comprehensiveAnalysis?.id || uploadResults[0].scanId;
      console.log('Using analysis ID:', analysisId);
      
      onSuccess?.(analysisId, analysisDataWithType);
      
    } catch (error) {
      console.error('Analysis error:', error);
      toast({
        title: "❌ Analysis Failed",
        description: error instanceof Error ? error.message : "Failed to analyze images",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black flex flex-col">
      <ProcessingOverlay
        isVisible={isDetecting}
        category="skin"
        stage="uploading"
        message="Detecting face..."
      />
      
      <AnalysisLoadingIndicator
        isVisible={isAnalyzing}
        analysisType="comprehensive_facial"
        totalImages={capturedImages.length}
        category="skin"
      />
      
      {/* Camera Area - Full Screen */}
      <div className="flex-1 relative">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onClick={captureImage}
          className="absolute inset-0 w-full h-full object-cover cursor-pointer"
        />
        
        {/* Top Bar - Compact Header */}
        <div className="absolute top-0 left-0 right-0 p-2 bg-gradient-to-b from-black/80 to-transparent z-20" style={{ paddingTop: 'calc(0.5rem + env(safe-area-inset-top))' }}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-white text-sm font-medium">
                {currentRegion?.name ?? 'Region'} ({currentRegionIndex + 1}/{FACIAL_REGIONS.length})
              </span>
              <Progress value={progress} className="h-1 w-16" />
            </div>
            <div className="flex items-center gap-2">
              {allRegionsCaptured && (
                <Button
                  onClick={processAllImages}
                  disabled={isAnalyzing}
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 text-white text-xs px-2 py-1 h-6"
                >
                  {isAnalyzing ? 'Analyzing...' : 'Analyze'}
                </Button>
              )}
              <Button
                onClick={triggerFilePicker}
                size="sm"
                className="bg-white/10 hover:bg-white/20 text-white text-xs px-2 py-1 h-6 border border-white/20"
                title="Upload a photo instead"
              >
                Upload
              </Button>
              <CameraSwitchButton
                onClick={handleCameraSwitch}
                disabled={false}
                category="skin"
                facingMode={facingMode}
              />
            </div>
          </div>
        </div>
        
        {/* Guided region pills with per-region retake */}
        <div className="absolute left-1.5 top-[45%] -translate-y-1/2 max-h-[50%] z-20">
          <GuidedRegionPills
            processingId={isCapturing ? currentRegion.id : null}
            regions={FACIAL_REGIONS.map((r) => ({ id: r.id, name: r.name }))}
            captured={Object.fromEntries(capturedImages.map((img) => [img.areaId, img.imageUrl]))}
            activeId={currentRegion.id}
            onSelect={(id) => navigateToRegion(FACIAL_REGIONS.findIndex((r) => r.id === id))}
            onRetake={retakeRegion}
            disabled={isAnalyzing}
          />
        </div>

        {/* Instructions */}
        <div className="absolute left-2 right-2 z-20" style={{ bottom: "calc(2rem + env(safe-area-inset-bottom))" }}>
          <div className="bg-black/60 backdrop-blur-sm rounded px-2 py-1 text-white">
            <p className="text-xs text-center">{currentRegion?.instructions ?? ''}</p>
            <p className="text-xs text-center text-green-300 mt-1">Tap anywhere on screen to capture</p>
          </div>
        </div>

        {/* Ready bar — non-blocking so any region can still be retaken */}
        {allRegionsCaptured && (
          <div className="absolute bottom-28 left-2 right-2 z-30 flex justify-center" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 rounded-2xl bg-black/80 border border-emerald-500/30 px-4 py-2 text-white">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
              <span className="text-xs">All regions captured. Tap a region to retake.</span>
              <Button onClick={processAllImages} disabled={isAnalyzing} size="sm" className="h-8">
                {isAnalyzing ? 'Analyzing...' : 'Start Analysis'}
              </Button>
            </div>
          </div>
        )}
      </div>
      
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onFileInputChange}
      />
    </div>
  );
};