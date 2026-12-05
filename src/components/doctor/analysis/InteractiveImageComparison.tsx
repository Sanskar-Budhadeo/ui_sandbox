import { useState, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  Maximize2, 
  Split, 
  Layers, 
  Sliders,
  Download,
  Share2,
  Eye,
  EyeOff
} from 'lucide-react';

interface ImageComparisonProps {
  baselineImages: {
    url: string;
    zone: string;
    date: string;
  }[];
  followupImages: {
    url: string;
    zone: string;
    date: string;
  }[];
  treatmentData?: {
    treatments: string[];
    effectiveness_score: number;
    improvement_areas: string[];
  };
  onExport?: (mode: string) => void;
  onShare?: (images: string[]) => void;
}

export const InteractiveImageComparison = ({
  baselineImages,
  followupImages,
  treatmentData,
  onExport,
  onShare
}: ImageComparisonProps) => {
  const [viewMode, setViewMode] = useState<'side-by-side' | 'overlay' | 'slider'>('side-by-side');
  const [selectedZone, setSelectedZone] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(100);
  const [sliderPosition, setSliderPosition] = useState(50);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);

  const currentBaseline = baselineImages[selectedZone];
  const currentFollowup = followupImages[selectedZone];

  const handleZoomIn = useCallback(() => {
    setZoomLevel(prev => Math.min(prev + 25, 300));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoomLevel(prev => Math.max(prev - 25, 50));
  }, []);

  const handleReset = useCallback(() => {
    setZoomLevel(100);
    setSliderPosition(50);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  }, []);

  const getImprovementColor = (score: number) => {
    if (score >= 80) return 'text-scoring-excellent';
    if (score >= 60) return 'text-scoring-good';
    if (score >= 40) return 'text-scoring-average';
    if (score >= 20) return 'text-scoring-poor';
    return 'text-scoring-critical';
  };

  const zoneNames = [...new Set([...baselineImages.map(img => img.zone), ...followupImages.map(img => img.zone)])];

  return (
    <div ref={containerRef} className={`space-y-4 ${isFullscreen ? 'p-4 bg-background' : ''}`}>
      {/* Controls Header */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Eye className="w-5 h-5" />
              Image Comparison
              {treatmentData && (
                <Badge className={getImprovementColor(treatmentData.effectiveness_score)}>
                  {treatmentData.effectiveness_score}% improvement
                </Badge>
              )}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowAnnotations(!showAnnotations)}
              >
                {showAnnotations ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </Button>
              <Button size="sm" variant="outline" onClick={toggleFullscreen}>
                <Maximize2 className="w-4 h-4" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => onExport?.(viewMode)}>
                <Download className="w-4 h-4" />
              </Button>
              <Button size="sm" onClick={() => onShare?.([currentBaseline?.url, currentFollowup?.url])}>
                <Share2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Zone Selection */}
          <div className="flex flex-wrap gap-2">
            {zoneNames.map((zone, index) => (
              <Button
                key={zone}
                size="sm"
                variant={selectedZone === index ? "default" : "outline"}
                onClick={() => setSelectedZone(index)}
              >
                {zone}
              </Button>
            ))}
          </div>

          {/* View Mode Controls */}
          <Tabs value={viewMode} onValueChange={(value: any) => setViewMode(value)}>
            <TabsList>
              <TabsTrigger value="side-by-side" className="flex items-center gap-2">
                <Split className="w-4 h-4" />
                Side by Side
              </TabsTrigger>
              <TabsTrigger value="overlay" className="flex items-center gap-2">
                <Layers className="w-4 h-4" />
                Overlay
              </TabsTrigger>
              <TabsTrigger value="slider" className="flex items-center gap-2">
                <Sliders className="w-4 h-4" />
                Slider
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Zoom Controls */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={handleZoomOut}>
                <ZoomOut className="w-4 h-4" />
              </Button>
              <span className="text-sm font-medium w-12 text-center">{zoomLevel}%</span>
              <Button size="sm" variant="outline" onClick={handleZoomIn}>
                <ZoomIn className="w-4 h-4" />
              </Button>
            </div>
            <Button size="sm" variant="outline" onClick={handleReset}>
              <RotateCcw className="w-4 h-4" />
              Reset
            </Button>
            {viewMode === 'slider' && (
              <div className="flex-1 max-w-xs">
                <Slider
                  value={[sliderPosition]}
                  onValueChange={([value]) => setSliderPosition(value)}
                  max={100}
                  step={1}
                  className="w-full"
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Image Display */}
      <Card>
        <CardContent className="p-0">
          <div className="relative bg-muted/20 min-h-[500px] flex items-center justify-center overflow-hidden">
            {viewMode === 'side-by-side' && (
              <div className="flex w-full h-full">
                {/* Baseline Image */}
                <div className="flex-1 relative">
                  <div className="absolute top-4 left-4 z-10">
                    <Badge variant="secondary">
                      Baseline - {new Date(currentBaseline?.date).toLocaleDateString()}
                    </Badge>
                  </div>
                  {currentBaseline && (
                    <img
                      src={currentBaseline.url}
                      alt={`Baseline ${currentBaseline.zone}`}
                      className="w-full h-full object-contain"
                      style={{ transform: `scale(${zoomLevel / 100})` }}
                    />
                  )}
                </div>
                
                {/* Separator */}
                <div className="w-px bg-border"></div>
                
                {/* Follow-up Image */}
                <div className="flex-1 relative">
                  <div className="absolute top-4 left-4 z-10">
                    <Badge variant="secondary">
                      Follow-up - {new Date(currentFollowup?.date).toLocaleDateString()}
                    </Badge>
                  </div>
                  {currentFollowup && (
                    <img
                      src={currentFollowup.url}
                      alt={`Follow-up ${currentFollowup.zone}`}
                      className="w-full h-full object-contain"
                      style={{ transform: `scale(${zoomLevel / 100})` }}
                    />
                  )}
                </div>
              </div>
            )}

            {viewMode === 'overlay' && (
              <div className="relative w-full h-full">
                {/* Baseline Image (Background) */}
                {currentBaseline && (
                  <img
                    src={currentBaseline.url}
                    alt={`Baseline ${currentBaseline.zone}`}
                    className="absolute inset-0 w-full h-full object-contain opacity-60"
                    style={{ transform: `scale(${zoomLevel / 100})` }}
                  />
                )}
                
                {/* Follow-up Image (Foreground) */}
                {currentFollowup && (
                  <img
                    src={currentFollowup.url}
                    alt={`Follow-up ${currentFollowup.zone}`}
                    className="absolute inset-0 w-full h-full object-contain opacity-80"
                    style={{ transform: `scale(${zoomLevel / 100})` }}
                  />
                )}
                
                {/* Legend */}
                <div className="absolute top-4 left-4 space-y-2">
                  <Badge variant="secondary" className="opacity-60">
                    Baseline - {new Date(currentBaseline?.date).toLocaleDateString()}
                  </Badge>
                  <Badge variant="secondary" className="opacity-80">
                    Follow-up - {new Date(currentFollowup?.date).toLocaleDateString()}
                  </Badge>
                </div>
              </div>
            )}

            {viewMode === 'slider' && (
              <div className="relative w-full h-full overflow-hidden">
                {/* Follow-up Image (Full) */}
                {currentFollowup && (
                  <img
                    src={currentFollowup.url}
                    alt={`Follow-up ${currentFollowup.zone}`}
                    className="absolute inset-0 w-full h-full object-contain"
                    style={{ transform: `scale(${zoomLevel / 100})` }}
                  />
                )}
                
                {/* Baseline Image (Clipped) */}
                {currentBaseline && (
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ width: `${sliderPosition}%` }}
                  >
                    <img
                      src={currentBaseline.url}
                      alt={`Baseline ${currentBaseline.zone}`}
                      className="w-full h-full object-contain"
                      style={{ 
                        transform: `scale(${zoomLevel / 100})`,
                        width: `${10000 / sliderPosition}%`
                      }}
                    />
                  </div>
                )}
                
                {/* Slider Line */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-primary z-10"
                  style={{ left: `${sliderPosition}%` }}
                >
                  <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                    <Sliders className="w-4 h-4 text-primary-foreground" />
                  </div>
                </div>
                
                {/* Labels */}
                <div className="absolute top-4 left-4">
                  <Badge variant="secondary">
                    Baseline - {new Date(currentBaseline?.date).toLocaleDateString()}
                  </Badge>
                </div>
                <div className="absolute top-4 right-4">
                  <Badge variant="secondary">
                    Follow-up - {new Date(currentFollowup?.date).toLocaleDateString()}
                  </Badge>
                </div>
              </div>
            )}

            {/* Treatment Annotations */}
            {showAnnotations && treatmentData && (
              <div className="absolute bottom-4 right-4 max-w-xs">
                <Card className="bg-background/90 backdrop-blur-sm">
                  <CardContent className="p-3 space-y-2">
                    <div className="text-sm font-medium">Treatment Applied</div>
                    <div className="flex flex-wrap gap-1">
                      {treatmentData.treatments.map((treatment, index) => (
                        <Badge key={index} variant="outline" className="text-xs">
                          {treatment}
                        </Badge>
                      ))}
                    </div>
                    {treatmentData.improvement_areas.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-xs text-muted-foreground">Improvement Areas:</div>
                        <div className="flex flex-wrap gap-1">
                          {treatmentData.improvement_areas.map((area, index) => (
                            <Badge key={index} variant="secondary" className="text-xs bg-scoring-good-light text-scoring-good">
                              {area}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};