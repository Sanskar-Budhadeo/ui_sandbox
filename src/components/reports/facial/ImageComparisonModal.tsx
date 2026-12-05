import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ZoomIn, ZoomOut, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface ImageComparisonModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  visualChanges: any;
}

const regions = [
  { key: 'forehead', label: 'Forehead' },
  { key: 'left_cheek', label: 'Left Cheek' },
  { key: 'right_cheek', label: 'Right Cheek' },
  { key: 'nose', label: 'Nose' },
  { key: 'chin', label: 'Chin' },
];

export const ImageComparisonModal: React.FC<ImageComparisonModalProps> = ({
  open,
  onOpenChange,
  visualChanges,
}) => {
  const [selectedRegion, setSelectedRegion] = useState('forehead');
  const [zoom, setZoom] = useState(100);

  const handleZoomIn = () => {
    setZoom(prev => Math.min(prev + 25, 300));
  };

  const handleZoomOut = () => {
    setZoom(prev => Math.max(prev - 25, 50));
  };

  const handleResetZoom = () => {
    setZoom(100);
  };

  const handlePrevRegion = () => {
    const currentIndex = regions.findIndex(r => r.key === selectedRegion);
    const prevIndex = currentIndex > 0 ? currentIndex - 1 : regions.length - 1;
    setSelectedRegion(regions[prevIndex].key);
  };

  const handleNextRegion = () => {
    const currentIndex = regions.findIndex(r => r.key === selectedRegion);
    const nextIndex = currentIndex < regions.length - 1 ? currentIndex + 1 : 0;
    setSelectedRegion(regions[nextIndex].key);
  };

  const currentRegion = visualChanges?.[selectedRegion] || {};
  const beforeImage = currentRegion.before_image;
  const afterImage = currentRegion.after_image;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-7xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between pr-8">
            <span>Before & After Comparison</span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrevRegion}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Select value={selectedRegion} onValueChange={setSelectedRegion}>
                <SelectTrigger className="w-40 h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {regions.map((region) => (
                    <SelectItem key={region.key} value={region.key}>
                      {region.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                onClick={handleNextRegion}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Zoom Controls */}
          <div className="flex items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleZoomOut}
              disabled={zoom <= 50}
            >
              <ZoomOut className="h-4 w-4 mr-1" />
              Zoom Out
            </Button>
            <span className="text-sm font-medium min-w-16 text-center">
              {zoom}%
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={handleZoomIn}
              disabled={zoom >= 300}
            >
              <ZoomIn className="h-4 w-4 mr-1" />
              Zoom In
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetZoom}
            >
              <RotateCcw className="h-4 w-4 mr-1" />
              Reset
            </Button>
          </div>

          {/* Image Comparison Grid */}
          <div className="grid grid-cols-2 gap-4 overflow-auto max-h-[calc(90vh-200px)]">
            {/* Before Image */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-center bg-muted p-2 rounded">
                Baseline Image
              </h3>
              <div className="border rounded-lg overflow-auto bg-muted/20 flex items-center justify-center min-h-[400px]">
                {beforeImage ? (
                  <img
                    src={beforeImage}
                    alt={`Before - ${regions.find(r => r.key === selectedRegion)?.label}`}
                    className="object-contain transition-transform duration-200"
                    style={{ 
                      transform: `scale(${zoom / 100})`,
                      maxWidth: 'none',
                      height: 'auto'
                    }}
                  />
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    No baseline image available
                  </div>
                )}
              </div>
            </div>

            {/* After Image */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-center bg-primary/10 p-2 rounded">
                Follow-up Image
              </h3>
              <div className="border rounded-lg overflow-auto bg-muted/20 flex items-center justify-center min-h-[400px]">
                {afterImage ? (
                  <img
                    src={afterImage}
                    alt={`After - ${regions.find(r => r.key === selectedRegion)?.label}`}
                    className="object-contain transition-transform duration-200"
                    style={{ 
                      transform: `scale(${zoom / 100})`,
                      maxWidth: 'none',
                      height: 'auto'
                    }}
                  />
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    No follow-up image available
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Navigation Hint */}
          <div className="text-center text-sm text-muted-foreground">
            Use the arrows or dropdown to switch between facial regions
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
