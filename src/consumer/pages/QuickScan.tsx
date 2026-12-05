import AnalysisProgressOverlay from "@/consumer/components/scan/AnalysisProgressOverlay";
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '../hooks/useAuth';
import { NativeCameraInterface } from '@/components/mobile/NativeCameraInterface';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MobileHeader } from '@/components/mobile/MobileHeader';
import { ArrowLeft, Zap, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';

import { useMobileDetection } from '@/hooks/useMobileDetection';

interface QuickScanResult {
  compatible: boolean;
  confidence: number;
  reason: string;
  product_name: string;
  product_type: 'skincare' | 'haircare' | 'cosmetic';
  warnings?: string[];
  tips?: string[];
}

const QuickScan = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const { isMobile } = useMobileDetection();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<QuickScanResult | null>(null);
  const [scannedImage, setScannedImage] = useState<string | null>(null);

  const handlePhotoTaken = async (photoUri: string) => {
    if (!user) return;
    
    setScannedImage(photoUri);
    setIsAnalyzing(true);
    
    try {
      console.log('🔍 Starting quick compatibility scan...');
      
      // Convert image to base64
      const response = await fetch(photoUri);
      const blob = await response.blob();
      const base64 = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          resolve(result.split(',')[1]);
        };
        reader.readAsDataURL(blob);
      });

      // Call edge function for quick analysis
      const { data, error } = await supabase.functions.invoke('quick-compatibility-check', {
        body: {
          imageBase64: base64,
          userId: user.id
        }
      });

      if (error) {
        throw error;
      }

      if (!data.success) {
        throw new Error(data.error || 'Analysis failed');
      }

      setResult(data.result);

    } catch (error) {
      console.error('❌ Quick scan error:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const resetScan = () => {
    setResult(null);
    setScannedImage(null);
  };

  const getResultIcon = () => {
    if (!result) return null;
    
    if (result.compatible) {
      return <CheckCircle className="h-8 w-8 text-green-500" />;
    } else if (result.confidence < 0.7) {
      return <AlertTriangle className="h-8 w-8 text-yellow-500" />;
    } else {
      return <XCircle className="h-8 w-8 text-red-500" />;
    }
  };

  const getResultColor = () => {
    if (!result) return 'primary';
    
    if (result.compatible) {
      return 'green';
    } else if (result.confidence < 0.7) {
      return 'yellow';
    } else {
      return 'red';
    }
  };

  return (
    <div className="w-full bg-gradient-to-br from-background via-muted/30 to-background pb-16">
      {isMobile ? (
        <MobileHeader 
          title="Quick Check" 
          showBackButton={true}
        />
      ) : (
        <div className="container mx-auto px-4 py-8">
          <Button
            variant="ghost"
            onClick={() => navigate('/dashboard')}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
        </div>
      )}
      
      <div className={`px-4 pt-6 space-y-6 ${isMobile ? 'my-[54px]' : 'max-w-2xl mx-auto'}`}>
        {!result && !isAnalyzing && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-gradient-to-br from-primary/20 to-primary/30 rounded-2xl flex items-center justify-center mx-auto">
                <Zap className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h1 className="sr-only">Compatibility Check</h1>
                <p className="text-muted-foreground">
                  Scan any product to check if it suits your skin or hair
                </p>
              </div>
            </div>

            <NativeCameraInterface
              onPhotoTaken={handlePhotoTaken}
              category="cosmetic"
            />
          </motion.div>
        )}

        <AnalysisProgressOverlay open={isAnalyzing} title="Checking against your profile…" />
        {false && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center py-16 space-y-6"
          >
            <div className="relative">
              <div className="w-20 h-20 bg-gradient-to-br from-primary/20 to-primary/30 rounded-2xl animate-pulse flex items-center justify-center">
                <Zap className="h-10 w-10 text-primary animate-bounce" />
              </div>
            </div>
            <div className="text-center">
              <h2 className="text-xl font-bold text-foreground mb-2">
                Analyzing Compatibility
              </h2>
              <p className="text-muted-foreground">
                Checking against your profile...
              </p>
            </div>
            <div className="flex gap-2">
              <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{animationDelay: '0.1s'}}></div>
              <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
            </div>
          </motion.div>
        )}

        {result && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            <Card className={`border-2 ${
              result.compatible 
                ? 'border-green-200 bg-green-50/50 dark:border-green-800 dark:bg-green-900/20'
                : result.confidence < 0.7
                ? 'border-yellow-200 bg-yellow-50/50 dark:border-yellow-800 dark:bg-yellow-900/20'
                : 'border-red-200 bg-red-50/50 dark:border-red-800 dark:bg-red-900/20'
            }`}>
              <CardContent className="pt-6">
                <div className="text-center space-y-4">
                  <div className="flex justify-center">
                    {getResultIcon()}
                  </div>
                  
                  <div>
                    <h2 className="text-xl font-bold text-foreground mb-2">
                      {result.compatible ? 'Compatible!' : 'Not Recommended'}
                    </h2>
                    <p className="text-sm text-muted-foreground mb-2">
                      {result.product_name}
                    </p>
                    <p className="text-muted-foreground">
                      {result.reason}
                    </p>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    Confidence: {Math.round(result.confidence)}%
                  </div>
                </div>

                {result.warnings && result.warnings.length > 0 && (
                  <div className="mt-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                    <h4 className="font-semibold text-yellow-800 dark:text-yellow-200 mb-2 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      Warnings
                    </h4>
                    <ul className="text-sm text-yellow-700 dark:text-yellow-300 space-y-1">
                      {result.warnings.map((warning, index) => (
                        <li key={index}>• {warning}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.tips && result.tips.length > 0 && (
                  <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
                    <h4 className="font-semibold text-blue-800 dark:text-blue-200 mb-2">
                      Tips
                    </h4>
                    <ul className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
                      {result.tips.map((tip, index) => (
                        <li key={index}>• {tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex gap-3">
              <Button
                onClick={resetScan}
                variant="outline"
                className="flex-1"
              >
                Scan Another
              </Button>
              <Button
                onClick={() => navigate('/scan')}
                className="flex-1"
              >
                Full Analysis
              </Button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default QuickScan;