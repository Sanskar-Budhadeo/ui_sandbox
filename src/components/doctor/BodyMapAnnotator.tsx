import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { MapPin, Trash2, Edit, Check, X, Info } from 'lucide-react';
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
}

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
}) => {
  const [view, setView] = useState<BodyView>('front');
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [pendingMarks, setPendingMarks] = useState<PendingBodyMark[]>([]);
  const [editingAnnotation, setEditingAnnotation] = useState<string | null>(null);
  const [editingRegion, setEditingRegion] = useState<string | null>(null);
  const [resolvedDoctorId, setResolvedDoctorId] = useState(doctorId || '');
  const [sessionAnnotationIds, setSessionAnnotationIds] = useState<Set<string>>(() => new Set());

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

    if (editingAnnotation) {
      setEditingAnnotation(null);
      setEditingRegion(null);
    }

    setPendingMarks((marks) => {
      const next = toggleBodyMark(marks, {
        body_region: regionKey,
        x_coordinate: x,
        y_coordinate: y,
      });

      // Update prefilled label if user hasn't typed a custom one
      const labels = next.map((m) => areaLabel(m.body_region)).filter(Boolean);
      const prevLabelsStr = marks.map((m) => areaLabel(m.body_region)).join(', ');
      setFormData((prev) => ({
        ...prev,
        label:
          prev.label === '' || prev.label === prevLabelsStr || marks.some((m) => prev.label === areaLabel(m.body_region))
            ? labels.join(', ')
            : prev.label,
      }));

      return next;
    });
  };

  const handleSaveAnnotation = async () => {
    const currentAreaLabels = pendingMarks.map((m) => areaLabel(m.body_region)).filter(Boolean);
    const defaultLabel = currentAreaLabels.join(', ') || 'Marked area';
    const labelToSave = formData.label.trim() || defaultLabel;

    const annotationType = ANNOTATION_TYPES.find((t) => t.value === formData.annotation_type);
    let effectiveDocId = resolvedDoctorId;
    if (!effectiveDocId) {
      const { data } = await supabase.auth.getUser();
      effectiveDocId = data?.user?.id || '';
    }

    if (editingAnnotation) {
      try {
        await updateAnnotation.mutateAsync({
          id: editingAnnotation,
          annotation_type: formData.annotation_type,
          label: labelToSave,
          description: formData.description?.trim() || null,
          severity: formData.severity || null,
          color: formData.color || annotationType?.color || null,
        });
        setEditingAnnotation(null);
        setEditingRegion(null);
      } catch {
        return;
      }
    } else if (pendingMarks.length) {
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
    ? (editingRegion ? areaLabel(editingRegion) : 'Marked area')
    : (currentAreaLabels.join(', ') || 'Marked area');

  const highlightedAreas = editingRegion && editingRegion.startsWith(`${view}:`)
    ? [editingRegion.split(':')[1]]
    : pendingMarks.filter((m) => m.body_region.startsWith(`${view}:`)).map((m) => m.body_region.split(':')[1]);

  return (
    <div className={cn('space-y-4', compact && 'space-y-2')}>
      <Tabs
        value={view}
        onValueChange={(v) => {
          setView(v as BodyView);
          setSelectedArea(null);
        }}
      >
        <TabsList className="grid grid-cols-3 w-full max-w-sm">
          <TabsTrigger value="front">Front</TabsTrigger>
          <TabsTrigger value="back">Back</TabsTrigger>
          <TabsTrigger value="face">Face &amp; head</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid gap-4 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] min-w-0">
        {/* Left Column: Body Figure */}
        <Card>
          <CardContent className="p-3">
            <div className="mx-auto max-w-[320px]">
              <HumanBodyFigure
                view={view}
                selectedArea={selectedArea}
                highlighted={highlightedAreas}
                marks={viewMarks}
                onAreaClick={handleAreaClick}
                onMarkClick={(id) => {
                  handleDeleteAnnotation(id);
                }}
              />
            </div>
            <p className="text-center text-xs text-muted-foreground mt-2">
              {selectedArea
                ? `Selected: ${areaLabel(`${view}:${selectedArea}`)}`
                : 'Tap any region on the figure to select and mark findings'}
              {view !== 'face' && " · Figure faces you: your left is the patient's right"}
            </p>
            <div className="flex justify-center gap-2 mt-3">
              <Button
                size="sm"
                disabled={!pendingMarks.length}
                onClick={handleSaveAnnotation}
                className="gap-1.5"
              >
                <Check className="h-3.5 w-3.5" />
                Mark {pendingMarks.length || ''} area{pendingMarks.length === 1 ? '' : 's'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!pendingMarks.length && !editingAnnotation}
                onClick={handleCancelForm}
              >
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Right Column: Finding Details & Marked Areas List */}
        <Card className="flex flex-col h-full min-h-[380px] max-h-[580px] min-w-0 overflow-hidden">
          {/* Active Inline Form (No modal dialog, never freezes the screen) */}
          {isFormActive && (
            <div className="p-4 space-y-3.5 border-b bg-muted/20 shrink-0 max-h-[65%] overflow-y-auto overflow-x-hidden">
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <span className="flex h-6 w-6 shrink-0 rounded-full bg-primary/10 text-primary items-center justify-center">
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
                    <SelectTrigger className="h-8 text-xs bg-background">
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
                    <SelectTrigger className="h-8 text-xs bg-background">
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
                  className="h-8 text-xs bg-background"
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
                  className="h-8 text-xs"
                  onClick={handleCancelForm}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="h-8 text-xs gap-1.5"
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
                  <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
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
                  <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center text-primary">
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
                      <Info className="h-3 w-3 text-primary" />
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
                            isCurrentEditing && 'bg-primary/5 border-l-2 border-l-primary',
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
                              className="h-7 w-7 text-muted-foreground hover:text-foreground"
                              onClick={() => handleEditAnnotation(annotation)}
                              title="Edit this mark"
                              aria-label="Edit this mark"
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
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
