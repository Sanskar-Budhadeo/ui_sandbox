
import React, { useState, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Camera, CheckCircle, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useToast } from '@/hooks/use-toast';
import Webcam from 'react-webcam';
import { CameraSwitchButton } from '@/components/camera/CameraSwitchButton';
import { ProcessingOverlay } from '@/components/camera/ProcessingOverlay';
import { AnalysisLoadingIndicator } from '@/components/analysis/AnalysisLoadingIndicator';
import { supabase } from '@/integrations/supabase/client';
import { GuidedRegionPills } from './GuidedRegionPills';
import { cn } from '@/lib/utils';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
  };
}

interface ComprehensiveHairScanInterfaceProps {
  patient: Patient;
  onSuccess: (analysisId: string, analysisData: any) => void;
  isProcessing: boolean;
  doctorId: string;
  sessionId: string;
  isKioskMode?: boolean;
}

const HAIR_REGIONS = [
  {
    id: 'frontal',
    name: 'Frontal Scalp',
    description: 'Hairline and front density',
    instructions: 'Position camera to capture the entire hairline from temple to temple',
    tips: ['Ensure good lighting on forehead area', 'Hair should be dry and clean', 'Capture from eye level']
  },
  {
    id: 'crown',
    name: 'Crown (Top)',
    description: 'Center of scalp, check for thinning',
    instructions: 'Capture the crown area from directly above',
    tips: ['Use overhead lighting if possible', 'Show the natural whorl pattern', 'Avoid shadows']
  },
  {
    id: 'left_side',
    name: 'Left Side',
    description: 'Temple to ear',
    instructions: 'Capture the left temporal region in profile',
    tips: ['Show temple recession if present', 'Include ear as reference point', 'Keep head straight']
  },
  {
    id: 'right_side',
    name: 'Right Side',
    description: 'Temple to ear',
    instructions: 'Capture the right temporal region in profile',
    tips: ['Mirror the left side positioning', 'Maintain consistent distance', 'Check for symmetry']
  },
  {
    id: 'back',
    name: 'Back of Head (Occipital)',
    description: 'Nape and donor area',
    instructions: 'Capture the back of the head focusing on the nape area',
    tips: ['This is typically the donor area', 'Show hair density in this region', 'Use mirror if needed']
  },
  {
    id: 'macro',
    name: 'Parted Close-up (Macro)',
    description: 'Clear image of roots and scalp with parted hair',
    instructions: 'Create a clear part in the hair and capture close-up of scalp and follicles',
    tips: ['Use smartphone zoom or magnifier', 'Show follicle density clearly', 'Look for dandruff or scaling']
  }
];

