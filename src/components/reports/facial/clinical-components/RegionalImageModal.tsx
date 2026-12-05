import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const getScoreColor = (score: number | null) => {
  if (score === null) return 'text-muted-foreground bg-muted/50 border-border';
  if (score >= 8.5) return 'text-scoring-excellent bg-scoring-excellent/10 border-scoring-excellent/20';
  if (score >= 7) return 'text-scoring-good bg-scoring-good/10 border-scoring-good/20';
  if (score >= 5) return 'text-scoring-average bg-scoring-average/10 border-scoring-average/20';
  if (score >= 3) return 'text-scoring-poor bg-scoring-poor/10 border-scoring-poor/20';
  return 'text-scoring-critical bg-scoring-critical/10 border-scoring-critical/20';
};

interface RegionalImageModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentRegion: {
    key: string;
    label: string;
    image: string;
    treatmentFocus?: string;
    keyFindings?: string[];
    score?: number | null;
  } | null;
  regions: Array<{
    key: string;
    label: string;
    image?: string;
  }>;
  onNavigate: (direction: 'prev' | 'next') => void;
}

export const RegionalImageModal: React.FC<RegionalImageModalProps> = ({
  open,
  onOpenChange,
  currentRegion,
  regions,
  onNavigate,
}) => {
  const [zoom, setZoom] = useState(1);
  const [imageLoaded, setImageLoaded] = useState(false);

  // Reset zoom when region changes
  useEffect(() => {
    setZoom(1);
    setImageLoaded(false);
  }, [currentRegion]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onNavigate('prev');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNavigate('next');
      } else if (e.key === 'Escape') {
        onOpenChange(false);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleZoomIn();
      } else if (e.key === '-') {
        e.preventDefault();
        handleZoomOut();
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onNavigate, onOpenChange]);

  const handleZoomIn = () => {
    setZoom((prev) => Math.min(prev + 0.25, 3));
  };

  const handleZoomOut = () => {
    setZoom((prev) => Math.max(prev - 0.25, 0.5));
  };

  const handleReset = () => {
    setZoom(1);
  };

  const currentIndex = regions.findIndex(r => r.key === currentRegion?.key);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < regions.length - 1;

  if (!currentRegion) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl h-[90vh] p-0 overflow-hidden print:hidden flex flex-col">
        <DialogHeader className="px-6 py-4 border-b border-border bg-background">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <DialogTitle className="text-xl font-bold text-foreground">
                {currentRegion.label}
              </DialogTitle>
              <span className={`px-2 py-1 rounded text-xs font-medium border ${getScoreColor(currentRegion.score ?? null)}`}>
                {currentRegion.score !== null && currentRegion.score !== undefined ? `${currentRegion.score.toFixed(1)}/10` : 'N/A'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {currentIndex + 1} / {regions.length}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenChange(false)}
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <DialogDescription className="sr-only">
            Zoom and navigate through regional analysis images. Use arrow keys to switch regions.
          </DialogDescription>
        </DialogHeader>

        {/* Info Panel */}
        {(currentRegion.treatmentFocus || currentRegion.keyFindings) && (
          <div className="px-6 py-3 border-b border-border bg-muted/30">
            {currentRegion.treatmentFocus && (
              <div className="mb-2">
                <h4 className="text-xs font-semibold text-muted-foreground mb-1">Treatment Focus</h4>
                <ScrollArea className="max-h-20">
                  <p className="text-sm text-foreground leading-relaxed pr-4">
                    {currentRegion.treatmentFocus}
                  </p>
                </ScrollArea>
              </div>
            )}
            {currentRegion.keyFindings && currentRegion.keyFindings.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-muted-foreground mb-1">Key Findings</h4>
                <ul className="text-xs text-foreground space-y-0.5 list-disc list-inside">
                  {currentRegion.keyFindings.slice(0, 3).map((finding, idx) => (
                    <li key={idx}>{finding}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <div className="relative flex-1 bg-muted overflow-hidden">
          {/* Navigation Buttons */}
          {hasPrev && (
            <Button
              variant="secondary"
              size="icon"
              className="absolute left-4 top-1/2 -translate-y-1/2 z-10 h-12 w-12 rounded-full shadow-lg"
              onClick={() => onNavigate('prev')}
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
          )}

          {hasNext && (
            <Button
              variant="secondary"
              size="icon"
              className="absolute right-4 top-1/2 -translate-y-1/2 z-10 h-12 w-12 rounded-full shadow-lg"
              onClick={() => onNavigate('next')}
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          )}

          {/* Zoom Controls */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 bg-background/95 backdrop-blur-sm border border-border rounded-lg p-2 shadow-lg">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleZoomOut}
              disabled={zoom <= 0.5}
              className="h-8 w-8"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium min-w-[4rem] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleZoomIn}
              disabled={zoom >= 3}
              className="h-8 w-8"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
            <div className="w-px h-6 bg-border mx-1" />
            <Button aria-label="Expand"
              variant="ghost"
              size="icon"
              onClick={handleReset}
              className="h-8 w-8"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          </div>

          {/* Image Container */}
          <div className="w-full h-full flex items-center justify-center p-8 overflow-auto">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentRegion.key}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="relative"
              >
                {!imageLoaded && (
                  <div className="absolute inset-0 flex items-center justify-center bg-muted rounded-lg">
                    <div className="animate-pulse">
                      <div className="h-64 w-64 bg-muted-foreground/20 rounded-lg" />
                    </div>
                  </div>
                )}
                <img
                  src={currentRegion.image}
                  alt={currentRegion.label}
                  className={cn(
                    "max-w-full h-auto rounded-lg shadow-2xl transition-all duration-200",
                    !imageLoaded && "opacity-0"
                  )}
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: 'center',
                  }}
                  onLoad={() => setImageLoaded(true)}
                  onError={(e) => {
                    console.error('Failed to load image:', currentRegion.image);
                    setImageLoaded(true);
                  }}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Keyboard Shortcuts Help */}
        <div className="px-6 py-3 border-t border-border bg-background/50">
          <p className="text-xs text-muted-foreground text-center">
            Use <kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">←</kbd> and{' '}
            <kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">→</kbd> to navigate •{' '}
            <kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">+</kbd> /{' '}
            <kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">-</kbd> to zoom •{' '}
            <kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">0</kbd> to reset •{' '}
            <kbd className="px-1.5 py-0.5 bg-muted rounded border border-border">ESC</kbd> to close
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
};
