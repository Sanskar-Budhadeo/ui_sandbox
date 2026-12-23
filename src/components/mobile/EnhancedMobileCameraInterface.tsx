import React, { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Upload, X, SwitchCamera, Settings, Loader2, Zap, ZapOff, Image, AlertCircle, RefreshCw, Smartphone, Wifi, WifiOff, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { ProductCategory } from '@/components/reports/types';
import { MobileNavigation } from '@/components/mobile/MobileNavigation';
import { usePermissionManager } from '@/hooks/usePermissionManager';
import { useMobileImageUpload } from '@/hooks/useMobileImageUpload';
import Webcam from 'react-webcam';
import { useCameraControls, ZoomPills, defaultFacingFor } from '@/hooks/useCameraZoom';
import { Capacitor } from '@capacitor/core';
import { Camera as CapacitorCamera, CameraResultType, CameraSource } from '@capacitor/camera';
import { AnalysisLoaderOverlay } from '@/components/mobile/AnalysisLoaderOverlay';
import {
  MobileCameraScannerRedesign,
  type ScannerMode,
} from "@/consumer/components/scan/MobileCameraScannerRedesign";

interface EnhancedMobileCameraInterfaceProps {
  onPhotoTaken: (scanId: string, imageUrl: string) => Promise<void>;
  category: ProductCategory;
  onBack: () => void;
  isProcessing?: boolean;
  initialSource?: "camera" | "gallery";
  // A data URL handed off by MobileScanRedesign's gallery sheet (via
  // location.state in Scan.tsx). Auto-uploaded once on mount — the live
  // camera is never shown.
  initialDataUrl?: string;
}

type CameraStatus = 'loading' | 'ready' | 'permission_denied' | 'not_available' | 'error';

export const EnhancedMobileCameraInterface = ({ 
  onPhotoTaken, 
  category, 
  onBack,
  isProcessing: externalProcessing = false,
  initialSource = "camera",
  initialDataUrl,
}: EnhancedMobileCameraInterfaceProps) => {
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('loading');
  const [webcamKey, setWebcamKey] = useState(0);
  const webcamRetryRef = useRef(0);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(() => defaultFacingFor(category));
  const [isCapturing, setIsCapturing] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [showAnalysisLoader, setShowAnalysisLoader] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showGuidance, setShowGuidance] = useState(false);
  const webcamRef = useRef<Webcam>(null);
  const cam = useCameraControls(webcamRef, facingMode);
  const [screenFlash, setScreenFlash] = useState(false);
  useEffect(() => { setFlashEnabled(false); }, [facingMode]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { 
    permissionStatus, 
    requestPermissions, 
    ensurePermissions,
    openAppSettings 
  } = usePermissionManager();

  const { isProcessing: uploadProcessing, uploadProgress, handleMobileImageUpload } = useMobileImageUpload(
    async (scanId: string, imageUrl: string) => {
      console.log('Upload successful, starting analysis...');
      setShowAnalysisLoader(true);
      await onPhotoTaken(scanId, imageUrl);
    },
    category
  );

  const isNative = Capacitor.isNativePlatform();
  const isProcessing = externalProcessing || uploadProcessing;

  // --- Handed-off gallery image handling -------------------------------
  // MobileScanRedesign's gallery sheet navigates to /scan?category=… with
  // location.state.preselectedDataUrl. Scan.tsx forwards that here as
  // initialDataUrl. We auto-upload it once and skip the live camera until
  // the loader overlay takes over.
  const handledInitialDataUrlRef = useRef(false);
  // True while we're still "ramping up" to handle initialDataUrl — flips to
  // false once isProcessing or showAnalysisLoader becomes true. Prevents the
  // live camera from flashing between mount and the first state update.
  const [pendingInitialData, setPendingInitialData] = useState(Boolean(initialDataUrl));

  useEffect(() => {
    if (initialDataUrl && !handledInitialDataUrlRef.current) {
      handledInitialDataUrlRef.current = true;
      handleMobileImageUpload(initialDataUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDataUrl]);

  useEffect(() => {
    if (pendingInitialData && (showAnalysisLoader || isProcessing)) {
      setPendingInitialData(false);
    }
  }, [pendingInitialData, showAnalysisLoader, isProcessing]);
  // --------------------------------------------------------------------

  // Monitor network connectivity
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Show network status toast when connectivity changes
  useEffect(() => {
    if (!isOnline) {
      toast({
        title: "📶 Connection Lost",
        description: "Please check your internet connection",
        variant: "destructive",
      });
    }
  }, [isOnline, toast]);

  const getCategoryColors = () => {
    const colors = {
      medicine: {
        primary: "#8B5CF6",
        gradient: "from-medicine-primary to-purple-600",
        bg: "bg-medicine-light",
        border: "border-medicine-primary"
      },
      cosmetic: {
        primary: "#3B82F6",
        gradient: "from-cosmetic-primary to-blue-600",
        bg: "bg-cosmetic-light",
        border: "border-cosmetic-primary"
      },
      skin: {
        primary: "#10B981",
        gradient: "from-skin-primary to-green-600",
        bg: "bg-skin-light",
        border: "border-skin-primary"
      },
      hair: {
        primary: "#F59E0B",
        gradient: "from-hair-primary to-orange-600",
        bg: "bg-hair-light",
        border: "border-hair-primary"
      }
    };
    return colors[category] || colors.medicine;
  };

  const categoryColors = getCategoryColors();

  const getCategoryMessage = () => {
    const messages = {
      medicine: "Analyzing your medicine...",
      cosmetic: "Analyzing your cosmetic...",
      skin: "Analyzing your skin...",
      hair: "Analyzing your hair..."
    };
    return messages[category] || "Analyzing...";
  };

  const getTips = () => {
    const tips = {
      medicine: [
        "Include the medicine name and packaging clearly",
        "Show expiry date and batch number if visible",
        "Capture both front and back of package if possible",
        "Ensure good lighting to read small text"
      ],
      cosmetic: [
        "Show ingredient list clearly",
        "Include brand name and product name",
        "Capture manufacturing date if available",
        "Avoid glare on shiny packaging"
      ],
      skin: [
        "Clean your face before taking the photo",
        "Use natural lighting for best results",
        "Face the camera directly",
        "Remove makeup and accessories"
      ],
      hair: [
        "Use good lighting to show hair texture",
        "Include scalp area if relevant",
        "Tie back hair to show problem areas",
        "Take from multiple angles if needed"
      ]
    };
    return tips[category] || [
      "Ensure good lighting",
      "Keep item centered",
      "Make text clearly visible",
      "Hold device steady"
    ];
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (isNative) {
          // On native, first secure CAMERA permission via Capacitor so the
          // Android WebView allows getUserMedia.
          const ok = await ensurePermissions('camera');
          if (cancelled) return;
          if (!ok) {
            setCameraStatus('permission_denied');
            return;
          }
          // Location is still requested, but quietly — a "no" here must not
          // show an error over the camera.
          ensurePermissions('location', { silent: true }).catch(() => {});
        }
        // Use the same in-app webcam UI on both web and native so the
        // category framing, capture, flash and switch controls are identical.
        if (!cancelled) await checkWebCameraPermissions();
      } catch (err) {
        console.error('[camera] permission bootstrap failed:', err);
        if (!cancelled) setCameraStatus('error');
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNative]);


  const checkWebCameraPermissions = async () => {
    try {
      setCameraStatus('loading');
      
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatus('not_available');
        return;
      }

      // Probe access with loose constraints (strict sizes can fail on some
      // phones), retrying briefly if the camera is still held by a prior screen.
      let stream: MediaStream | null = null;
      let lastErr: any = null;
      for (let attempt = 0; attempt < 3 && !stream; attempt++) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facingMode } } });
        } catch (e: any) {
          lastErr = e;
          if (e?.name === 'NotAllowedError' || e?.name === 'NotFoundError') break;
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        }
      }
      if (!stream) throw lastErr ?? new Error('Camera unavailable');

      stream.getTracks().forEach(track => track.stop());
      // Give the OS a moment to release the camera before <Webcam> reopens it.
      await new Promise((r) => setTimeout(r, 150));
      webcamRetryRef.current = 0;
      setCameraStatus('ready');
    } catch (error: any) {
      console.error('Web camera permission error:', error?.name, error?.message ?? error);
      
      if (error?.name === 'NotAllowedError') {
        setCameraStatus('permission_denied');
      } else if (error?.name === 'NotFoundError') {
        setCameraStatus('not_available');
      } else {
        setCameraStatus('error');
      }
    }
  };

  const handleNativeCapture = async () => {
    if (!isNative || isCapturing || isProcessing) return;
    
    try {
      // Check permissions first using our enhanced permission manager
      const hasPermission = await ensurePermissions();
      if (!hasPermission) {
        toast({
          title: "❌ Camera permission required",
          description: "Please grant camera access to scan products",
          variant: "destructive"
        });
        return;
      }

      setIsCapturing(true);
      
      const image = await CapacitorCamera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera,
        correctOrientation: true,
        width: 1024,
        height: 1024
      });

      if (image.dataUrl) {
        await handleMobileImageUpload(image.dataUrl);
      }
    } catch (error) {
      console.error('Native capture error:', error);
      toast({
        title: "❌ Capture failed",
        description: "Please try again or use gallery",
        variant: "destructive"
      });
    } finally {
      setIsCapturing(false);
    }
  };

  const handleNativeGallery = async () => {
    if (!isNative || isCapturing || isProcessing) return;
    
    try {
      // Check permissions first
      const hasPermission = await ensurePermissions();
      if (!hasPermission) {
        toast({
          title: "❌ Gallery access required",
          description: "Please grant photo library access",
          variant: "destructive"
        });
        return;
      }
      
      setIsCapturing(true);
      
      const image = await CapacitorCamera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Photos,
        correctOrientation: true,
        width: 1024,
        height: 1024
      });

      if (image.dataUrl) {
        await handleMobileImageUpload(image.dataUrl);
      }
    } catch (error) {
      console.error('Native gallery error:', error);
      toast({
        title: "❌ Selection failed",
        description: "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsCapturing(false);
    }
  };

  const handleCapture = useCallback(async () => {
    // Always use the in-app webcam UI for capture (web + native) so the
    // category-framed viewport and overlay controls behave identically.

    if (!webcamRef.current || isCapturing || isProcessing) return;
    
    try {
      setIsCapturing(true);
      // Front camera has no LED: light the face with a bright screen flash.
      if (flashEnabled && !cam.torchOn) {
        setScreenFlash(true);
        await new Promise((r) => setTimeout(r, 250));
      }
      const imageSrc = await cam.applyZoomToShot(webcamRef.current.getScreenshot());
      setScreenFlash(false);
      if (cam.torchOn) void cam.setTorch(false);
      
      if (imageSrc) {
        await handleMobileImageUpload(imageSrc);
      }
    } catch (error) {
      console.error('Capture error:', error);
      toast({
        title: "❌ Capture failed",
        description: "Please try again",
        variant: "destructive"
      });
    } finally {
      setIsCapturing(false);
    }
  }, [handleMobileImageUpload, category, toast, isCapturing, isProcessing, isNative, flashEnabled, cam]);

  const handleFileSelect = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && !isProcessing) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const dataUrl = e.target?.result as string;
        if (dataUrl) {
          await handleMobileImageUpload(dataUrl);
        }
      };
      reader.readAsDataURL(file);
    }
  }, [handleMobileImageUpload, category, toast, isProcessing]);

  const switchCamera = () => {
    setFacingMode(prev => prev === 'environment' ? 'user' : 'environment');
    setCameraStatus('loading');
    setTimeout(() => checkWebCameraPermissions(), 100);
  };

  const openGallery = () => {
    if (isNative) {
      handleNativeGallery();
    } else if (galleryInputRef.current && !isProcessing) {
      galleryInputRef.current.click();
    }
  };

  const openCameraCapture = () => {
    if (!isNative && fileInputRef.current && !isProcessing) {
      fileInputRef.current.click();
    }
  };

  const toggleFlash = () => {
    const next = !flashEnabled;
    setFlashEnabled(next);
    if (cam.torchSupported) void cam.setTorch(next);
  };

  const retryCamera = async () => {
    webcamRetryRef.current = 0;
    setCameraStatus('loading');
    if (isNative) {
      // Request camera permission again using our permission manager
      const result = await requestPermissions('camera');
      if (result === 'granted') {
        setCameraStatus('ready');
      } else if (result === 'denied') {
        setCameraStatus('permission_denied');
      } else {
        setCameraStatus('error');
      }
    } else {
      checkWebCameraPermissions();
    }
  };

  const handleOpenAppSettings = () => {
    if (isNative) {
      openAppSettings();
    } else {
      toast({
        title: "📱 Camera Settings",
        description: "Please enable camera access in your browser settings and refresh the page",
      });
    }
  };

  // Show enhanced analysis loader overlay with upload progress
  if (showAnalysisLoader || isProcessing) {
    return (
      <AnalysisLoaderOverlay
        categoryPrimary={categoryColors.primary}
        message={getCategoryMessage()}
        uploadProgress={uploadProgress}
        onCancel={() => {
          setShowAnalysisLoader(false);
          onBack();
        }}
      />
    );
  }

  // Guard: while a handed-off image is still ramping up (before the loader
  // overlay takes over), render nothing — never let the live camera flash.
  if (pendingInitialData) {
    return null;
  }

  // Redesigned in-app scanner for modes that opt in. The legacy camera UI
  // below stays intact for all remaining categories.
  const REDESIGNED_MODES: ScannerMode[] = ["skin", "hair", "cosmetic", "medicine"];
  if (REDESIGNED_MODES.includes(category as ScannerMode)) {
    return (
      <MobileCameraScannerRedesign
        mode={category as ScannerMode}
        initialSource={initialSource}
        onCapture={async (dataUrl) => {
          await handleMobileImageUpload(dataUrl);
        }}
        onBack={onBack}
        isProcessing={isProcessing}
      />
    );
  }

  return (
    <div className="fixed inset-0 bg-black z-modal pb-24">
      {/* Enhanced Header with solid background */}
      <motion.div 
        initial={{ y: -50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="absolute top-0 left-0 right-0 z-20 bg-black/90 backdrop-blur-sm safe-area-top"
      >
        <div className="flex items-center justify-between p-4">
          <Button aria-label="Close"
            variant="ghost"
            size="icon"
            onClick={onBack}
            className="text-white hover:bg-white/30 rounded-full w-12 h-12 bg-black/50 border border-white/20"
          >
            <X className="w-6 h-6" />
          </Button>
          
          <div className="flex items-center gap-3">
            <div 
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: categoryColors.primary }}
            />
            <h1 className="text-white font-bold text-xl capitalize">
              {category} Scanner
            </h1>
            {!isOnline && <WifiOff className="w-5 h-5 text-red-400" />}
            {isOnline && <Wifi className="w-5 h-5 text-green-400" />}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowGuidance(!showGuidance)}
              className="text-white hover:bg-white/20 rounded-full px-3 py-1 text-xs bg-white/10"
            >
              Tips
            </Button>
          </div>
          
          <Button
            variant="ghost"
            size="icon"
            onClick={switchCamera}
            className="text-white hover:bg-white/30 rounded-full w-12 h-12 bg-black/50 border border-white/20"
            disabled={cameraStatus !== 'ready'}
          >
            <SwitchCamera className="w-6 h-6" />
          </Button>
        </div>
      </motion.div>

      {/* Full-screen Camera View */}
      <div className="absolute inset-0 z-10">
        {cameraStatus === 'ready' ? (
          <>
            <Webcam
              key={`${facingMode}-${webcamKey}`}
              ref={webcamRef}
              audio={false}
              mirrored={false}
              screenshotFormat="image/jpeg"
              videoConstraints={{
                facingMode,
                width: { ideal: 1920 },
                height: { ideal: 1080 }
              }}
              className="w-full h-full object-cover z-10"
              style={cam.videoStyle}
              onUserMedia={() => {
                setTimeout(cam.detect, 80);
                console.log('Camera ready');
                setCameraStatus('ready');
              }}
              onUserMediaError={(error: any) => {
                console.error('Camera error:', error?.name, error?.message ?? error);
                // The camera is often still busy for a moment right after the
                // permission probe released it (or the previous screen closed).
                // Retry quietly a few times before showing the error screen.
                if (webcamRetryRef.current < 3) {
                  webcamRetryRef.current += 1;
                  setTimeout(() => setWebcamKey((k) => k + 1), 400 * webcamRetryRef.current);
                  return;
                }
                if (error?.name === 'NotAllowedError') setCameraStatus('permission_denied');
                else setCameraStatus('error');
              }}
            />
            
            <div className="absolute inset-0 z-[15]" {...cam.pinchHandlers} />
            {screenFlash && <div className="absolute inset-0 z-[60] bg-white pointer-events-none" />}
            <div className="absolute left-1/2 -translate-x-1/2 bottom-[19rem] z-40 pointer-events-auto">
              <ZoomPills zoom={cam.zoom} onChange={cam.setZoom} />
            </div>

            {/* Simplified Frame Guide */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
              <div 
                className={`relative ${category === 'skin' ? 'w-72 h-96 rounded-full' : 'w-4/5 h-4/5 rounded-3xl max-w-md'}`}
              >
                {/* Main frame border */}
                <div 
                  className="absolute inset-0 border-2"
                  style={{ 
                    borderColor: categoryColors.primary,
                    borderRadius: category === "skin" ? "50%" : "1.5rem"
                  }}
                />
                
                {/* Corner markers for non-circular frames */}
                {category !== "skin" && (
                  <>
                    <div 
                      className="absolute top-0 left-0 w-8 h-8 border-l-4 border-t-4 rounded-tl-2xl"
                      style={{ borderColor: categoryColors.primary }}
                    />
                    <div 
                      className="absolute top-0 right-0 w-8 h-8 border-r-4 border-t-4 rounded-tr-2xl"
                      style={{ borderColor: categoryColors.primary }}
                    />
                    <div 
                      className="absolute bottom-0 left-0 w-8 h-8 border-l-4 border-b-4 rounded-bl-2xl"
                      style={{ borderColor: categoryColors.primary }}
                    />
                    <div 
                      className="absolute bottom-0 right-0 w-8 h-8 border-r-4 border-b-4 rounded-br-2xl"
                      style={{ borderColor: categoryColors.primary }}
                    />
                  </>
                )}

                {/* Center crosshair for precise positioning */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="relative">
                    <div 
                      className="w-6 h-0.5"
                      style={{ backgroundColor: categoryColors.primary }}
                    />
                    <div 
                      className="h-6 w-0.5 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
                      style={{ backgroundColor: categoryColors.primary }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Dismissible guidance overlay */}
            <AnimatePresence>
              {showGuidance && (
                <motion.div
                  initial={{ y: -50, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -50, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 100, damping: 15 }}
                  className="absolute top-20 left-4 right-4 z-20"
                >
                  <div className="bg-black/90 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-white font-semibold text-sm capitalize flex items-center gap-2">
                        <div 
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: categoryColors.primary }}
                        />
                        {category} Tips
                      </h3>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowGuidance(false)}
                        className="text-white hover:bg-white/20 rounded-full w-6 h-6 p-0"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                    
                    <div className="space-y-2">
                      {getTips().slice(0, 2).map((tip, index) => (
                        <div key={index} className="flex items-start gap-2">
                          <div 
                            className="w-1 h-1 rounded-full mt-2 flex-shrink-0"
                            style={{ backgroundColor: categoryColors.primary }}
                          />
                          <p className="text-white/90 text-xs leading-relaxed">
                            {tip}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        ) : (
          <div className="flex items-center justify-center bg-gradient-to-br from-gray-900 via-black to-gray-900 px-6 h-full">
            <div className="text-center text-white max-w-sm">
              {cameraStatus === 'loading' && (
                <>
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  >
                    <Loader2 className="w-16 h-16 mx-auto mb-4" style={{ color: categoryColors.primary }} />
                  </motion.div>
                  <h3 className="text-xl font-semibold mb-2">Initializing Camera...</h3>
                  <p className="text-gray-300">Setting up your {category} scanner</p>
                </>
              )}
              
              {cameraStatus === 'permission_denied' && (
                <>
                  <AlertCircle className="w-16 h-16 mx-auto mb-4 text-red-400" />
                  <h3 className="text-xl font-semibold mb-2">Camera Access Required</h3>
                  <p className="text-gray-300 mb-4">We need camera access to scan your {category}</p>
                  <div className="flex flex-col gap-2 items-stretch">
                    <Button onClick={handleOpenAppSettings} className="text-white" style={{ backgroundColor: categoryColors.primary }}>
                      Open Settings
                    </Button>
                    <Button onClick={retryCamera} variant="outline" className="bg-transparent text-white border-white hover:bg-white/10">
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Try Again
                    </Button>
                    <Button onClick={openGallery} variant="outline" className="bg-transparent text-white border-white hover:bg-white/10">
                      <Image className="w-4 h-4 mr-2" />
                      Use Gallery Instead
                    </Button>
                  </div>
                </>
              )}
              
              {cameraStatus === 'not_available' && (
                <>
                  <Smartphone className="w-16 h-16 mx-auto mb-4 text-yellow-400" />
                  <h3 className="text-xl font-semibold mb-2">Camera Not Available</h3>
                  <p className="text-gray-300 mb-4">Your device doesn't support camera access</p>
                  <Button onClick={openGallery} className="text-white" style={{ backgroundColor: categoryColors.primary }}>
                    <Image className="w-4 h-4 mr-2" />
                    Choose from Gallery
                  </Button>
                </>
              )}
              
              {cameraStatus === 'error' && (
                <>
                  <AlertCircle className="w-16 h-16 mx-auto mb-4 text-red-400" />
                  <h3 className="text-xl font-semibold mb-2">Camera Error</h3>
                  <p className="text-gray-300 mb-4">Something went wrong with the camera</p>
                  <div className="flex flex-col gap-2 items-stretch">
                    <Button onClick={retryCamera} className="text-white" style={{ backgroundColor: categoryColors.primary }}>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Retry Camera
                    </Button>
                    <Button onClick={openGallery} variant="outline" className="bg-transparent text-white border-white hover:bg-white/10">
                      <Image className="w-4 h-4 mr-2" />
                      Use Gallery Instead
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Direct camera overlay controls - only when camera is ready */}
      {cameraStatus === 'ready' && (
      <motion.div 
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="absolute bottom-20 left-0 right-0 p-6 z-30 pointer-events-none"
      >
        {/* Main capture button */}
        <div className="flex justify-center mb-6 pointer-events-auto">
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={handleCapture}
            disabled={isCapturing || isProcessing || cameraStatus !== 'ready' || !isOnline}
            className={`relative w-20 h-20 rounded-full bg-white border-4 shadow-xl ${(isCapturing || !isOnline) ? 'opacity-50' : ''} transition-all duration-200 touch-auto`}
            style={{ borderColor: categoryColors.primary, minWidth: '80px', minHeight: '80px' }}
          >
            <div className="w-full h-full rounded-full bg-white flex items-center justify-center">
              {isCapturing ? (
                <Loader2 className="w-8 h-8 animate-spin" style={{ color: categoryColors.primary }} />
              ) : (
                <Camera className="w-8 h-8" style={{ color: categoryColors.primary }} />
              )}
            </div>
          </motion.button>
        </div>

        {/* Action buttons directly on camera */}
        <div className="flex justify-center gap-4 pointer-events-auto">
          <Button
            onClick={openGallery}
            disabled={isProcessing}
            className="flex flex-col items-center gap-2 px-4 py-3 rounded-xl bg-white/95 hover:bg-white border border-white/50 text-black transition-all duration-200 shadow-lg backdrop-blur-sm touch-auto min-h-[64px]"
          >
            <Image className="w-5 h-5" />
            <span className="text-xs font-medium">Gallery</span>
          </Button>

          <Button
            onClick={toggleFlash}
            className={`flex flex-col items-center gap-2 px-4 py-3 rounded-xl transition-all duration-200 shadow-lg backdrop-blur-sm touch-auto min-h-[64px] ${
              flashEnabled 
                ? 'bg-yellow-100/95 hover:bg-yellow-200/95 text-yellow-800 border border-yellow-300/50' 
                : 'bg-white/95 hover:bg-white text-black border border-white/50'
            }`}
          >
            {flashEnabled ? 
              <Zap className="w-5 h-5" /> : 
              <ZapOff className="w-5 h-5" />
            }
            <span className="text-xs font-medium">Flash</span>
          </Button>

          {!isNative && (
            <Button
              onClick={openCameraCapture}
              disabled={isProcessing}
              className="flex flex-col items-center gap-2 px-4 py-3 rounded-xl bg-white/95 hover:bg-white border border-white/50 text-black transition-all duration-200 shadow-lg backdrop-blur-sm touch-auto min-h-[64px]"
            >
              <Upload className="w-5 h-5" />
              <span className="text-xs font-medium">Upload</span>
            </Button>
          )}
        </div>
      </motion.div>
      )}

      {/* Separate file inputs for camera and gallery */}
      {!isNative && (
        <>
          {/* Camera capture input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelect}
            className="hidden"
          />
          
          {/* Gallery selection input */}
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
          />
        </>
      )}
    </div>
  );
};