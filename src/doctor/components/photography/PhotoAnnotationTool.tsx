import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { 
  Circle, 
  ArrowUpRight, 
  Type, 
  Undo2, 
  Redo2, 
  Download, 
  Eraser,
  Pen
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Tool = 'freehand' | 'circle' | 'arrow' | 'text';

interface Annotation {
  type: Tool;
  points?: { x: number; y: number }[];
  start?: { x: number; y: number };
  end?: { x: number; y: number };
  text?: string;
  center?: { x: number; y: number };
  radius?: number;
}

interface PhotoAnnotationToolProps {
  imageUrl: string;
  onSave: (annotatedBlob: Blob) => void;
  onCancel: () => void;
  className?: string;
}

export const PhotoAnnotationTool: React.FC<PhotoAnnotationToolProps> = ({
  imageUrl,
  onSave,
  onCancel,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [activeTool, setActiveTool] = useState<Tool>('freehand');
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [redoStack, setRedoStack] = useState<Annotation[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentAnnotation, setCurrentAnnotation] = useState<Annotation | null>(null);
  const [textInput, setTextInput] = useState<{ x: number; y: number } | null>(null);
  const [textValue, setTextValue] = useState('');
  const [dimensions, setDimensions] = useState({ w: 0, h: 0 });

  const STROKE_COLOR = '#ef4444';
  const STROKE_WIDTH = 3;

  // Load image and set canvas size
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imgRef.current = img;
      const container = containerRef.current;
      if (!container) return;
      const maxW = container.clientWidth;
      const scale = Math.min(maxW / img.naturalWidth, 1);
      const w = Math.round(img.naturalWidth * scale);
      const h = Math.round(img.naturalHeight * scale);
      setDimensions({ w, h });
    };
    img.src = imageUrl;
  }, [imageUrl]);

  // Redraw everything when annotations change
  useEffect(() => {
    redraw();
  }, [annotations, dimensions]);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img || !dimensions.w) return;
    canvas.width = dimensions.w;
    canvas.height = dimensions.h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, dimensions.w, dimensions.h);
    annotations.forEach(a => drawAnnotation(ctx, a));
  }, [annotations, dimensions]);

  const drawAnnotation = (ctx: CanvasRenderingContext2D, a: Annotation) => {
    ctx.strokeStyle = STROKE_COLOR;
    ctx.fillStyle = STROKE_COLOR;
    ctx.lineWidth = STROKE_WIDTH;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    switch (a.type) {
      case 'freehand':
        if (!a.points || a.points.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(a.points[0].x, a.points[0].y);
        a.points.forEach(p => ctx.lineTo(p.x, p.y));
        ctx.stroke();
        break;
      case 'circle':
        if (!a.center || !a.radius) return;
        ctx.beginPath();
        ctx.arc(a.center.x, a.center.y, a.radius, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'arrow':
        if (!a.start || !a.end) return;
        drawArrow(ctx, a.start, a.end);
        break;
      case 'text':
        if (!a.start || !a.text) return;
        ctx.font = 'bold 16px Inter, sans-serif';
        ctx.fillStyle = STROKE_COLOR;
        const padding = 4;
        const metrics = ctx.measureText(a.text);
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(
          a.start.x - padding,
          a.start.y - 16 - padding,
          metrics.width + padding * 2,
          20 + padding * 2
        );
        ctx.fillStyle = '#ffffff';
        ctx.fillText(a.text, a.start.x, a.start.y);
        break;
    }
  };

  const drawArrow = (ctx: CanvasRenderingContext2D, from: { x: number; y: number }, to: { x: number; y: number }) => {
    const headLen = 14;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const angle = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(to.x, to.y);
    ctx.lineTo(to.x - headLen * Math.cos(angle - Math.PI / 6), to.y - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(to.x - headLen * Math.cos(angle + Math.PI / 6), to.y - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  };

  const getPos = (e: React.PointerEvent): { x: number; y: number } => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    const pos = getPos(e);
    if (activeTool === 'text') {
      setTextInput(pos);
      setTextValue('');
      return;
    }
    setIsDrawing(true);
    setRedoStack([]);
    if (activeTool === 'freehand') {
      setCurrentAnnotation({ type: 'freehand', points: [pos] });
    } else if (activeTool === 'circle') {
      setCurrentAnnotation({ type: 'circle', center: pos, radius: 0 });
    } else if (activeTool === 'arrow') {
      setCurrentAnnotation({ type: 'arrow', start: pos, end: pos });
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDrawing || !currentAnnotation) return;
    const pos = getPos(e);

    if (activeTool === 'freehand' && currentAnnotation.points) {
      setCurrentAnnotation(prev => ({
        ...prev!,
        points: [...(prev!.points || []), pos],
      }));
    } else if (activeTool === 'circle' && currentAnnotation.center) {
      const dx = pos.x - currentAnnotation.center.x;
      const dy = pos.y - currentAnnotation.center.y;
      setCurrentAnnotation(prev => ({ ...prev!, radius: Math.sqrt(dx * dx + dy * dy) }));
    } else if (activeTool === 'arrow') {
      setCurrentAnnotation(prev => ({ ...prev!, end: pos }));
    }

    // Draw live preview on overlay
    const overlay = overlayRef.current;
    if (overlay) {
      overlay.width = dimensions.w;
      overlay.height = dimensions.h;
      const ctx = overlay.getContext('2d')!;
      ctx.clearRect(0, 0, overlay.width, overlay.height);
      drawAnnotation(ctx, { ...currentAnnotation, ...(activeTool === 'freehand' ? { points: [...(currentAnnotation.points || []), pos] } : activeTool === 'circle' ? { radius: Math.sqrt((pos.x - currentAnnotation.center!.x) ** 2 + (pos.y - currentAnnotation.center!.y) ** 2) } : { end: pos }) });
    }
  };

  const handlePointerUp = () => {
    if (!isDrawing || !currentAnnotation) return;
    setIsDrawing(false);
    setAnnotations(prev => [...prev, currentAnnotation]);
    setCurrentAnnotation(null);
    // Clear overlay
    const overlay = overlayRef.current;
    if (overlay) {
      const ctx = overlay.getContext('2d');
      ctx?.clearRect(0, 0, overlay.width, overlay.height);
    }
  };

  const commitText = () => {
    if (!textInput || !textValue.trim()) {
      setTextInput(null);
      return;
    }
    setAnnotations(prev => [...prev, { type: 'text', start: textInput, text: textValue }]);
    setRedoStack([]);
    setTextInput(null);
    setTextValue('');
  };

  const undo = () => {
    setAnnotations(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack(r => [...r, last]);
      return prev.slice(0, -1);
    });
  };

  const redo = () => {
    setRedoStack(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setAnnotations(a => [...a, last]);
      return prev.slice(0, -1);
    });
  };

  const clearAll = () => {
    setRedoStack([...annotations]);
    setAnnotations([]);
  };

  const handleSave = () => {
    redraw();
    setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.toBlob(blob => {
        if (blob) onSave(blob);
      }, 'image/jpeg', 0.92);
    }, 100);
  };

  const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
    { id: 'freehand', icon: <Pen className="h-4 w-4" />, label: 'Draw' },
    { id: 'circle', icon: <Circle className="h-4 w-4" />, label: 'Circle' },
    { id: 'arrow', icon: <ArrowUpRight className="h-4 w-4" />, label: 'Arrow' },
    { id: 'text', icon: <Type className="h-4 w-4" />, label: 'Text' },
  ];

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {/* Toolbar */}
      <div className="flex items-center gap-1 flex-wrap">
        {tools.map(t => (
          <Button
            key={t.id}
            variant={activeTool === t.id ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTool(t.id)}
          >
            {t.icon}
            <span className="ml-1 hidden sm:inline">{t.label}</span>
          </Button>
        ))}
        <div className="w-px h-6 bg-border mx-1" />
        <Button variant="outline" size="sm" onClick={undo} disabled={annotations.length === 0}>
          <Undo2 className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={redo} disabled={redoStack.length === 0}>
          <Redo2 className="h-4 w-4" />
        </Button>
        <Button variant="outline" size="sm" onClick={clearAll} disabled={annotations.length === 0}>
          <Eraser className="h-4 w-4" />
        </Button>
        <div className="flex-1" />
        <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" onClick={handleSave}>
          <Download className="h-4 w-4 mr-1" />
          Save
        </Button>
      </div>

      {/* Canvas area */}
      <div ref={containerRef} className="relative border border-border rounded-lg overflow-hidden bg-muted">
        <canvas
          ref={canvasRef}
          width={dimensions.w}
          height={dimensions.h}
          style={{ width: dimensions.w, height: dimensions.h }}
        />
        <canvas
          ref={overlayRef}
          width={dimensions.w}
          height={dimensions.h}
          className="absolute inset-0"
          style={{ width: dimensions.w, height: dimensions.h, cursor: activeTool === 'text' ? 'text' : 'crosshair' }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        />
        {/* Text input popover */}
        {textInput && (
          <div
            className="absolute z-20"
            style={{ left: textInput.x, top: textInput.y }}
          >
            <input
              autoFocus
              className="bg-background border border-border rounded px-2 py-1 text-sm shadow-md w-40"
              value={textValue}
              onChange={e => setTextValue(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') commitText();
                if (e.key === 'Escape') setTextInput(null);
              }}
              onBlur={commitText}
              placeholder="Type label…"
            />
          </div>
        )}
      </div>
    </div>
  );
};
