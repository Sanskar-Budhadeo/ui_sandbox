import { useState, useRef } from "react";
import Webcam from "react-webcam";
import { useImageUpload } from "@/hooks/useImageUpload";
import { ProductCategory } from "@/components/reports/types";
import { CaptureButton } from "./camera/CaptureButton";
import { UploadButton } from "./camera/UploadButton";
import { RetryButton } from "./camera/RetryButton";
import { BackButton } from "./camera/BackButton";
import { CameraSwitchButton } from "./camera/CameraSwitchButton";
import { ProcessingOverlay } from "./camera/ProcessingOverlay";
import { EnhancedGuidanceText } from "./camera/EnhancedGuidanceText";
import { CategoryFrameGuide } from "./camera/CategoryFrameGuide";
import { GestureControls } from "./mobile/GestureControls";
import { EnhancedCameraInterface } from "./mobile/EnhancedCameraInterface";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/components/ui/use-toast";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface CameraInterfaceProps {
  onSuccess: (scanId: string, imageUrl: string) => Promise<void>;
  selectedCategory: ProductCategory;
  isLoading?: boolean;
  onBack?: () => void;
  onScanningChange?: (isScanning: boolean) => void;
}

export const CameraInterface = ({ 
  onSuccess, 
  selectedCategory, 
  isLoading = false,
  onBack,
  onScanningChange
}: CameraInterfaceProps) => {
  const { isMobile } = useMobileDetection();
  const webcamRef = useRef<Webcam>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [isChangingCamera, setIsChangingCamera] = useState(false);
  const [processingStage, setProcessingStage] = useState<"uploading" | "analyzing" | "complete" | "error">("uploading");
  const [processingProgress, setProcessingProgress] = useState(0);
  const { isProcessing, handleFileUpload } = useImageUpload(onSuccess, selectedCategory);
  const { toast } = useToast();

  const isCurrentlyProcessing = isProcessing || isLoading || isChangingCamera;

  const resetProcessing = () => {
    setCapturedImage(null);
    setIsScanning(false);
    onScanningChange?.(false);
    setProcessingProgress(0);
    setProcessingStage("uploading");
  };

  // For mobile devices, use the enhanced native camera interface
  if (isMobile) {
    const handleNativePhotoTaken = async (photoUri: string) => {
      setIsScanning(true);
      onScanningChange?.(true);
      setProcessingStage("uploading");
      setProcessingProgress(30);
      
      try {
        // Convert URI to blob for upload
        const response = await fetch(photoUri);
        const blob = await response.blob();
        const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
        
        setProcessingStage("analyzing");
        setProcessingProgress(70);
        
        const success = await handleFileUpload(file);
        if (success) {
          setProcessingStage("complete");
          setProcessingProgress(100);
        } else {
          setProcessingStage("error");
        }
      } catch (error) {
        console.error('Error processing native photo:', error);
        setProcessingStage("error");
        toast({
          title: "Processing Error",
          description: "Failed to process photo. Please try again.",
          variant: "destructive",
        });
      }
    };

    return (
      <GestureControls onSwipeRight={onBack}>
        <div className="fixed inset-0 bg-black z-modal">
          <EnhancedCameraInterface
            onPhotoTaken={handleNativePhotoTaken}
            category={selectedCategory}
          />
          
          {/* Back button for mobile */}
          {onBack && (
            <div className="absolute top-4 left-4 z-30 safe-area-pt">
              <BackButton onClick={onBack} category={selectedCategory} />
            </div>
          )}

          {/* Processing Overlay */}
          <ProcessingOverlay
            isVisible={isScanning}
            category={selectedCategory}
            stage={processingStage}
            progress={processingProgress}
            onClose={resetProcessing}
          />
        </div>
      </GestureControls>
    );
  }

  // Desktop camera interface (existing implementation)
  const handleCameraSwitch = () => {
    setIsChangingCamera(true);
    const newFacingMode = facingMode === "environment" ? "user" : "environment";
    
    setTimeout(() => {
      setFacingMode(newFacingMode);
      setIsChangingCamera(false);
      
      toast({
        title: "Camera switched",
        description: `Switched to ${newFacingMode === "environment" ? "back" : "front"} camera`,
      });
    }, 300);
  };

  const handleCapture = () => {
    if (webcamRef.current) {
      const imageSrc = webcamRef.current.getScreenshot({
        width: 1280,
        height: 720
      });
      
      if (!imageSrc) {
        toast({
          title: "Camera Error",
          description: "Failed to capture image. Please ensure camera access is granted.",
          variant: "destructive",
        });
        return;
      }
      
      setCapturedImage(imageSrc);
      setIsScanning(true);
      onScanningChange?.(true);
      setProcessingStage("uploading");
      setProcessingProgress(20);
      
      console.log('Image captured, preparing to upload');
      fetch(imageSrc)
        .then(res => res.blob())
        .then(async blob => {
          const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
          setProcessingStage("analyzing");
          setProcessingProgress(60);
          console.log('Converting captured image to file for upload', file);
          const success = await handleFileUpload(file);
          if (success) {
            setProcessingStage("complete");
            setProcessingProgress(100);
          } else {
            setProcessingStage("error");
          }
        })
        .catch(err => {
          console.error('Error converting captured image to file:', err);
          setProcessingStage("error");
          toast({
            title: "Capture Error",
            description: "Failed to process captured image. Please try again.",
            variant: "destructive",
          });
        });
    } else {
      toast({
        title: "Camera Error",
        description: "Camera not available. Please ensure camera access is granted.",
        variant: "destructive",
      });
    }
  };

  const handleUpload = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleRetry = () => {
    resetProcessing();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      console.log('File selected for upload:', file.name, file.type, file.size);
      setIsScanning(true);
      onScanningChange?.(true);
      setProcessingStage("uploading");
      setProcessingProgress(30);
      
      setTimeout(() => {
        setProcessingStage("analyzing");
        setProcessingProgress(70);
      }, 1000);
      
      handleFileUpload(file).then((success) => {
        if (success) {
          setProcessingStage("complete");
          setProcessingProgress(100);
        } else {
          setProcessingStage("error");
        }
      });
      
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="fixed inset-0 top-[104px] bg-black" style={{ bottom: '80px' }}>
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="relative h-full w-full">
        <AnimatePresence>
          {capturedImage ? (
            <motion.div 
              key="captured"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full"
            >
              <img
                src={capturedImage}
                alt="Captured"
                className="w-full h-full object-cover"
              />
            </motion.div>
          ) : (
            <motion.div 
              key="camera"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="relative h-full"
            >
              <Webcam
                audio={false}
                ref={webcamRef}
                screenshotFormat="image/jpeg"
                videoConstraints={{
                  facingMode: facingMode,
                  width: { ideal: 1280 },
                  height: { ideal: 720 }
                }}
                className="w-full h-full object-cover"
                mirrored={false}
                key={facingMode}
              />
              
              <CategoryFrameGuide 
                category={selectedCategory} 
                isActive={!isCurrentlyProcessing}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Enhanced Guidance Text */}
      <EnhancedGuidanceText
        category={selectedCategory}
        isProcessing={isCurrentlyProcessing}
        capturedImage={!!capturedImage}
      />

      {/* Back button */}
      {onBack && (
        <div className="absolute top-4 left-4 z-30">
          <BackButton onClick={onBack} category={selectedCategory} />
        </div>
      )}

      {/* Camera switch button */}
      {!capturedImage && (
        <div className="absolute top-4 right-4 z-30">
          <CameraSwitchButton 
            onClick={handleCameraSwitch} 
            disabled={isCurrentlyProcessing}
            category={selectedCategory}
            facingMode={facingMode}
          />
        </div>
      )}

      {/* Camera controls */}
      <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-6 z-30">
        <AnimatePresence>
          {capturedImage ? (
            <motion.div
              key="retry"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
            >
              <RetryButton 
                onClick={handleRetry} 
                disabled={isCurrentlyProcessing} 
                category={selectedCategory} 
              />
            </motion.div>
          ) : (
            <motion.div
              key="controls"
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="flex gap-6"
            >
              <CaptureButton 
                onClick={handleCapture} 
                disabled={isCurrentlyProcessing} 
                category={selectedCategory} 
              />
              <UploadButton 
                onClick={handleUpload} 
                disabled={isCurrentlyProcessing} 
                category={selectedCategory} 
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Processing Overlay */}
      <ProcessingOverlay
        isVisible={isScanning}
        category={selectedCategory}
        stage={processingStage}
        progress={processingProgress}
        onClose={handleRetry}
      />
    </div>
  );
};
