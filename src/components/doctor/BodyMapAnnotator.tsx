import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  MapPin,
  Trash2,
  Edit,
  Check,
  Info,
  PenTool,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  Undo2,
  Eraser,
  MousePointerClick,
  Save,
} from 'lucide-react';
import {
  useBodyMapAnnotations,
  CreateAnnotationInput,
  ANNOTATION_TYPES,
  SEVERITY_LEVELS,
} from '@/hooks/useBodyMapAnnotations';
import { cn } from '@/lib/utils';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { HumanBodyFigure, areaLabel, type BodyView } from './HumanBodyFigure';
import { toggleBodyMark, type PendingBodyMark } from '@/lib/bodyMapSelection';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface BodyMapAnnotatorProps {
  patientId: string;
  doctorId: string;
  sessionId?: string;
  selectedRegion?: string;
  onRegionChange?: (region: string) => void;
  compact?: boolean;
  /** When true (e.g. a brand-new prescription), start empty instead of pre-loading historical marks. */
  fresh?: boolean;
  instanceKey?: string | number;
  onAnnotationBatchSaved?: (summary: string) => void;
  /** Optional persisted stylus drawing data URLs keyed by body view ('front' | 'back' | 'face'). */
  sketches?: Partial<Record<BodyView, string>>;
  /** Callback when a stylus sketch is saved for a body view. */
  onSaveSketch?: (view: BodyView, dataUrl: string | null) => void;
}

const PEN_COLORS = [
  { id: 'lesion', label: 'Lesion Red', color: '#ef4444' },
  { id: 'inflammation', label: 'Inflammation Amber', color: '#f59e0b' },
  { id: 'treated', label: 'Target Emerald', color: '#10b981' },
  { id: 'marking', label: 'Diagnostic Blue', color: '#3b82f6' },
];

const PEN_WIDTHS = [2, 4, 7];

