/**
 * ComparisonSlider Component
 * 
 * Before/after image comparison with interactive slider.
 * Used across all report types for visualizing treatment progress.
 */

import React, { useState, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { GitCompare, Calendar, TrendingUp, TrendingDown, Minus, Maximize2, Minimize2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export interface ComparisonSliderProps {
  beforeImage: string;
  afterImage: string;
  beforeDate: string;
  afterDate: string;
  keyChanges?: string[];
  improvementScore?: number;
  title?: string;
}

const formatDate = (dateString: string): string => {
  try {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return dateString;
  }
};

const getImprovementBadge = (score: number | undefined) => {
  if (score === undefined) return null;
  
  if (score > 10) {
    return { 
      icon: TrendingUp, 
      color: 'bg-scoring-excellent text-white', 
      label: `+${score}% Improved` 
    };
  }
  if (score > 0) {
    return { 
      icon: TrendingUp, 
      color: 'bg-scoring-good text-white', 
      label: `+${score}% Improved` 
    };
  }
  if (score === 0) {
    return { 
      icon: Minus, 
      color: 'bg-muted text-muted-foreground', 
      label: 'No Change' 
    };
  }
  return { 
    icon: TrendingDown, 
    color: 'bg-scoring-poor text-white', 
    label: `${score}% Worsened` 
  };
};

export const ComparisonSlider: React.FC<ComparisonSliderProps> = ({
  beforeImage,
  afterImage,
  beforeDate,
  afterDate,
  keyChanges = [],
  improvementScore,
  title = 'Treatment Progress Comparison'
}) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback(() => {
    setIsDragging(true);
  }, []);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  }, [isDragging]);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.touches[0].clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  }, []);

  const improvementBadge = getImprovementBadge(improvementScore);

  const SliderContent = () => (
    <div 
      ref={containerRef}
      className="relative w-full aspect-square md:aspect-video overflow-hidden rounded-lg bg-muted cursor-ew-resize select-none"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleMouseUp}
    >
      {/* After Image (Full) */}
      <img
        src={afterImage}
        alt="After treatment"
        className="absolute inset-0 w-full h-full object-cover"
        draggable={false}
      />
      
      {/* Before Image (Clipped) */}
      <div 
        className="absolute inset-0 overflow-hidden"
        style={{ width: `${sliderPosition}%` }}
      >
        <img
          src={beforeImage}
          alt="Before treatment"
          className="absolute inset-0 w-full h-full object-cover"
          style={{ 
            width: `${100 / (sliderPosition / 100)}%`,
            maxWidth: 'none'
          }}
          draggable={false}
        />
      </div>
      
      {/* Slider Handle */}
      <div 
        className="absolute top-0 bottom-0 w-1 bg-white shadow-lg cursor-ew-resize"
        style={{ left: `${sliderPosition}%`, transform: 'translateX(-50%)' }}
        onMouseDown={handleMouseDown}
        onTouchStart={handleMouseDown}
      >
        {/* Handle Circle */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center">
          <GitCompare className="w-4 h-4 text-primary" />
        </div>
      </div>
      
      {/* Labels */}
      <div className="absolute top-2 left-2 px-2 py-1 bg-black/60 text-white text-xs rounded">
        Before
      </div>
      <div className="absolute top-2 right-2 px-2 py-1 bg-black/60 text-white text-xs rounded">
        After
      </div>
    </div>
  );

  return (
    <>
      <Card className="border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-primary" />
              {title}
            </CardTitle>
            <div className="flex items-center gap-2">
              {improvementBadge && (
                <Badge className={improvementBadge.color}>
                  <improvementBadge.icon className="w-3 h-3 mr-1" />
                  {improvementBadge.label}
                </Badge>
              )}
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setIsFullscreen(true)}
              >
                <Maximize2 className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-4">
          {/* Date Range */}
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="w-4 h-4" />
              <span>{formatDate(beforeDate)}</span>
            </div>
            <div className="flex-1 mx-4 h-px bg-border" />
            <div className="flex items-center gap-2 text-muted-foreground">
              <span>{formatDate(afterDate)}</span>
              <Calendar className="w-4 h-4" />
            </div>
          </div>

          {/* Slider */}
          <SliderContent />

          {/* Instructions */}
          <div className="text-center text-xs text-muted-foreground">
            Drag the slider to compare before and after
          </div>

          {/* Key Changes */}
          {keyChanges.length > 0 && (
            <div className="space-y-2">
              <div className="text-sm font-medium">Key Changes Observed:</div>
              <div className="flex flex-wrap gap-2">
                {keyChanges.map((change, index) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {change}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fullscreen Modal */}
      <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
        <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-4 border-b flex-shrink-0">
            <div className="flex items-center justify-between">
              <DialogTitle className="flex items-center gap-2">
                <GitCompare className="w-5 h-5 text-primary" />
                {title}
              </DialogTitle>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => setIsFullscreen(false)}
              >
                <Minimize2 className="w-4 h-4" />
              </Button>
            </div>
          </DialogHeader>
          <div className="flex-1 p-4 overflow-hidden">
            <div className="h-full">
              <SliderContent />
            </div>
          </div>
          <div className="p-4 border-t flex items-center justify-between text-sm text-muted-foreground">
            <span>Before: {formatDate(beforeDate)}</span>
            {improvementBadge && (
              <Badge className={improvementBadge.color}>
                <improvementBadge.icon className="w-3 h-3 mr-1" />
                {improvementBadge.label}
              </Badge>
            )}
            <span>After: {formatDate(afterDate)}</span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
