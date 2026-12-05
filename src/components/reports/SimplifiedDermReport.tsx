import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { hedgeAbsoluteClaims } from './DesktopDermReport';
import {
  AlertTriangle,
  CheckCircle2,
  Stethoscope,
  Sparkles,
  Activity,
  Ruler,
  Camera,
  Eye,
  FileText,
  Info,
} from 'lucide-react';
import { ReportSchemaBadge } from './reportSchemaBadge';
import { LesionOverlayCanvas, type LesionGeometry } from './LesionOverlayCanvas';
import { toScanRegionKey, REGION_KEY_LABELS } from '@/dermatoscope/lib/regionToTaxonomy';
import { RegionSpecificFindings } from './RegionSpecificFindings';
import { useReportLayout } from '@/hooks/useReportLayout';
import { useReportPatient } from '@/hooks/useReportPatient';

type ReportType = 'facial' | 'hair' | 'skin';

interface Finding {
  label: string;
  severity?: 'excellent' | 'good' | 'average' | 'poor' | 'critical' | 'neutral';
  confidence?: number;
  score?: number;
}

interface SimplifiedDermReportProps {
  type: ReportType;
  analysis: any;
  patientName?: string;
  createdAt?: string;
  images?: string[];
}

const severityFromScore = (score?: number): Finding['severity'] => {
  if (typeof score !== 'number') return 'neutral';
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 50) return 'average';
  if (score >= 30) return 'poor';
  return 'critical';
};

const severityFromLabel = (s?: string): Finding['severity'] => {
  if (!s) return 'neutral';
  const v = s.toLowerCase();
  if (v.includes('severe') || v.includes('critical') || v.includes('high') || v.includes('urgent') || v.includes('immediate')) return 'critical';
  if (v.includes('moderate') || v.includes('poor')) return 'poor';
  if (v.includes('mild') || v.includes('fair') || v.includes('average')) return 'average';
  if (v.includes('good') || v.includes('minimal') || v.includes('low')) return 'good';
  if (v.includes('excellent') || v.includes('healthy') || v.includes('none')) return 'excellent';
  return 'neutral';
};

const sevChip: Record<NonNullable<Finding['severity']>, string> = {
  excellent: 'bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30',
  good: 'bg-scoring-good/15 text-scoring-good border-scoring-good/30',
  average: 'bg-scoring-average/15 text-scoring-average border-scoring-average/30',
  poor: 'bg-scoring-poor/15 text-scoring-poor border-scoring-poor/30',
  critical: 'bg-scoring-critical/15 text-scoring-critical border-scoring-critical/30',
  neutral: 'bg-muted text-muted-foreground border-border',
};

const asText = (v: any): string => {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (Array.isArray(v)) return v.map(asText).filter(Boolean).join(', ');
  if (typeof v === 'object') {
    return (
      v.name || v.condition || v.diagnosis || v.disease || v.label || v.title ||
      v.text || v.description || v.summary || v.rationale || v.recommendation || v.action || ''
    );
  }
  return '';
};

// ==============================================================
// New "Medikno DermAI Vision" schema renderer (targeted skin)
// ==============================================================

const pct = (n: any): string => {
  if (typeof n !== 'number') return '';
  const v = n <= 1 ? n * 100 : n;
  return `${Math.round(v)}%`;
};

const KV: React.FC<{ label: string; value?: string | number | null }> = ({ label, value }) => (
  <div className="flex justify-between items-start gap-3 py-1.5 border-b border-border/40 last:border-0">
    <span className="text-xs text-muted-foreground shrink-0">{label}</span>
    <span className="text-xs text-foreground text-right break-words">
      {value == null || value === '' ? '—' : String(value)}
    </span>
  </div>
);

const SectionCard: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({ icon, title, children }) => (
  <Card>
    <CardContent className="p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-primary">{icon}</span>
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      </div>
      {children}
    </CardContent>
  </Card>
);

