
import React, { useState, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Camera, Upload, AlertTriangle, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface MobileCameraInterfaceProps {
  onPhotoTaken: (photoUri: string) => void;
  category?: string;
  onBack?: () => void;
}

export const MobileCameraInterface = ({ onPhotoTaken, category, onBack }: MobileCameraInterfaceProps) => {
  const [cameraError, setCameraError] = useState<string>('');
  const [isCapturing, setIsCapturing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const getCategoryColors = () => {
    const colors = {
      medicine: "from-medicine-primary to-purple-600",
      cosmetic: "from-cosmetic-primary to-blue-600",
      skin: "from-skin-primary to-green-600",
      hair: "from-hair-primary to-orange-600"
    };
    return colors[category as keyof typeof colors] || "from-gray-600 to-gray-800";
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
    return tips[category as keyof typeof tips] || [
      "Ensure good lighting",
      "Keep item centered",
      "Make text clearly visible",
      "Hold device steady"
    ];
  };

  const handleFileSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setIsCapturing(true);
      
      // Create a data URL for the file
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;
        if (dataUrl) {
          onPhotoTaken(dataUrl);
        }
        setIsCapturing(false);
      };
      reader.onerror = () => {
        toast({
          title: "Error",
          description: "Failed to read the selected file.",
          variant: "destructive"
        });
        setIsCapturing(false);
      };
      reader.readAsDataURL(file);
    }
  }, [onPhotoTaken, toast]);

  const triggerFileSelect = (accept: string = "image/*") => {
    if (fileInputRef.current) {
      fileInputRef.current.accept = accept;
      fileInputRef.current.click();
    }
  };

  const handleCameraCapture = () => {
    // For mobile browsers, use file input with camera capture
    triggerFileSelect("image/*");
  };

  const handleGallerySelect = () => {
    triggerFileSelect("image/*");
  };

  return (
    <div className="min-h-screen bg-white pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white border-b px-4 py-3 flex items-center">
        {onBack && (
          <Button variant="ghost" size="sm" onClick={onBack} className="mr-3">
            <X className="w-5 h-5" />
          </Button>
        )}
        <h1 className="text-lg font-semibold">Capture {category || 'Product'}</h1>
      </div>

      <div className="p-4 space-y-6">
        {/* Instructions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-6"
        >
          <h2 className="text-xl font-bold mb-2">Take a Clear Photo</h2>
          <p className="text-gray-600">
            Position your {category || 'product'} in good lighting for the best analysis results.
          </p>
        </motion.div>

        {/* Camera Actions */}
        <div className="space-y-4">
          {/* Primary Camera Button */}
          <motion.div whileTap={{ scale: 0.98 }}>
            <Card className="border-2 border-dashed border-gray-300 hover:border-gray-400 transition-colors">
              <CardContent className="p-6">
                <Button
                  onClick={handleCameraCapture}
                  disabled={isCapturing}
                  className={`w-full h-16 bg-gradient-to-r ${getCategoryColors()} text-white text-lg font-semibold shadow-lg hover:shadow-xl transition-all duration-300`}
                  size="lg"
                >
                  <Camera className="mr-3 h-7 w-7" />
                  {isCapturing ? 'Processing...' : 'Open Camera'}
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          {/* Gallery Button */}
          <motion.div whileTap={{ scale: 0.98 }}>
            <Card className="border-2 border-gray-200 hover:border-gray-300 transition-colors">
              <CardContent className="p-6">
                <Button
                  onClick={handleGallerySelect}
                  disabled={isCapturing}
                  variant="outline"
                  className="w-full h-16 border-2 text-lg font-semibold hover:bg-gray-50 transition-all duration-300"
                  size="lg"
                >
                  <Upload className="mr-3 h-7 w-7" />
                  {isCapturing ? 'Processing...' : 'Choose from Gallery'}
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Tips Section */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className={`border rounded-xl p-4 ${
            category === 'medicine' ? 'bg-medicine-light/20 border-medicine-primary/30' :
            category === 'cosmetic' ? 'bg-cosmetic-light/20 border-cosmetic-primary/30' :
            category === 'skin' ? 'bg-skin-light/20 border-skin-primary/30' :
            category === 'hair' ? 'bg-hair-light/20 border-hair-primary/30' :
            'bg-blue-50 border-blue-200'
          }`}
        >
          <h3 className={`font-semibold mb-3 flex items-center ${
            category === 'medicine' ? 'text-medicine-primary' :
            category === 'cosmetic' ? 'text-cosmetic-primary' :
            category === 'skin' ? 'text-skin-primary' :
            category === 'hair' ? 'text-hair-primary' :
            'text-blue-900'
          }`}>
            <Camera className="w-4 h-4 mr-2" />
            {category ? `${category.charAt(0).toUpperCase() + category.slice(1)} ` : ''}Photography Tips
          </h3>
          <ul className={`text-sm space-y-2 ${
            category === 'medicine' ? 'text-medicine-primary/80' :
            category === 'cosmetic' ? 'text-cosmetic-primary/80' :
            category === 'skin' ? 'text-skin-primary/80' :
            category === 'hair' ? 'text-hair-primary/80' :
            'text-blue-800'
          }`}>
            {getTips().map((tip, index) => (
              <li key={index} className="flex items-start">
                <span className={`w-2 h-2 rounded-full mt-2 mr-3 flex-shrink-0 ${
                  category === 'medicine' ? 'bg-medicine-primary/60' :
                  category === 'cosmetic' ? 'bg-cosmetic-primary/60' :
                  category === 'skin' ? 'bg-skin-primary/60' :
                  category === 'hair' ? 'bg-hair-primary/60' :
                  'bg-blue-400'
                }`}></span>
                {tip}
              </li>
            ))}
          </ul>
        </motion.div>

        {/* Error Display */}
        {cameraError && (
          <Alert className="border-red-200 bg-red-50">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              {cameraError}
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelect}
        className="hidden"
      />
    </div>
  );
};