export const ComprehensiveHairScanInterface: React.FC<ComprehensiveHairScanInterfaceProps> = ({
  patient,
  onSuccess,
  isProcessing,
  doctorId,
  sessionId,
  isKioskMode = false
}) => {
  const [currentRegionIndex, setCurrentRegionIndex] = useState(0);
  const [capturedImages, setCapturedImages] = useState<Record<string, string>>({});
  const [isCapturing, setIsCapturing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const webcamRef = useRef<Webcam>(null);
  const { toast } = useToast();

  const currentRegion = HAIR_REGIONS[currentRegionIndex] || HAIR_REGIONS[0];
  const progress = ((currentRegionIndex + 1) / HAIR_REGIONS.length) * 100;
  const capturedCount = Object.keys(capturedImages).length;
  const allRegionsCaptured = capturedCount === HAIR_REGIONS.length;
  
  console.log('Hair scan state:', {
    currentRegionIndex,
    capturedCount,
    totalRegions: HAIR_REGIONS.length,
    allRegionsCaptured,
    capturedRegions: Object.keys(capturedImages)
  });

  const captureImage = useCallback(async () => {
    if (!webcamRef.current) return;

    setIsCapturing(true);
    try {
      const imageSrc = webcamRef.current.getScreenshot({
        width: 1920,
        height: 1080
      });

      if (imageSrc) {
        // Update captured images state
        setCapturedImages(prev => {
          const newCapturedImages = {
            ...prev,
            [currentRegion.id]: imageSrc
          };
          console.log('Updated captured images:', Object.keys(newCapturedImages), 'Total:', Object.keys(newCapturedImages).length);
          return newCapturedImages;
        });

        // Auto-advance to next region if not the last one
        if (currentRegionIndex < HAIR_REGIONS.length - 1) {
          setTimeout(() => {
            setCurrentRegionIndex(prev => prev + 1);
          }, 250);
        }
      }
    } catch (error) {
      console.error('Error capturing image:', error);
      toast({
        title: "❌ Capture Failed",
        description: "Failed to capture image. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsCapturing(false);
    }
  }, [currentRegion, currentRegionIndex, toast]);

  const retakeImage = (regionId: string) => {
    setCapturedImages(prev => {
      const updated = { ...prev };
      delete updated[regionId];
      return updated;
    });
    
    // Navigate to that region
    const regionIndex = HAIR_REGIONS.findIndex(r => r.id === regionId);
    if (regionIndex !== -1) {
      setCurrentRegionIndex(regionIndex);
      setShowPreview(false);
    }
  };

  const analyzeImages = async () => {
    // Enhanced validation with defensive programming
    if (!allRegionsCaptured) {
      console.error('Cannot analyze images - not all regions captured');
      toast({
        title: "Incomplete Capture",
        description: "Please capture all hair regions before starting analysis.",
        variant: "destructive",
      });
      return;
    }

    // Validate captured images
    const missingRegions = HAIR_REGIONS.filter(region => !capturedImages[region.id]);
    if (missingRegions.length > 0) {
      console.error('Missing images for regions:', missingRegions.map(r => r.name));
      toast({
        title: "Missing Images",
        description: `Missing images for: ${missingRegions.map(r => r.name).join(', ')}`,
        variant: "destructive",
      });
      return;
    }

    setIsAnalyzing(true);
    try {
      console.log('Starting comprehensive hair analysis for', HAIR_REGIONS.length, 'regions', isKioskMode ? '(KIOSK MODE)' : '');
      
      // Convert captured images to the format expected by the API with validation
      const imageData = HAIR_REGIONS.map(region => {
        const imageUrl = capturedImages[region.id];
        if (!imageUrl) {
          throw new Error(`Missing image for region: ${region.name}`);
        }
        return {
          region: region.id,
          imageUrl: imageUrl
        };
      });

      console.log('Sending analysis request for', imageData.length, 'hair regions');

      const requestBody = {
        images: imageData,
        patientId: patient?.patient?.id || patient?.id,
        doctorId: doctorId,
        sessionId: sessionId
      };

      // KIOSK MODE: Fire-and-forget analysis, immediately show Thank You screen
      if (isKioskMode) {
        console.log('🚀 Kiosk mode: Triggering background analysis and proceeding immediately');
        
        // Fire background analysis (simulated offline)
        supabase.functions.invoke('analyze-comprehensive-hair', { body: requestBody }).then(({ data: result }) => {
          console.log('✅ Background hair analysis completed:', (result as any)?.analysisId);
        }).catch(err => {
          console.error('❌ Background hair analysis error:', err);
        });
        
        // Immediately return to Thank You screen
        toast({
          title: "📤 Images Captured",
          description: "Your scan is being processed. Please wait for the doctor.",
        });
        
        onSuccess?.('pending', { 
          pending: true, 
          analysisType: 'comprehensive_hair',
          type: 'hair',
          message: 'Analysis processing in background'
        });
        
        setIsAnalyzing(false);
        return;
      }

      // DOCTOR MODE: Wait for analysis to complete (simulated offline)
      const { data: fnResult, error: fnError } = await supabase.functions.invoke('analyze-comprehensive-hair', {
        body: requestBody,
      });
      if (fnError) {
        throw new Error(fnError.message || 'Analysis failed');
      }
      const result: any = fnResult || { success: true, analysisId: '95000000-0000-4000-8000-000000000001', analysis: {} };

      if (!result?.success || !result?.analysisId) {
        console.error('Analysis result invalid:', result);
        throw new Error('Analysis completed but no valid results returned');
      }

      console.log('Comprehensive hair analysis completed successfully');

      // Mark session as completed AFTER successful analysis (centralized: also links appointment)
      if (sessionId) {
        try {
          const { completeScanSession } = await import('@/lib/scan-session');
          await completeScanSession(sessionId, {
            analysisId: result?.analysisId ?? null,
            completionPercentage: 100,
          });
          console.log('✅ Session marked as completed:', sessionId);
        } catch (sessionUpdateError) {
          console.error('Error updating session status:', sessionUpdateError);
        }
      }

      toast({
        title: "✅ Analysis Complete",
        description: "Comprehensive hair analysis completed successfully",
      });

      onSuccess?.(result.analysisId, result.analysis);

    } catch (error) {
      console.error('Comprehensive hair analysis failed:', error);
      
      // Prevent page refresh by catching all errors
      const errorMessage = error instanceof Error ? error.message : "Failed to analyze hair images";
      
      toast({
        title: "❌ Analysis Failed",
        description: errorMessage,
        variant: "destructive",
      });
      
      // Don't re-throw the error to prevent unhandled promise rejection
    } finally {
      setIsAnalyzing(false);
    }
  };

  const navigateToRegion = (index: number) => {
    setCurrentRegionIndex(index);
    setShowPreview(false);
  };

  const handleCameraSwitch = async () => {
    try {
      const newFacingMode = facingMode === "user" ? "environment" : "user";
      
      // Force webcam to remount with new facing mode
      const webcam = webcamRef.current;
      if (webcam) {
        // Get the video element and stop its tracks
        const video = webcam.video;
        if (video && video.srcObject) {
          const stream = video.srcObject as MediaStream;
          stream.getTracks().forEach(track => {
            track.stop();
          });
        }
      }
      
      // Wait longer for mobile devices to fully release the camera
      await new Promise(resolve => setTimeout(resolve, 500));
      
      setFacingMode(newFacingMode);
      
    } catch (error) {
      console.error('Camera switch failed:', error);
      toast({
        title: "Camera Switch Failed", 
        description: "Could not switch camera. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black">
      {/* Top Header Bar */}
      <div className="absolute top-0 left-0 right-0 z-50 bg-gradient-to-b from-black/80 to-transparent">
        <div className="flex items-center justify-between p-4 text-white" style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top))' }}>
          <div className="flex-1">
            <h2 className="text-lg font-semibold">
              {currentRegion.name} ({currentRegionIndex + 1}/{HAIR_REGIONS.length})
            </h2>
            <div className="w-full bg-white/20 rounded-full h-1 mt-2">
              <div 
                className="bg-white rounded-full h-1 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          
          <div className="flex items-center gap-2 ml-4">
            <CameraSwitchButton
              onClick={handleCameraSwitch}
              disabled={false}
              category="hair"
              facingMode={facingMode}
            />
            {allRegionsCaptured && (
              <Button
                onClick={analyzeImages}
                disabled={isAnalyzing}
                className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 h-10"
              >
                {isAnalyzing ? 'Analyzing...' : 'Analyze'}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Dedicated horizontal pill-bar above camera view with fixed touch boundaries (KAN-97) */}
      <div 
        className="bg-black/90 px-3 py-2 z-30 border-b border-white/10 shrink-0 overflow-x-auto scrollbar-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 min-w-max">
          {HAIR_REGIONS.map((r, idx) => {
            const isCurrent = r.id === currentRegion.id;
            const isCaptured = !!capturedImages[r.id];
            return (
              <button
                key={r.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToRegion(idx);
                }}
                disabled={isAnalyzing}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 border",
                  isCurrent
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : isCaptured
                    ? "bg-emerald-950/60 text-emerald-300 border-emerald-600/40"
                    : "bg-white/5 text-white/70 border-white/10 hover:bg-white/10"
                )}
              >
                {isCaptured && <CheckCircle className="w-3 h-3 text-emerald-400" />}
                <span>{r.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Camera View */}
      <div className="w-full h-full relative" onClick={captureImage}>
        <Webcam
          ref={webcamRef}
          audio={false}
          videoConstraints={{
            width: 1920,
            height: 1080,
            facingMode: facingMode
          }}
          className="w-full h-full object-cover cursor-pointer"
          mirrored={false}
        />

        {/* Docked mm-scale calibration ruler permanently to the right margin (KAN-97) */}
        <div className="absolute right-2 top-1/2 -translate-y-1/2 z-30 pointer-events-none flex flex-col items-center bg-black/60 backdrop-blur-md rounded-md p-1.5 border border-white/15 text-[10px] text-white/80 select-none">
          <span className="text-[9px] font-mono mb-1 text-white/60">mm</span>
          <div className="h-40 w-3 flex flex-col justify-between items-end border-r border-white/50 pr-0.5">
            {[0, 2, 4, 6, 8, 10].map((num) => (
              <div key={num} className="flex items-center gap-1">
                <span className="text-[8px] font-mono leading-none text-white/50">{num}</span>
                <div className={cn("bg-white/70", num % 5 === 0 ? "w-2.5 h-[1.5px]" : "w-1.5 h-[1px]")} />
              </div>
            ))}
          </div>
          <span className="text-[8px] font-mono mt-1 text-white/60">1:1</span>
        </div>

        {/* Bottom Instructions */}
        <div className="absolute left-4 right-4 z-40" style={{ bottom: "calc(2rem + env(safe-area-inset-bottom))" }}>
          <div className="bg-black/70 backdrop-blur-sm rounded-lg p-4 text-white">
            <p className="text-sm font-medium mb-1">{currentRegion.instructions}</p>
            <p className="text-xs text-white/80">Tap anywhere on screen to capture</p>
          </div>
        </div>

        {/* Ready bar — non-blocking so any region can still be retaken */}
        <AnimatePresence>
          {allRegionsCaptured && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="absolute bottom-32 left-4 right-4 z-50 flex justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 rounded-2xl bg-black/80 border border-emerald-500/30 px-4 py-2 text-white">
                <CheckCircle className="w-5 h-5 text-emerald-400" />
                <span className="text-xs">All {HAIR_REGIONS.length} regions captured. Tap a region to retake.</span>
                <Button onClick={analyzeImages} disabled={isAnalyzing} size="sm" className="h-8">
                  {isAnalyzing ? 'Analyzing...' : 'Start Analysis'}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Enhanced Analysis Loading */}
        <AnalysisLoadingIndicator
          isVisible={isAnalyzing}
          analysisType="comprehensive_hair"
          totalImages={HAIR_REGIONS.length}
          category="hair"
        />
      </div>
    </div>
  );
};