export const BodyMapAnnotator: React.FC<BodyMapAnnotatorProps> = ({
  patientId,
  doctorId,
  sessionId,
  selectedRegion: selectedRegionProp,
  onRegionChange: onRegionChangeProp,
  compact = false,
  fresh = false,
  instanceKey,
  onAnnotationBatchSaved,
  sketches,
  onSaveSketch,
}) => {
  const [view, setView] = useState<BodyView>('front');
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [pendingMarks, setPendingMarks] = useState<PendingBodyMark[]>([]);
  const [editingAnnotation, setEditingAnnotation] = useState<string | null>(null);
  const [editingRegion, setEditingRegion] = useState<string | null>(null);
  const [resolvedDoctorId, setResolvedDoctorId] = useState(doctorId || '');
  const [sessionAnnotationIds, setSessionAnnotationIds] = useState<Set<string>>(() => new Set());

  // Stylus / Apple Pencil drawing & Full-Bleed Canvas controls
  const [inputMode, setInputMode] = useState<'pin' | 'draw'>('pin');
  const [penColor, setPenColor] = useState<string>(PEN_COLORS[0].color);
  const [penWidth, setPenWidth] = useState<number>(3);
  const [zoom, setZoom] = useState<number>(1);
  const [fullBleed, setFullBleed] = useState<boolean>(false);
  const [sketchDrafts, setSketchDrafts] = useState<Partial<Record<BodyView, string>>>({});
  const [historyByView, setHistoryByView] = useState<Partial<Record<BodyView, string[]>>>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (fresh) {
      setSessionAnnotationIds(new Set());
      setPendingMarks([]);
      setSelectedArea(null);
      setEditingAnnotation(null);
      setEditingRegion(null);
    }
  }, [fresh, instanceKey]);

  const [formData, setFormData] = useState({
    annotation_type: 'lesion',
    label: '',
    description: '',
    severity: '',
    color: ANNOTATION_TYPES[0].color,
  });

  useEffect(() => {
    if (!doctorId) {
      supabase.auth.getUser().then(({ data }) => {
        if (data?.user?.id) setResolvedDoctorId(data.user.id);
      });
    } else {
      setResolvedDoctorId(doctorId);
    }
  }, [doctorId]);

  const {
    annotations,
    createAnnotation,
    updateAnnotation,
    deleteAnnotation,
  } = useBodyMapAnnotations(patientId);

  const visibleAnnotations = fresh
    ? annotations.filter((a: any) => sessionAnnotationIds.has(a.id))
    : annotations;

  // Hydrate canvas from persisted sketch or draft when view/fullBleed changes
  const activeSketch = sketchDrafts[view] !== undefined ? sketchDrafts[view] : sketches?.[view];

  const drawDataUrlToCanvas = useCallback((url: string | undefined) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = url;
  }, []);

  useEffect(() => {
    drawDataUrlToCanvas(activeSketch);
  }, [view, fullBleed, activeSketch, drawDataUrlToCanvas]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / (rect.width || 1);
    const scaleY = canvas.height / (rect.height || 1);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (inputMode !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const snapshot = canvas.toDataURL('image/png');
    setHistoryByView((prev) => ({
      ...prev,
      [view]: [...(prev[view] || []).slice(-14), snapshot],
    }));
    isDrawingRef.current = true;
    lastPtRef.current = getCanvasPoint(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (inputMode !== 'draw' || !isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || !lastPtRef.current) return;
    const pt = getCanvasPoint(e);
    const pressureFactor =
      e.pointerType === 'pen' && e.pressure > 0 ? Math.max(0.55, Math.min(1.6, e.pressure * 1.4)) : 1;
    ctx.strokeStyle = penColor;
    ctx.lineWidth = penWidth * pressureFactor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPtRef.current.x, lastPtRef.current.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPtRef.current = pt;
  };

  const finishStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPtRef.current = null;
    const canvas = canvasRef.current;
    if (canvas) {
      const url = canvas.toDataURL('image/png');
      setSketchDrafts((prev) => ({ ...prev, [view]: url }));
    }
  };

  const handleUndoStroke = () => {
    const stack = historyByView[view] || [];
    if (!stack.length) return;
    const prevSnapshot = stack[stack.length - 1];
    setHistoryByView((prev) => ({ ...prev, [view]: stack.slice(0, -1) }));
    setSketchDrafts((prev) => ({ ...prev, [view]: prevSnapshot }));
    drawDataUrlToCanvas(prevSnapshot);
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    setSketchDrafts((prev) => ({ ...prev, [view]: '' }));
    onSaveSketch?.(view, null);
  };

  const handleCommitSketch = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    setSketchDrafts((prev) => ({ ...prev, [view]: url }));
    onSaveSketch?.(view, url);
    toast.success(`Stylus annotation saved for ${view} view`);
  };

  const handleAreaClick = (areaId: string, x: number, y: number) => {
    const regionKey = `${view}:${areaId}`;
    const existingSaved = visibleAnnotations.find((a: any) => a.body_region === regionKey);
    if (existingSaved && !pendingMarks.some((m) => m.body_region === regionKey)) {
      handleDeleteAnnotation(existingSaved.id);
      setSelectedArea(null);
      return;
    }

    setSelectedArea(areaId);
    onRegionChangeProp?.(regionKey);

    setEditingAnnotation(null);
    setEditingRegion(null);

    const nextPending = toggleBodyMark(pendingMarks, { body_region: regionKey, x_coordinate: x, y_coordinate: y });
    setPendingMarks(nextPending);
    if (!nextPending.length) setSelectedArea(null);

    setFormData((prev) => ({
      ...prev,
      label: '',
      description: '',
    }));
  };

  const handleSaveAnnotation = async () => {
    if (!patientId) return;
    const effectiveDocId = resolvedDoctorId || doctorId;
    const annotationType = ANNOTATION_TYPES.find((t) => t.value === formData.annotation_type);

    if (editingAnnotation) {
      await updateAnnotation.mutateAsync({
        id: editingAnnotation,
        annotation_type: formData.annotation_type,
        label: formData.label.trim() || (editingRegion ? areaLabel(editingRegion) : 'Marked area'),
        description: formData.description?.trim() || undefined,
        severity: formData.severity || undefined,
        color: formData.color || annotationType?.color,
      });
      setEditingAnnotation(null);
      setEditingRegion(null);
      setSelectedArea(null);
    } else if (pendingMarks.length > 0) {
      const inputs: CreateAnnotationInput[] = pendingMarks.map((mark) => ({
        patient_id: patientId,
        doctor_id: effectiveDocId,
        session_id: sessionId,
        ...mark,
        annotation_type: formData.annotation_type,
        label: formData.label.trim() || areaLabel(mark.body_region) || 'Marked area',
        description: formData.description?.trim() || undefined,
        severity: formData.severity || undefined,
        color: formData.color || annotationType?.color,
      }));
      try {
        const created = await createAnnotation.mutateAsync(inputs);
        if (Array.isArray(created) && created.length > 0) {
          setSessionAnnotationIds((prev) => {
            const next = new Set(prev);
            for (const row of created) if (row?.id) next.add(row.id);
            return next;
          });
        }
      } catch {
        return;
      }
      onAnnotationBatchSaved?.(
        inputs
          .map(
            (input) =>
              `${areaLabel(input.body_region)}: ${input.label}${input.description ? ` — ${input.description}` : ''}`,
          )
          .join('; '),
      );
      setPendingMarks([]);
      setSelectedArea(null);
    }

    setFormData({
      annotation_type: 'lesion',
      label: '',
      description: '',
      severity: '',
      color: ANNOTATION_TYPES[0].color,
    });
  };

  const handleEditAnnotation = (annotation: any) => {
    setPendingMarks([]);
    setFormData({
      annotation_type: annotation.annotation_type,
      label: annotation.label,
      description: annotation.description || '',
      severity: annotation.severity || '',
      color: annotation.color || '',
    });
    setEditingAnnotation(annotation.id);
    setEditingRegion(annotation.body_region);
    const [regView, regId] = String(annotation.body_region).split(':');
    if (regView) setView(regView as BodyView);
    if (regId) setSelectedArea(regId);
  };

  const handleDeleteAnnotation = (id: string) => {
    deleteAnnotation.mutate(id);
    setSessionAnnotationIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (editingAnnotation === id) {
      handleCancelForm();
    }
  };

  const handleCancelForm = () => {
    setPendingMarks([]);
    setSelectedArea(null);
    setEditingAnnotation(null);
    setEditingRegion(null);
    setFormData({
      annotation_type: 'lesion',
      label: '',
      description: '',
      severity: '',
      color: ANNOTATION_TYPES[0].color,
    });
  };

  const getAnnotationColor = (annotation: any) => {
    if (annotation.color) return annotation.color;
    const type = ANNOTATION_TYPES.find((t) => t.value === annotation.annotation_type);
    return type?.color || '#6b7280';
  };

  const viewMarks = visibleAnnotations
    .filter((a: any) => String(a.body_region).startsWith(`${view}:`))
    .map((a: any) => ({
      id: a.id,
      x: Number(a.x_coordinate),
      y: Number(a.y_coordinate),
      color: getAnnotationColor(a),
      label: `${areaLabel(a.body_region)} — ${a.label}`,
    }));

  const allMarked = visibleAnnotations.filter((a: any) => String(a.body_region).includes(':'));
  const isFormActive = pendingMarks.length > 0 || editingAnnotation !== null;

  const currentAreaLabels = pendingMarks.map((m) => areaLabel(m.body_region)).filter(Boolean);
  const defaultLabel = editingAnnotation
    ? editingRegion
      ? areaLabel(editingRegion)
      : 'Marked area'
    : currentAreaLabels.join(', ') || 'Marked area';

  const highlightedAreas =
    editingRegion && editingRegion.startsWith(`${view}:`)
      ? [editingRegion.split(':')[1]]
      : pendingMarks
          .filter((m) => m.body_region.startsWith(`${view}:`))
          .map((m) => m.body_region.split(':')[1]);

  const stylusToolbar = (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2',
        fullBleed
          ? 'bg-white/5 border-emerald-500/25 text-white'
          : 'bg-muted/35 border-border/70',
      )}
    >
      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="sm"
          variant={inputMode === 'pin' ? 'default' : 'ghost'}
          onClick={() => setInputMode('pin')}
          className={cn(
            'min-h-[40px] lg:min-h-[32px] text-xs gap-1.5 rounded-lg',
            inputMode === 'pin' && 'bg-[#0a0a0a] text-emerald-400 border border-emerald-500/35 hover:bg-[#171717]',
          )}
        >
          <MousePointerClick className="h-3.5 w-3.5" />
          Pin Lesion
        </Button>
        <Button
          type="button"
          size="sm"
          variant={inputMode === 'draw' ? 'default' : 'ghost'}
          onClick={() => setInputMode('draw')}
          className={cn(
            'min-h-[40px] lg:min-h-[32px] text-xs gap-1.5 rounded-lg',
            inputMode === 'draw' && 'bg-emerald-600 text-white hover:bg-emerald-700',
          )}
        >
          <PenTool className="h-3.5 w-3.5" />
          Stylus Draw
        </Button>
      </div>

      {inputMode === 'draw' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {PEN_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setPenColor(c.color)}
              title={c.label}
              aria-label={c.label}
              className={cn(
                'h-7 w-7 rounded-full border-2 transition-transform',
                penColor === c.color ? 'scale-110 border-white ring-2 ring-emerald-500' : 'border-transparent opacity-80',
              )}
              style={{ backgroundColor: c.color }}
            />
          ))}
          <div className="flex items-center gap-1 ml-1 pl-1.5 border-l border-border/50">
            {PEN_WIDTHS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPenWidth(w)}
                title={`${w}px stroke`}
                className={cn(
                  'h-7 w-7 rounded-md flex items-center justify-center text-[10px] border',
                  penWidth === w
                    ? 'border-emerald-500 bg-emerald-500/15 font-bold'
                    : 'border-transparent opacity-75 hover:opacity-100',
                )}
              >
                <span
                  className="rounded-full bg-current"
                  style={{ width: `${w + 3}px`, height: `${w + 3}px` }}
                />
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleUndoStroke}
            disabled={!(historyByView[view]?.length)}
            className="h-8 px-2 text-xs"
            title="Undo stroke"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={handleClearCanvas}
            className="h-8 px-2 text-xs"
            title="Clear ink"
          >
            <Eraser className="h-3.5 w-3.5" />
          </Button>
          {onSaveSketch && (
            <Button
              type="button"
              size="sm"
              onClick={handleCommitSketch}
              className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
            >
              <Save className="h-3.5 w-3.5" />
              Save Ink
            </Button>
          )}
        </div>
      )}

      <div className="flex items-center gap-1 ml-auto">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
          disabled={zoom <= 1}
          className="h-8 w-8 p-0"
          aria-label="Zoom out"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </Button>
        <span className="text-[11px] font-mono tabular-nums min-w-[32px] text-center">
          {zoom}x
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
          disabled={zoom >= 4}
          className="h-8 w-8 p-0"
          aria-label="Zoom in"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setFullBleed((v) => !v)}
          className={cn(
            'min-h-[40px] lg:min-h-[32px] px-2.5 text-xs gap-1.5 rounded-lg ml-1',
            fullBleed && 'bg-emerald-500 text-[#0a0a0a] border-emerald-400 hover:bg-emerald-400',
          )}
          title={fullBleed ? 'Exit Full-Bleed Stylus Canvas' : 'Expand Full-Bleed iPad Stylus Canvas'}
        >
          {fullBleed ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{fullBleed ? 'Exit Full-Bleed' : 'iPad Canvas'}</span>
        </Button>
      </div>
    </div>
  );

  const canvasViewport = (
    <div
      className={cn(
        'relative overflow-auto rounded-xl border',
        fullBleed
          ? 'bg-neutral-950 border-emerald-500/30 flex-1 min-h-[440px] flex items-center justify-center p-4'
          : 'bg-background/50 border-border/60 p-2',
      )}
    >
      <div
        className={cn(
          'relative mx-auto select-none transition-transform origin-center',
          fullBleed ? 'w-full max-w-[480px]' : 'max-w-[320px] w-full',
        )}
        style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}
      >
        <HumanBodyFigure
          view={view}
          selectedArea={selectedArea}
          highlighted={highlightedAreas}
          marks={viewMarks}
          onAreaClick={inputMode === 'pin' ? handleAreaClick : undefined}
          onMarkClick={
            inputMode === 'pin'
              ? (id) => {
                  handleDeleteAnnotation(id);
                }
              : undefined
          }
        />
        <canvas
          ref={canvasRef}
          width={400}
          height={view === 'face' ? 480 : 760}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={finishStroke}
          style={{ touchAction: inputMode === 'draw' ? 'none' : 'auto' }}
          className={cn(
            'absolute inset-0 w-full h-full',
            inputMode === 'draw' ? 'cursor-crosshair pointer-events-auto z-10' : 'pointer-events-none z-0',
          )}
        />
      </div>
    </div>
  );

  return (
    <div
      className={cn(
        'space-y-4',
        compact && 'space-y-2',
        fullBleed &&
          'fixed inset-0 z-50 bg-[#0a0a0a] text-white p-3 sm:p-5 flex flex-col overflow-hidden space-y-3',
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
        <Tabs
          value={view}
          onValueChange={(v) => {
            setView(v as BodyView);
            setSelectedArea(null);
          }}
        >
          <TabsList className="grid grid-cols-3 w-full sm:w-[320px] min-h-[44px] lg:min-h-[36px]">
            <TabsTrigger value="front" className="min-h-[36px]">Front</TabsTrigger>
            <TabsTrigger value="back" className="min-h-[36px]">Back</TabsTrigger>
            <TabsTrigger value="face" className="min-h-[36px]">Face &amp; head</TabsTrigger>
          </TabsList>
        </Tabs>

        {!compact && <div className="flex-1">{stylusToolbar}</div>}
      </div>

      {compact && stylusToolbar}

      <div
        className={cn(
          'grid gap-4 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] min-w-0',
          fullBleed && 'flex-1 min-h-0 md:grid-cols-[minmax(0,1fr)_minmax(0,360px)]',
        )}
      >
        {/* Left Column: Body Figure + Stylus Canvas */}
        <Card className={cn(fullBleed && 'bg-neutral-900/90 border-emerald-500/25 flex flex-col min-h-0')}>
          <CardContent className={cn('p-3', fullBleed && 'flex-1 min-h-0 flex flex-col')}>
            {canvasViewport}
            <p className={cn('text-center text-xs mt-2', fullBleed ? 'text-white/70' : 'text-muted-foreground')}>
              {inputMode === 'draw'
                ? 'Apple Pencil & touch drawing active — draw directly on anatomical regions'
                : selectedArea
                  ? `Selected: ${areaLabel(`${view}:${selectedArea}`)}`
                  : 'Tap any region on the figure to select and mark findings'}
              {view !== 'face' && " · Figure faces you: your left is the patient's right"}
            </p>
            <div className="flex justify-center gap-2 mt-3 shrink-0">
              <Button
                size="sm"
                disabled={!pendingMarks.length}
                onClick={handleSaveAnnotation}
                className="gap-1.5 min-h-[44px] lg:min-h-[34px] bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Check className="h-3.5 w-3.5" />
                Mark {pendingMarks.length || ''} area{pendingMarks.length === 1 ? '' : 's'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!pendingMarks.length && !editingAnnotation}
                onClick={handleCancelForm}
                className="min-h-[44px] lg:min-h-[34px]"
              >
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right Column: Finding Details & Marked Areas List */}
        <Card
          className={cn(
            'flex flex-col h-full min-h-[380px] max-h-[580px] min-w-0 overflow-hidden',
            fullBleed && 'max-h-none bg-card text-foreground border-emerald-500/25',
          )}
        >
          {/* Active Inline Form (No modal dialog, never freezes the screen) */}
          {isFormActive && (
            <div className="p-4 space-y-3.5 border-b bg-muted/20 shrink-0 max-h-[65%] overflow-y-auto overflow-x-hidden">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span className="flex h-6 w-6 shrink-0 rounded-full bg-emerald-500/15 text-emerald-600 items-center justify-center">
                    <MapPin className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-semibold text-foreground">
                      {editingAnnotation
                        ? 'Edit Marked Finding'
                        : `Mark Details for ${pendingMarks.length} Area${pendingMarks.length === 1 ? '' : 's'}`}
                    </h4>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 break-words">
                      {editingAnnotation
                        ? `Editing ${areaLabel(editingRegion || '')}`
                        : currentAreaLabels.join(' · ') || 'Select finding details below'}
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="text-[11px] font-mono shrink-0">
                  {editingAnnotation ? 'Editing' : `${pendingMarks.length} pending`}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Finding Type */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Finding Type</Label>
                  <Select
                    value={formData.annotation_type}
                    onValueChange={(v) => {
                      const type = ANNOTATION_TYPES.find((t) => t.value === v);
                      setFormData((prev) => ({
                        ...prev,
                        annotation_type: v,
                        color: type?.color || prev.color,
                      }));
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs bg-background">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="z-[250]">
                      {ANNOTATION_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value} className="text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: type.color }}
                            />
                            <span>{type.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Severity */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Severity</Label>
                  <Select
                    value={formData.severity || 'none'}
                    onValueChange={(v) =>
                      setFormData((prev) => ({ ...prev, severity: v === 'none' ? '' : v }))
                    }
                  >
                    <SelectTrigger className="h-9 text-xs bg-background">
                      <SelectValue placeholder="Optional" />
                    </SelectTrigger>
                    <SelectContent className="z-[250]">
                      <SelectItem value="none" className="text-xs">
                        None / Normal
                      </SelectItem>
                      {SEVERITY_LEVELS.map((level) => (
                        <SelectItem key={level.value} value={level.value} className="text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: level.color }}
                            />
                            <span>{level.label}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Label */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">Label / Finding Name</Label>
                  <span className="text-[10px] text-muted-foreground">Auto-prefilled from selection</span>
                </div>
                <Input
                  className="h-9 text-xs bg-background"
                  value={formData.label}
                  onChange={(e) => setFormData((prev) => ({ ...prev, label: e.target.value }))}
                  placeholder={defaultLabel}
                />
              </div>

              {/* Description / Notes */}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Clinical Notes (Optional)</Label>
                <Textarea
                  rows={2}
                  className="text-xs resize-none bg-background"
                  value={formData.description}
                  onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="e.g., Erythematous plaque, 2x3 cm, pruritic, biopsy recommended..."
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-[40px] lg:min-h-[32px] text-xs"
                  onClick={handleCancelForm}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="min-h-[40px] lg:min-h-[32px] text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={handleSaveAnnotation}
                  disabled={createAnnotation.isPending || updateAnnotation.isPending}
                >
                  <Check className="h-3.5 w-3.5" />
                  {editingAnnotation
                    ? 'Update Mark'
                    : `Save ${pendingMarks.length > 1 ? `${pendingMarks.length} Marks` : 'Mark'}`}
                </Button>
              </div>
            </div>
          )}

          {/* Marked Areas List & Informational State */}
          <div className="flex-1 flex flex-col min-h-0 min-w-0">
            <CardHeader className="py-2.5 px-4 border-b bg-muted/10 shrink-0">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 min-w-0 truncate">
                  <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  Marked areas
                </CardTitle>
                <Badge variant={allMarked.length > 0 ? 'default' : 'secondary'} className="text-xs font-mono shrink-0">
                  {allMarked.length}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-0 flex-1 min-h-0 min-w-0 flex flex-col justify-start overflow-hidden">
              {allMarked.length === 0 && !isFormActive ? (
                <div className="p-6 flex flex-col items-center justify-center text-center space-y-3 my-auto">
                  <div className="w-11 h-11 rounded-full bg-emerald-500/15 flex items-center justify-center text-emerald-600">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div className="space-y-1 max-w-xs">
                    <p className="text-xs font-semibold text-foreground">No areas marked yet</p>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Tap any region on the body figure on the left (Front, Back, or Face & head) to mark lesions, rashes, or treatment areas.
                    </p>
                  </div>
                  <div className="rounded-md border bg-muted/30 p-2.5 text-left w-full max-w-sm text-[11px] text-muted-foreground space-y-1">
                    <p className="font-semibold text-foreground flex items-center gap-1 text-[11px]">
                      <Info className="h-3 w-3 text-emerald-600" />
                      How Marked Areas Work:
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5">
                      <li>Select body parts to mark clinical findings.</li>
                      <li>Assign finding type, severity, and clinical notes.</li>
                      <li>Marked areas plot on the diagram and document to the prescription and case sheet.</li>
                    </ul>
                  </div>
                </div>
              ) : (
                <div
                  data-testid="marked-areas-list"
                  className="flex-1 min-h-0 min-w-0 overflow-y-auto overflow-x-hidden"
                >
                  <div className="divide-y min-w-0">
                    {allMarked.map((annotation: any) => {
                      const typeInfo = ANNOTATION_TYPES.find((t) => t.value === annotation.annotation_type);
                      const regionView = annotation.body_region.split(':')[0];
                      const regionId = annotation.body_region.split(':')[1];
                      const isCurrentEditing = editingAnnotation === annotation.id;

                      return (
                        <div
                          key={annotation.id}
                          className={cn(
                            'flex items-start justify-between gap-2 p-3 min-w-0 w-full hover:bg-muted/50 transition-colors',
                            isCurrentEditing && 'bg-emerald-500/5 border-l-2 border-l-emerald-500',
                          )}
                        >
                          <button
                            type="button"
                            className="flex items-start gap-2.5 text-left flex-1 min-w-0 overflow-hidden"
                            onClick={() => {
                              if (regionView) setView(regionView as BodyView);
                              if (regionId) setSelectedArea(regionId);
                            }}
                            title="Click to view this region on the diagram"
                          >
                            <span
                              className="font-bold text-sm leading-none mt-0.5 shrink-0"
                              style={{ color: getAnnotationColor(annotation) }}
                            >
                              ✕
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                <span className="text-xs font-semibold text-foreground break-words">
                                  {areaLabel(annotation.body_region)}
                                </span>
                                <Badge variant="outline" className="text-[10px] py-0 h-4 px-1.5 font-normal shrink-0">
                                  {typeInfo?.label || annotation.annotation_type}
                                </Badge>
                                {annotation.severity && (
                                  <Badge
                                    variant="secondary"
                                    className="text-[10px] py-0 h-4 px-1.5 font-normal capitalize shrink-0"
                                  >
                                    {annotation.severity}
                                  </Badge>
                                )}
                              </div>
                              <p
                                className="text-xs text-foreground/80 font-medium mt-0.5 line-clamp-2 [overflow-wrap:anywhere]"
                                title={annotation.label}
                              >
                                {annotation.label}
                              </p>
                              {annotation.description && (
                                <p className="text-[11px] text-muted-foreground line-clamp-2 [overflow-wrap:anywhere] mt-0.5">
                                  {annotation.description}
                                </p>
                              )}
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                              onClick={() => handleEditAnnotation(annotation)}
                              title="Edit this mark"
                              aria-label="Edit this mark"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => handleDeleteAnnotation(annotation.id)}
                              title="Remove this mark"
                              aria-label="Remove this mark"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </div>
        </Card>
      </div>
    </div>
  );
};