const isDermAISchema = (data: any): boolean =>
  !!data && typeof data === 'object' && data.classification && data.abcde && data.image_quality;

const riskChipClass = (sev: NonNullable<Finding['severity']>) => sevChip[sev];

const makeReportId = (data: any, createdAt?: string): string => {
  const id: string | undefined = data?.id || data?.report_id;
  const short = id ? id.replace(/-/g, '').slice(-5).toUpperCase() : Math.floor(10000 + Math.random() * 89999).toString();
  const d = createdAt ? new Date(createdAt) : new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `MKN0-${yyyy}-${mm}-${dd}-${short}`;
};

const AiVisionTile: React.FC<{
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ label, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    className="group relative aspect-square w-full overflow-hidden rounded-md border border-border/60 bg-muted/30 hover:border-primary/50 transition-colors"
  >
    <div className="absolute inset-0 flex items-center justify-center">
      {children}
    </div>
    <span className="absolute bottom-0.5 left-0.5 right-0.5 rounded-sm bg-background/85 text-center text-[9px] font-semibold uppercase tracking-wide text-foreground py-0.5">
      {label}
    </span>
  </button>
);

const DermAISkinReport: React.FC<{
  data: any;
  patientName?: string;
  createdAt?: string;
  images: string[];
  initialCollageUrl?: string | null;
  analysisId?: string;
  regionKey?: string | null;
}> = ({ data, patientName, createdAt, images, initialCollageUrl, analysisId, regionKey: regionKeyProp }) => {
  // Section visibility / labels are governed from Super Admin → AI Prompts & Report Studio.
  const { isSectionVisible, sectionLabel, setting } = useReportLayout('doctor', 'targeted_skin', 'doctor');
  const [zoom, setZoom] = useState<string | null>(null);
  const [collageUrl, setCollageUrl] = useState<string | null>(
    initialCollageUrl ?? (typeof data?.collage_url === 'string' ? data.collage_url : null),
  );
  const [collageLoading, setCollageLoading] = useState(false);
  const [collageError, setCollageError] = useState<string | null>(null);

  const cls = data.classification || {};
  const risk = data.risk_assessment || {};
  const meas = data.measurements || {};
  const abcde = data.abcde || {};
  const diffs: any[] = Array.isArray(cls.differential_diagnosis) ? cls.differential_diagnosis : [];

  const geometry: LesionGeometry | null = data.lesion_geometry && typeof data.lesion_geometry === 'object'
    ? data.lesion_geometry
    : null;
  const hasGeometry =
    !!geometry && (
      (Array.isArray(geometry.polygon) && geometry.polygon.length >= 3) ||
      !!geometry.bounding_box
    );
  const primaryImage = images[0];
  const dbId: string | undefined = analysisId ?? (typeof data?.id === 'string' ? data.id : undefined);

  // AI collage: auto-generate on first view when missing, then user can Regenerate.
  const generateCollage = React.useCallback(async () => {
    if (!primaryImage) return;
    setCollageLoading(true);
    setCollageError(null);
    try {
      const { data: res, error } = await supabase.functions.invoke('generate-lesion-collage', {
        body: { imageUrl: primaryImage, reportId: dbId },
      });
      if (error) setCollageError(error.message || 'Failed to generate visualization');
      else if (res?.collageUrl) setCollageUrl(res.collageUrl as string);
      else setCollageError('No collage returned');
    } catch (e: any) {
      setCollageError(e?.message ?? 'Failed');
    } finally {
      setCollageLoading(false);
    }
  }, [primaryImage, dbId]);

  // Auto-trigger once when we have a source image but no collage yet.
  const autoGenRef = React.useRef(false);
  React.useEffect(() => {
    if (autoGenRef.current) return;
    if (!primaryImage) return;
    if (collageUrl) return;
    if (collageLoading) return;
    autoGenRef.current = true;
    generateCollage();
  }, [primaryImage, collageUrl, collageLoading, generateCollage]);


  const measConfidence = (meas.measurement_confidence as string | undefined) ?? null;
  const measBasis = (meas.measurement_basis as string | undefined) ?? null;
  const measBadge =
    measConfidence === 'high' ? { label: 'measured', tone: 'text-scoring-excellent' } :
    measConfidence === 'medium' ? { label: '~est', tone: 'text-scoring-average' } :
    measConfidence === 'low' ? { label: 'est', tone: 'text-scoring-poor' } :
    null;
  const measTitle = measBasis === 'visible_scale' ? 'Measured from visible scale'
    : measBasis === 'dermatoscope_fov_20mm' ? 'Estimated using 20mm dermatoscope FoV'
    : measBasis === 'estimated' ? 'Visual estimate — no scale reference'
    : undefined;

  const { patientId: reportPatientId } = useReportPatient(data);
  const riskSev = severityFromLabel(risk.risk_level) || 'neutral';
  const reportId = makeReportId(data, createdAt);
  const created = createdAt ? new Date(createdAt) : null;

  const confidencePct = typeof cls.confidence === 'number'
    ? Math.round(cls.confidence <= 1 ? cls.confidence * 100 : cls.confidence)
    : null;

  const confSev: NonNullable<Finding['severity']> = severityFromScore(confidencePct ?? undefined) || 'neutral';
  const confColorClass = {
    excellent: 'text-scoring-excellent',
    good: 'text-scoring-good',
    average: 'text-scoring-average',
    poor: 'text-scoring-poor',
    critical: 'text-scoring-critical',
    neutral: 'text-muted-foreground',
  }[confSev];

  const abcdeCount = ['asymmetry', 'border', 'color', 'diameter', 'evolution'].filter((k) => abcde[k]).length;
  const abcdeScore = abcdeCount > 0 ? `${abcdeCount * 2} / 10` : '—';

  // Always show a concrete review interval — "Routine" alone is not actionable.
  const followUp = /urgent|immediate|high/i.test(risk.clinical_priority || risk.risk_level || '')
    ? 'Within 1 week'
    : /moderate/i.test(risk.clinical_priority || risk.risk_level || '')
    ? 'In 4–6 weeks'
    : 'In 3 months';

  // Extract short risk label (first word) to keep the chip compact
  const riskShort = (risk.risk_level || '').toString().split(/[\s(,-]/)[0] || '';

  return (
    <div
      id="derm-report-printable"
      className="pb-4 w-full max-w-lg mx-auto bg-muted/30 min-h-full tablet-safe-surface tab-report overflow-x-hidden"
    >
      {/* Top header */}
      <div className="px-3 pt-3 pb-2 bg-background border-b border-border/60">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h1 className="text-[15px] font-bold text-primary leading-tight truncate">AI Dermatoscope Report</h1>
            {patientName && (
              <div className="mt-1 flex items-center gap-2 flex-wrap">
                <span className="text-foreground font-semibold text-base leading-tight">
                  {patientName}
                </span>
                {(reportPatientId || data?.patient_id) && (
                  <Badge variant="outline" className="bg-primary/15 border-primary/30 text-primary text-[10px] px-1.5 py-0">
                    ID: {reportPatientId || 'Not assigned'}
                  </Badge>
                )}
              </div>
            )}
          </div>
          {riskShort && (
            <Badge className={cn('border text-[10px] px-2 py-0.5 rounded-full font-semibold shrink-0 whitespace-nowrap', riskChipClass(riskSev))}>
              {riskShort} Risk
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-1 min-w-0 flex-wrap">
          <span className="text-[10px] text-muted-foreground whitespace-nowrap font-medium">{reportId}</span>
          {created && (
            <>
              <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
              <span className="text-[10px] text-muted-foreground whitespace-nowrap truncate">
                {created.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })} · {created.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="px-3 pt-2 space-y-2">

        {/* Primary Assessment - highlighted */}
        <Card className="shadow-sm border-primary/30 bg-primary/5">
          <CardContent className="p-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-[9px] uppercase tracking-wider text-primary font-semibold">Primary Diagnosis</p>
                <h2 className="text-[14px] font-bold text-primary leading-snug mt-1 break-words whitespace-normal">
                  {cls.primary_prediction || 'Analysis'}
                </h2>
              </div>
              {confidencePct != null && setting('show_confidence') && (
                <div data-clinical-only className="text-right shrink-0">
                  <p className={cn('text-lg font-bold leading-none', confColorClass)}>{confidencePct}%</p>
                  <p className="text-[9px] text-muted-foreground mt-0.5">Confidence</p>

                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Risk + Follow-up tiles */}
        <div className="grid grid-cols-2 gap-1.5">
          <Card className="shadow-sm border-border/70">
            <CardContent className="p-2 flex items-center gap-1.5">
              <div className={cn('w-6 h-6 rounded-md flex items-center justify-center border shrink-0', riskChipClass(riskSev))}>
                <AlertTriangle className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] text-muted-foreground leading-none">Risk Level</p>
                <p className="text-[12px] font-semibold text-foreground truncate leading-tight mt-0.5">{riskShort || '—'}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="shadow-sm border-border/70">
            <CardContent className="p-2 flex items-center gap-1.5">
              <div className="w-6 h-6 rounded-md bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
                <FileText className="w-3 h-3" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] text-muted-foreground leading-none">Follow-up</p>
                <p className="text-[12px] font-semibold text-foreground truncate leading-tight mt-0.5">{followUp}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Lesion Images */}
        {isSectionVisible('lesion_images') && images.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            {images.slice(0, 4).map((src, i) => (
              <button
                key={i}
                onClick={() => setZoom(src)}
                className="w-14 h-14 shrink-0 rounded-md overflow-hidden border border-border/60 bg-muted/30 hover:border-primary/40 transition-colors"
              >
                <img src={src} alt={`Lesion ${i + 1}`} className="w-full h-full object-contain" />
              </button>
            ))}
          </div>
        )}

        {/* AI Visualization Collage (Original + Segmented + Heatmap + Polarised) */}
        {isSectionVisible('visualizations') && !hasGeometry && primaryImage && (
          <Card className="shadow-sm border-border/70 overflow-hidden">
            <CardContent className="p-2.5">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Sparkles className="w-3 h-3 text-primary" />
                <p className="text-[10px] font-semibold text-primary uppercase tracking-wide">
                  AI Visualization
                </p>
                {collageLoading && (
                  <span className="text-[9px] text-muted-foreground animate-pulse">generating…</span>
                )}
              </div>
              {collageUrl ? (
                <div className="space-y-2">
                  <button
                    onClick={() => setZoom(collageUrl)}
                    className="w-full max-h-[420px] rounded-md overflow-hidden border border-border/60 bg-muted/30 flex items-center justify-center"
                  >
                    <img
                      src={collageUrl}
                      alt="AI lesion collage: Original, Segmented, Heatmap, Polarised"
                      className="w-full max-h-[420px] h-auto object-contain"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => generateCollage()}
                    disabled={collageLoading}
                    className="text-[10px] font-medium text-primary hover:underline disabled:opacity-50"
                  >
                    Regenerate
                  </button>
                </div>
              ) : collageLoading ? (
                <div className="w-full aspect-square rounded-md bg-muted/40 animate-pulse flex items-center justify-center">
                  <span className="text-[10px] text-muted-foreground">Rendering AI views…</span>
                </div>
              ) : (
                <div className="w-full rounded-md bg-muted/30 p-3 text-center space-y-2">
                  <p className="text-[10px] text-muted-foreground">
                    {collageError ? `Visualization unavailable: ${collageError}` : 'No AI visualization generated yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => generateCollage()}
                    className="text-[10px] font-semibold text-primary hover:underline"
                  >
                    {collageError ? 'Retry' : 'Generate AI Visualization'}
                  </button>
                </div>
              )}
              <p className="mt-1 text-[9px] text-muted-foreground italic leading-snug">
                AI-generated illustrative visualization — not a physical polarised capture or pixel-accurate segmentation.
              </p>
            </CardContent>
          </Card>
        )}



        {/* AI Vision (segmentation + heatmap) */}
        {isSectionVisible('visualizations') && hasGeometry && primaryImage && (
          <Card className="shadow-sm border-border/70">
            <CardContent className="p-2.5">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Sparkles className="w-3 h-3 text-primary" />
                <p className="text-[10px] font-semibold text-primary uppercase tracking-wide">AI Vision</p>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <AiVisionTile label="Original" onClick={() => setZoom(primaryImage)}>
                  <img
                    src={primaryImage}
                    alt="Original"
                    className="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }}
                  />
                </AiVisionTile>
                <AiVisionTile label="Segmented" onClick={() => setZoom(`seg:${primaryImage}`)}>
                  <LesionOverlayCanvas
                    imageUrl={primaryImage}
                    geometry={geometry}
                    mode="segmentation"
                    className="w-full h-full object-cover"
                  />
                </AiVisionTile>
                <AiVisionTile label="Heatmap" onClick={() => setZoom(`heat:${primaryImage}`)}>
                  <LesionOverlayCanvas
                    imageUrl={primaryImage}
                    geometry={geometry}
                    mode="heatmap"
                    className="w-full h-full object-cover"
                  />
                </AiVisionTile>
              </div>
              {Array.isArray(geometry?.heatmap_regions) && geometry!.heatmap_regions!.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {geometry!.heatmap_regions!.slice(0, 4).map((r, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-scoring-poor" />
                      {r.feature || 'feature'}
                    </span>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Key Findings */}
        {isSectionVisible('key_findings') && (
        <Card className="shadow-sm border-border/70">
          <CardContent className="p-2.5">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{sectionLabel('key_findings', 'Key Findings')}</p>
              {measBadge && (
                <span
                  className={cn('text-[9px] font-semibold uppercase tracking-wide', measBadge.tone)}
                  title={measTitle}
                >
                  {measBadge.label}
                </span>
              )}
            </div>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-0.5">
              <li className="flex items-center justify-between" title={measTitle}>
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Ruler className="w-2.5 h-2.5 text-scoring-excellent" /> Diameter
                </span>
                <span className="text-[11px] font-semibold text-foreground">
                  {typeof meas.maximum_diameter_mm === 'number' ? `${meas.maximum_diameter_mm}mm` : '—'}
                </span>
              </li>
              <li className="flex items-center justify-between" title={measTitle}>
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Activity className="w-2.5 h-2.5 text-scoring-excellent" /> Area
                </span>
                <span className="text-[11px] font-semibold text-foreground">
                  {typeof meas.area_mm2 === 'number' ? `${meas.area_mm2}mm²` : '—'}
                </span>
              </li>
              <li className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <Eye className="w-2.5 h-2.5 text-scoring-excellent" /> ABCDE
                </span>
                <span className="text-[11px] font-semibold text-foreground">{abcdeScore}</span>
              </li>
            </ul>
          </CardContent>
        </Card>
        )}

        {/* Differential Diagnosis */}
        {isSectionVisible('differential_diagnosis') && diffs.length > 0 && (
          <Card data-clinical-only className="shadow-sm border-border/70">
            <CardContent className="p-2.5">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Stethoscope className="w-3 h-3 text-primary" />
                <p className="text-[10px] font-semibold text-primary uppercase tracking-wide">Differential Diagnosis</p>
              </div>
              <ul className="space-y-1">
                {diffs.slice(0, 5).map((d, i) => {
                  const name = d.disease || d.name || d.condition || '—';
                  const conf = typeof d.confidence === 'number'
                    ? Math.round(d.confidence <= 1 ? d.confidence * 100 : d.confidence)
                    : null;
                  return (
                    <li key={i} className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11.5px] font-medium text-foreground leading-snug">{name}</p>
                        {d.reason && (
                          <p className="text-[10.5px] text-muted-foreground leading-snug">{d.reason}</p>
                        )}
                      </div>
                      {conf !== null && (
                        <span className="text-[10px] font-semibold text-muted-foreground shrink-0 tabular-nums">
                          {conf}%
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Region-specific findings from layered prompt */}
        {isSectionVisible('region_findings') && (
          <RegionSpecificFindings
            regionSpecific={(data as any)?.region_specific}
            regionKey={regionKeyProp ?? (data as any)?.region_key}
            variant="compact"
          />
        )}

        {/* General care guidance + AI Summary combined */}
        {isSectionVisible('guidance') && (data.clinical_recommendation || data.patient_summary) && (
          <Card className="shadow-sm border-border/70">
            <CardContent className="p-2.5 space-y-1.5">
              {data.clinical_recommendation && (
                <div className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-semibold text-primary uppercase tracking-wide">
                      General Care Guidance
                    </p>
                    <p className="text-[11.5px] text-foreground leading-snug">
                      {hedgeAbsoluteClaims(String(data.clinical_recommendation), (confidencePct ?? 0) >= 85)}
                    </p>
                    <p className="text-[10.5px] text-foreground/70 leading-snug mt-1">
                      This is general guidance only — please discuss it with your treating doctor.
                    </p>
                  </div>
                </div>
              )}
              {data.patient_summary && (
                <div className="flex items-start gap-1.5 pt-1.5 border-t border-border/40">
                  <Sparkles className="w-3 h-3 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] font-semibold text-primary uppercase tracking-wide">AI Summary</p>
                    <p className="text-[11.5px] text-foreground/80 leading-snug">
                      {hedgeAbsoluteClaims(String(data.patient_summary), (confidencePct ?? 0) >= 85)}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

      </div>

      {zoom && (
        <div
          className="fixed inset-0 z-modal bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoom(null)}
        >
          {zoom.startsWith('seg:') || zoom.startsWith('heat:') ? (
            <div className="max-w-full max-h-full" onClick={(e) => e.stopPropagation()}>
              <LesionOverlayCanvas
                imageUrl={zoom.replace(/^(seg|heat):/, '')}
                geometry={geometry}
                mode={zoom.startsWith('seg:') ? 'segmentation' : 'heatmap'}
                className="max-w-[92vw] max-h-[85vh] object-contain rounded-lg"
              />
              <p className="mt-2 text-center text-[11px] text-white/80 uppercase tracking-wider">
                {zoom.startsWith('seg:') ? 'AI Segmentation' : 'AI Heatmap'}
              </p>
            </div>
          ) : (
            <img
              src={zoom}
              alt="Zoom"
              className="max-w-full max-h-full object-contain"
              loading="lazy"
              decoding="async"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
          )}
        </div>
      )}
    </div>
  );
};

// ==============================================================
// Legacy renderer (facial / hair / older skin schema)
// ==============================================================

function extractFindings(type: ReportType, a: any): { findings: Finding[]; impression: string; recommendations: string[]; overall?: number; redFlag?: boolean } {
  if (!a) return { findings: [], impression: '', recommendations: [] };
  const data = a.analysis_data ?? a;
  const top = a;

  const findings: Finding[] = [];
  let impression = '';
  const recommendations: string[] = [];
  let overall: number | undefined;
  let redFlag = false;

  if (type === 'skin') {
    overall = data.overall_score ?? data.overall_health_score;
    const conditions: any[] =
      data.identified_conditions || data.conditions_identified ||
      data.differential_diagnoses || data.differential_diagnosis ||
      data.top_conditions || top.differential_diagnoses || [];
    (Array.isArray(conditions) ? conditions : []).slice(0, 5).forEach((c: any) => {
      const label = asText(c);
      if (!label) return;
      findings.push({
        label,
        severity: severityFromLabel(c.severity || data.severity_level),
        confidence: typeof c.confidence === 'number' ? c.confidence : c.confidence_score ?? c.confidence_percent,
      });
    });
    impression =
      asText(data.primary_diagnosis) || asText(top.primary_diagnosis) ||
      asText(data.clinical_impression) || asText(data.impression) ||
      asText(data.severity_rationale) || asText(conditions[0]);
    const recs = data.recommendations || data.recommended_actions || data.treatment_recommendations || data.management_plan || top.recommended_actions || [];
    (Array.isArray(recs) ? recs : []).slice(0, 3).forEach((r: any) => {
      const t = asText(r);
      if (t) recommendations.push(t);
    });
    const risk = data.risk_stratification;
    if (
      risk?.malignancy_risk === 'high' || risk?.malignancy_risk === 'very_high' ||
      risk?.biopsy_recommended || top.biopsy_recommended ||
      data.severity_level === 'critical' || data.severity_level === 'severe' ||
      (data.red_flags_detected?.length > 0)
    ) redFlag = true;
  } else if (type === 'facial') {
    overall = data.overall_skin_score ?? data.overall_health_score ?? a.overall_health_score;
    const map: Array<[string, any]> = [
      ['Acne', data.acne_score ?? data.acne?.score],
      ['Wrinkles', data.wrinkles_score ?? data.wrinkles?.score],
      ['Pigmentation', data.pigmentation_score ?? data.pigmentation?.score],
      ['Pores', data.pores_score ?? data.pores?.score],
      ['Hydration', data.hydration_score ?? data.hydration?.score],
      ['Redness', data.redness_score ?? data.redness?.score],
    ];
    map.forEach(([label, val]) => {
      if (typeof val === 'number') findings.push({ label, score: val, severity: severityFromScore(val) });
    });
    impression = asText(data.primary_concern) || asText(data.clinical_impression) || asText(data.summary) || asText(data.primary_diagnosis);
    const recs = data.recommendations || data.treatment_recommendations || [];
    (Array.isArray(recs) ? recs : []).slice(0, 3).forEach((r: any) => {
      const t = asText(r);
      if (t) recommendations.push(t);
    });
  } else if (type === 'hair') {
    overall = data.overall_hair_health_score ?? a.overall_health_score;
    const map: Array<[string, any]> = [
      ['Density', data.density_score ?? data.hair_density],
      ['Scalp Health', data.scalp_health_score],
      ['Thickness', data.thickness_score],
      ['Hair Loss', data.hair_loss_score],
      ['Dandruff', data.dandruff_score],
    ];
    map.forEach(([label, val]) => {
      if (typeof val === 'number') findings.push({ label, score: val, severity: severityFromScore(val) });
    });
    impression = asText(data.primary_concern) || asText(data.clinical_impression) || asText(data.diagnosis) || asText(data.primary_diagnosis);
    const recs = data.recommendations || data.treatment_recommendations || [];
    (Array.isArray(recs) ? recs : []).slice(0, 3).forEach((r: any) => {
      const t = asText(r);
      if (t) recommendations.push(t);
    });
  }

  return {
    findings: findings.slice(0, 5),
    impression: (impression || '').slice(0, 280),
    recommendations: recommendations.filter(Boolean).slice(0, 3),
    overall,
    redFlag,
  };
}

export const SimplifiedDermReport: React.FC<SimplifiedDermReportProps> = ({
  type,
  analysis,
  patientName,
  createdAt,
  images = [],
}) => {
  const data = analysis?.analysis_data ?? analysis;

  // Route to new DermAI Vision renderer for targeted skin when schema matches.
  if (type === 'skin' && isDermAISchema(data)) {
    return (
      <DermAISkinReport
        data={data}
        patientName={patientName}
        createdAt={createdAt}
        images={images}
        initialCollageUrl={
          typeof analysis?.collage_url === 'string' ? analysis.collage_url : null
        }
        analysisId={typeof analysis?.id === 'string' ? analysis.id : undefined}
        regionKey={typeof analysis?.region_key === 'string' ? analysis.region_key : null}

      />
    );
  }

  const [zoom, setZoom] = useState<string | null>(null);
  const { findings, impression, recommendations, overall, redFlag } = useMemo(
    () => extractFindings(type, analysis),
    [type, analysis]
  );

  const { patientId: resolvedPatientId } = useReportPatient(analysis);
  const overallSev = severityFromScore(overall);
  const typeLabel = type === 'facial' ? 'Facial' : type === 'hair' ? 'Hair' : 'Targeted Skin';

  return (
    <div className="p-3 space-y-3 max-w-lg mx-auto">
      <Card className="overflow-hidden">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{typeLabel} Analysis</p>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-semibold text-white truncate">{patientName || 'Patient'}</h1>
                {(resolvedPatientId || analysis?.patient_id) && (
                  <Badge variant="outline" className="bg-emerald-500/15 border-emerald-500/30 text-emerald-300 text-[10px] px-1.5 py-0">
                    ID: {resolvedPatientId || 'Not assigned'}
                  </Badge>
                )}
              </div>
              {createdAt && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {new Date(createdAt).toLocaleString()}
                </p>
              )}
              <ReportSchemaBadge data={data} className="mt-1.5" />
            </div>
            {typeof overall === 'number' && (
              <div className={cn('rounded-xl border px-3 py-2 text-center min-w-[70px]', sevChip[overallSev!])}>
                <p className="text-[10px] font-medium uppercase">Overall</p>
                <p className="text-xl font-bold leading-none">{Math.round(overall)}</p>
                <p className="text-[9px]">/ 100</p>
              </div>
            )}
          </div>

          {redFlag && (
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-scoring-critical/10 border border-scoring-critical/30 p-2.5">
              <AlertTriangle className="w-4 h-4 text-scoring-critical shrink-0 mt-0.5" />
              <p className="text-xs text-scoring-critical font-medium">
                Critical findings detected — clinical follow-up recommended.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {impression && (
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-1.5">
              <Stethoscope className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Impression</p>
            </div>
            <p className="text-sm text-foreground leading-snug">{impression}</p>
          </CardContent>
        </Card>
      )}

      {findings.length > 0 && (
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <Activity className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Key Findings</p>
            </div>
            <ul className="space-y-1.5">
              {findings.map((f, i) => (
                <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-2">
                  <span className="text-sm text-foreground truncate">{f.label}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {typeof f.score === 'number' && (
                      <span className="text-xs font-semibold text-foreground">{Math.round(f.score)}</span>
                    )}
                    {typeof f.confidence === 'number' && (
                      <span className="text-[10px] text-muted-foreground">
                        {Math.round(f.confidence * (f.confidence <= 1 ? 100 : 1))}%
                      </span>
                    )}
                    <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0 border', sevChip[f.severity || 'neutral'])}>
                      {f.severity}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {recommendations.length > 0 && (
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Recommended Action</p>
            </div>
            <ul className="space-y-1.5">
              {recommendations.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm text-foreground">
                  <CheckCircle2 className="w-4 h-4 text-scoring-good shrink-0 mt-0.5" />
                  <span className="leading-snug">{r}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {images.length > 0 && (
        <Card>
          <CardContent className="p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
              Captured Images ({images.length})
            </p>
            <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
              {images.map((src, i) => (
                <button
                  key={i}
                  onClick={() => setZoom(src)}
                  className="shrink-0 w-20 h-20 rounded-lg overflow-hidden border border-border"
                >
                  <img src={src} alt={`Capture ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {findings.length === 0 && !impression && (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No structured findings available for this analysis.
          </CardContent>
        </Card>
      )}

      {zoom && (
        <div
          className="fixed inset-0 z-modal bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoom(null)}
        >
          <img src={zoom} alt="Zoom" className="max-w-full max-h-full object-contain" />
        </div>
      )}
    </div>
  );
};

export default SimplifiedDermReport;
