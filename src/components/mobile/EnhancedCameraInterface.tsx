
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Image, AlertTriangle, Settings, RefreshCw, RotateCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useNativeCamera } from '@/hooks/useNativeCamera';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useNativeFeatures } from '@/hooks/useNativeFeatures';

interface EnhancedCameraInterfaceProps {
  onPhotoTaken: (photoUri: string) => void;
  category?: string;
}

type CameraStatus = 'loading' | 'ready' | 'permission_denied' | 'not_available' | 'error';

export const EnhancedCameraInterface = ({ onPhotoTaken, category }: EnhancedCameraInterfaceProps) => {
  const { capturePhoto, selectFromGallery, isCapturing } = useNativeCamera();
  const { hapticFeedback } = useNativeFeatures();
  const { toast } = useToast();
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('loading');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  useEffect(() => {
    checkCameraPermissions();
  }, []);

  const checkCameraPermissions = async () => {
    try {
      // Check if camera is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatus('not_available');
        setErrorMessage('Camera is not available on this device');
        return;
      }

      // Request camera permission
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      
      // If we get here, camera is available and permission granted
      stream.getTracks().forEach(track => track.stop()); // Stop the stream
      setCameraStatus('ready');
    } catch (error: any) {
      console.error('Camera permission error:', error);
      
      if (error.name === 'NotAllowedError') {
        setCameraStatus('permission_denied');
        setErrorMessage('Camera permission was denied. Please allow camera access to use this feature.');
      } else if (error.name === 'NotFoundError') {
        setCameraStatus('not_available');
        setErrorMessage('No camera found on this device.');
      } else {
        setCameraStatus('error');
        setErrorMessage('Camera access failed. Please try again.');
      }
    }
  };

  const handleCapturePhoto = async () => {
    if (cameraStatus !== 'ready') {
      await checkCameraPermissions();
      return;
    }

    await hapticFeedback.medium();
    const photoUri = await capturePhoto(90);
    
    if (photoUri) {
      await hapticFeedback.success();
      setPreviewPhoto(photoUri);
    } else {
      await hapticFeedback.error();
      toast({
        title: "Capture failed",
        description: "Unable to capture photo. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleSelectFromGallery = async () => {
    await hapticFeedback.light();
    const photoUri = await selectFromGallery();
    
    if (photoUri) {
      await hapticFeedback.success();
      setPreviewPhoto(photoUri);
    } else {
      await hapticFeedback.error();
      toast({
        title: "Selection failed",
        description: "Unable to select photo. Please try again.",
        variant: "destructive"
      });
    }
  };

  const getCategoryColors = () => {
    const colors = {
      medicine: "from-medicine-primary to-purple-600",
      cosmetic: "from-cosmetic-primary to-blue-600",
      skin: "from-skin-primary to-green-600",
      hair: "from-hair-primary to-orange-600"
    };
    return colors[category as keyof typeof colors] || "from-gray-600 to-gray-800";
  };

  const renderCameraError = () => (
    <Card className="border-2 border-dashed border-red-300 bg-red-50">
      <CardContent className="p-6 text-center">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-red-900 mb-2">Camera Access Issue</h3>
        <p className="text-red-700 mb-4">{errorMessage}</p>
        
        {cameraStatus === 'permission_denied' && (
          <Alert className="mb-4 border-red-200 bg-red-50">
            <Settings className="h-4 w-4" />
            <AlertDescription className="text-red-800">
              To enable camera access:
              <br />1. Open your browser settings
              <br />2. Find site permissions
              <br />3. Allow camera access for this site
            </AlertDescription>
          </Alert>
        )}
        
        <div className="space-y-3">
          <Button
            onClick={checkCameraPermissions}
            variant="outline"
            className="w-full border-red-300 text-red-700 hover:bg-red-100"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
          
          <Button
            onClick={handleSelectFromGallery}
            disabled={isCapturing}
            className="w-full bg-red-600 hover:bg-red-700 text-white"
          >
            <Image className="mr-2 h-4 w-4" />
            Choose from Gallery Instead
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  if (cameraStatus === 'loading') {
    return (
      <div className="space-y-6 p-6">
        <div className="text-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="w-12 h-12 mx-auto mb-4"
          >
            <Camera className="w-12 h-12 text-gray-400" />
          </motion.div>
          <p className="text-gray-600">Checking camera permissions...</p>
        </div>
      </div>
    );
  }

  if (cameraStatus !== 'ready') {
    return (
      <div className="space-y-6 p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <h2 className="text-2xl font-bold mb-2">Capture Your {category || 'Product'}</h2>
          <p className="text-gray-600 mb-6">
            We need camera access to analyze your items effectively.
          </p>
        </motion.div>
        {renderCameraError()}
      </div>
    );
  }

  if (previewPhoto) {
    return (
      <div className="space-y-4 p-4">
        <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-black border border-border shadow-lg">
          <img src={previewPhoto} alt="Captured preview" className="w-full h-full object-cover" />
          <div className="absolute top-3 left-3 bg-black/70 backdrop-blur-md text-white px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 shadow-sm">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            Photo Ready
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1 h-12 text-sm font-semibold"
            onClick={() => setPreviewPhoto(null)}
          >
            <RotateCcw className="mr-2 h-4 w-4" />
            Retake Photo
          </Button>
          <Button
            className={`flex-1 h-12 bg-gradient-to-r ${getCategoryColors()} text-white text-sm font-semibold shadow-md`}
            onClick={() => onPhotoTaken(previewPhoto)}
          >
            <Sparkles className="mr-2 h-4 w-4" />
            Analyze Photo
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h2 className="text-2xl font-bold mb-2">Capture Your {category || 'Product'}</h2>
        <p className="text-gray-600">
          Take a clear photo or select from your gallery for the best analysis results.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 gap-4">
        <motion.div
          whileTap={{ scale: 0.98 }}
          className="w-full"
        >
          <Card className="border-2 border-dashed border-gray-300 hover:border-gray-400 transition-colors">
            <CardContent className="p-8">
              <Button
                onClick={handleCapturePhoto}
                disabled={isCapturing}
                className={`w-full h-20 bg-gradient-to-r ${getCategoryColors()} text-white text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300 group`}
                size="lg"
              >
                <Camera className="mr-3 h-8 w-8 group-hover:scale-110 transition-transform" />
                {isCapturing ? 'Capturing...' : 'Take Photo'}
              </Button>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          whileTap={{ scale: 0.98 }}
          className="w-full"
        >
          <Card className="border-2 border-gray-200 hover:border-gray-300 transition-colors">
            <CardContent className="p-8">
              <Button
                onClick={handleSelectFromGallery}
                disabled={isCapturing}
                variant="outline"
                className="w-full h-20 border-2 text-lg font-semibold hover:bg-gray-50 transition-all duration-300 group"
                size="lg"
              >
                <Image className="mr-3 h-8 w-8 group-hover:scale-110 transition-transform" />
                {isCapturing ? 'Selecting...' : 'Choose from Gallery'}
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="bg-blue-50 border border-blue-200 rounded-lg p-4"
      >
        <h3 className="font-medium text-blue-900 mb-2">📱 Camera Tips</h3>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• Ensure good lighting for better results</li>
          <li>• Hold the device steady when capturing</li>
          <li>• Photos are processed securely on your device</li>
          <li>• Tap and hold camera button for burst mode</li>
        </ul>
      </motion.div>
    </div>
  );
};
