import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Camera, Loader2, Eye, EyeOff } from 'lucide-react';
import { FacialZoneDiagram } from '../FacialZoneDiagram';
import { ScalpZoneDiagram } from '../ScalpZoneDiagram';
import type { DigitalTwinPin } from '@/hooks/useDigitalTwin';
import { motion } from 'framer-motion';

interface TwinCanvasProps {
  modelType: 'face' | 'scalp';
  hasActiveModel: boolean;
  isCreatingFromImage: boolean;
  isMobile: boolean;
  pins: DigitalTwinPin[];
  selectedZone: string | null;
  hoveredZone: string | null;
  onZoneClick: (zoneId: string) => void;
  onZoneHover: (zoneId: string | null) => void;
  onPinClick: (pin: DigitalTwinPin) => void;
  onSvgAddPin: (zoneId: string) => void;
  onStartGuidedScan: () => void;
  referenceImageUrl?: string | null;
}

export const TwinCanvas: React.FC<TwinCanvasProps> = ({
  modelType, hasActiveModel, isCreatingFromImage, isMobile,
  pins, selectedZone,
  onZoneClick, onPinClick, onSvgAddPin, onStartGuidedScan,
  referenceImageUrl,
}) => {
  const [photoVisible, setPhotoVisible] = useState(true);
  const [photoOpacity, setPhotoOpacity] = useState(50);
  const effectiveOpacity = photoVisible ? photoOpacity / 100 : 0;

  return (
    <Card className="lg:col-span-2 overflow-hidden border-border/50 h-full flex flex-col">
      <CardContent className="p-0 flex-1 min-h-0 flex flex-col">
        {!hasActiveModel ? (
          <motion.div
            className="flex flex-col items-center justify-center flex-1 text-muted-foreground gap-4"
            style={{ background: 'radial-gradient(ellipse at center, hsl(var(--muted) / 0.3) 0%, transparent 70%)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          >
            {isCreatingFromImage ? (
              <>
                <Loader2 className="h-12 w-12 animate-spin text-primary" />
                <p className="text-sm font-medium">Analyzing image with AI...</p>
                <p className="text-xs text-muted-foreground">Detecting landmarks and clinical findings</p>
              </>
            ) : (
              <>
                <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
                  <Camera className="h-8 w-8 opacity-30" />
                </div>
                <div className="text-center space-y-1 px-4">
                  <p className="text-sm font-medium">Start a Guided Scan or upload a photo</p>
                  <p className="text-xs max-w-sm text-muted-foreground">
                    The guided scan captures 5 angles for comprehensive mapping with AI analysis.
                  </p>
                </div>
                <Button size="sm" onClick={onStartGuidedScan}>
                  <Camera className="h-4 w-4 mr-1" />
                  Start Guided Scan
                </Button>
              </>
            )}
          </motion.div>
        ) : (
          <div
            className="relative flex-1 min-h-0"
            style={{ background: 'radial-gradient(ellipse at 50% 40%, hsl(var(--muted) / 0.2) 0%, hsl(var(--background)) 70%)' }}
          >
            {/* Photo overlay controls */}
            {referenceImageUrl && (
              <div className={`absolute z-20 flex items-center gap-2 bg-card/80 backdrop-blur-md rounded-lg px-3 py-1.5 border border-border/50 shadow-sm ${isMobile ? 'bottom-3 left-3 right-3' : 'top-3 right-3'}`}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setPhotoVisible(!photoVisible)}
                  className="h-7 w-7"
                >
                  {photoVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </Button>
                <Slider
                  value={[photoOpacity]}
                  onValueChange={([v]) => setPhotoOpacity(v)}
                  min={0} max={100} step={5}
                  className="flex-1 min-w-[60px] max-w-[120px]"
                  disabled={!photoVisible}
                />
                <span className="text-[10px] text-muted-foreground w-7 text-right">{photoOpacity}%</span>
              </div>
            )}

            {/* SVG zone diagram */}
            <motion.div
              className="relative z-10 flex items-center justify-center h-full p-2 sm:p-4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4 }}
            >
              <div className="w-full max-w-[380px] h-full flex items-center">
                {modelType === 'face' ? (
                  <FacialZoneDiagram
                    pins={pins}
                    selectedZone={selectedZone}
                    onZoneClick={onZoneClick}
                    onPinClick={onPinClick}
                    onAddPin={onSvgAddPin}
                    referenceImageUrl={referenceImageUrl}
                    imageOpacity={effectiveOpacity}
                  />
                ) : (
                  <ScalpZoneDiagram
                    pins={pins}
                    selectedZone={selectedZone}
                    onZoneClick={onZoneClick}
                    onPinClick={onPinClick}
                    onAddPin={onSvgAddPin}
                    referenceImageUrl={referenceImageUrl}
                    imageOpacity={effectiveOpacity}
                  />
                )}
              </div>
            </motion.div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
