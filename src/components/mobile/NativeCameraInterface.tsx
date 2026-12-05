
import React from 'react';
import { motion } from 'framer-motion';
import { Camera, Image, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useNativeCamera } from '@/hooks/useNativeCamera';
import { useToast } from '@/hooks/use-toast';

interface NativeCameraInterfaceProps {
  onPhotoTaken: (photoUri: string) => void;
  category?: string;
}

export const NativeCameraInterface = ({ onPhotoTaken, category }: NativeCameraInterfaceProps) => {
  const { capturePhoto, selectFromGallery, isCapturing } = useNativeCamera();
  const { toast } = useToast();

  const handleCapturePhoto = async () => {
    const photoUri = await capturePhoto(90);
    if (photoUri) {
      onPhotoTaken(photoUri);
    } else {
      toast({
        title: "Capture failed",
        description: "Unable to capture photo. Please try again.",
        variant: "destructive"
      });
    }
  };

  const handleSelectFromGallery = async () => {
    const photoUri = await selectFromGallery();
    if (photoUri) {
      onPhotoTaken(photoUri);
    } else {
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

  return (
    <div className="space-y-6 p-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h2 className="text-2xl font-bold mb-2">Capture Your {category || 'Product'}</h2>
        <p className="text-gray-600">
          Take a clear photo for the best analysis results.
        </p>
      </motion.div>

      <div className="grid grid-cols-1">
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
                <Zap className="ml-3 h-6 w-6 group-hover:rotate-12 transition-transform" />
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
        <h3 className="font-medium text-blue-900 mb-2">📱 Native Camera Tips</h3>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• Photos are automatically saved to your device</li>
          <li>• Tap and hold to access advanced camera settings</li>
          <li>• Your privacy is protected - images stay on your device</li>
          <li>• Haptic feedback confirms successful captures</li>
        </ul>
      </motion.div>
    </div>
  );
};
