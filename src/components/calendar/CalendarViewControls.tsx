import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import {
  ZoomIn,
  ZoomOut,
  Columns,
  Rows,
  X,
  Tag
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ManageTagsDialog } from './ManageTagsDialog';

interface CalendarViewControlsProps {
  isOpen: boolean;
  onClose: () => void;
  columnWidth: number;
  onColumnWidthChange: (width: number) => void;
  rowHeight: number;
  onRowHeightChange: (height: number) => void;
}

export const CalendarViewControls: React.FC<CalendarViewControlsProps> = ({
  isOpen,
  onClose,
  columnWidth,
  onColumnWidthChange,
  rowHeight,
  onRowHeightChange
}) => {
  const [tagsOpen, setTagsOpen] = useState(false);

  if (!isOpen) return null;

  const handleZoomIn = () => {
    onColumnWidthChange(Math.min(columnWidth + 20, 300));
    onRowHeightChange(Math.min(rowHeight + 5, 100));
  };

  const handleZoomOut = () => {
    onColumnWidthChange(Math.max(columnWidth - 20, 150));
    onRowHeightChange(Math.max(rowHeight - 5, 15));
  };

  return (
    <div className="absolute right-4 top-16 z-popup bg-white border rounded-lg shadow-lg p-4 w-64">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium">Adjust View</h3>
        <Button aria-label="Close" variant="ghost" size="icon" className="h-6 w-6" onClick={onClose}>
          <X className="w-4 h-4" />
        </Button>
      </div>

      {/* Column Width */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Columns className="w-4 h-4" />
            <span>Column Width</span>
          </div>
          <span className="text-xs text-muted-foreground">{columnWidth}px</span>
        </div>
        <Slider
          value={[columnWidth]}
          onValueChange={([value]) => onColumnWidthChange(value)}
          min={150}
          max={300}
          step={10}
          className="w-full"
        />
      </div>

      {/* Row Height */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Rows className="w-4 h-4" />
            <span>Row Height</span>
          </div>
          <span className="text-xs text-muted-foreground">{rowHeight}px</span>
        </div>
        <Slider
          value={[rowHeight]}
          onValueChange={([value]) => onRowHeightChange(value)}
          min={15}
          max={100}
          step={5}
          className="w-full"
        />
      </div>

      {/* Quick Zoom */}
      <div className="flex items-center justify-center gap-2 pt-2 border-t">
        <Button
          variant="outline"
          size="sm"
          onClick={handleZoomOut}
          className="gap-1"
        >
          <ZoomOut className="w-4 h-4" />
          Zoom Out
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handleZoomIn}
          className="gap-1"
        >
          <ZoomIn className="w-4 h-4" />
          Zoom In
        </Button>
      </div>

      {/* Manage Tags */}
      <div className="pt-2 border-t mt-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setTagsOpen(true)}
          className="w-full gap-1"
        >
          <Tag className="w-4 h-4" />
          Manage Tags
        </Button>
      </div>

      <ManageTagsDialog open={tagsOpen} onOpenChange={setTagsOpen} />
    </div>
  );
};
