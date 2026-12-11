import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import DOMPurify from 'dompurify';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Brain,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Heart,
  Info,
  Mic,
  Microscope,
  Pill,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  User,
  X,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SendReportWhatsApp } from '@/components/reports/SendReportWhatsApp';
import { facialSummaryMetrics } from '@/lib/reports/facialReportValues';

interface ModernUnifiedReportViewProps {
  type: 'facial' | 'hair' | 'skin';
  reportData: any;
  patientName: string;
  patientPhone?: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  allowPrint?: boolean;
  allowDownload?: boolean;
  allowShare?: boolean;
  onBack: () => void;
  onSwitchToClassic: () => void;
  onOpenVoiceRx?: () => void;
  onPrint?: () => void;
  onDownloadPdf?: () => void;
}

const TYPE_CONFIG = {
  facial: {
    title: 'Comprehensive Facial Analysis',
    badge: 'bg-stone-100 text-stone-800 border-stone-300',
    ring: 'stroke-stone-900',
    bar: 'bg-stone-900',
    icon: Brain,
    fallbackImg: '/dummy-reports/facial-scan.svg',
  },
  hair: {
    title: 'Comprehensive Hair & Trichoscopy Analysis',
    badge: 'bg-stone-100 text-stone-800 border-stone-300',
    ring: 'stroke-stone-900',
    bar: 'bg-stone-900',
    icon: Heart,
    fallbackImg: '/dummy-reports/hair-scan.svg',
  },
  skin: {
    title: 'Targeted Skin Dermoscopy Analysis',
    badge: 'bg-stone-100 text-stone-800 border-stone-300',
    ring: 'stroke-stone-900',
    bar: 'bg-stone-900',
    icon: Zap,
    fallbackImg: '/dummy-reports/skin-scan.svg',
  },
} as const;

function getSemanticColors(pct: number, invert = false) {
  const effective = invert ? 100 - pct : pct;
  if (effective >= 75) {
    return {
      bar: 'bg-emerald-600',
      stroke: 'stroke-emerald-600',
      text: 'text-emerald-700',
      badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      label: invert ? 'Low' : 'Good',
    };
  }
  if (effective >= 50) {
    return {
      bar: 'bg-amber-500',
      stroke: 'stroke-amber-500',
      text: 'text-amber-700',
      badge: 'bg-amber-50 text-amber-800 border-amber-200',
      label: invert ? 'Moderate' : 'Fair',
    };
  }
  return {
    bar: 'bg-rose-600',
    stroke: 'stroke-rose-600',
    text: 'text-rose-700',
    badge: 'bg-rose-50 text-rose-800 border-rose-200',
    label: invert ? 'High' : 'Needs Care',
  };
}

function ScoreRing({ score, label, ringClass }: { score: number; label: string; ringClass?: string }) {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const semantic = getSemanticColors(clamped);

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-24 h-24">
        <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            className="text-slate-200"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={ringClass || semantic.stroke}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-900 tabular-nums">{clamped}</span>
          <span className="text-[10px] font-medium text-slate-400 uppercase">/ 100</span>
        </div>
      </div>
      <span className="text-xs font-medium text-slate-600 mt-1">{label}</span>
    </div>
  );
}

function MetricBar({
  label,
  value,
  max = 10,
  barClass,
  subtitle,
  invertSemantic = false,
}: {
  label: string;
  value: number;
  max?: number;
  barClass?: string;
  subtitle?: string;
  invertSemantic?: boolean;
}) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const semantic = getSemanticColors(pct, invertSemantic);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs gap-2">
        <span className="font-medium text-slate-700 truncate">{label}</span>
        <span className={`font-semibold tabular-nums flex-shrink-0 ${semantic.text}`}>
          {max === 100 ? Math.round(value) : value.toFixed(1)}/{max}
        </span>
      </div>
      <div className="h-2 bg-slate-200/80 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${barClass || semantic.bar}`} style={{ width: `${pct}%` }} />
      </div>
      {subtitle && <p className="text-[11px] text-slate-500 leading-snug">{subtitle}</p>}
    </div>
  );
}

export const ModernUnifiedReportView: React.FC<ModernUnifiedReportViewProps> = ({
  type,
  reportData,
  patientName,
  patientPhone,
  clinicName,
  allowPrint = true,
  allowDownload = true,
  allowShare = true,
  onBack,
  onSwitchToClassic,
  onOpenVoiceRx,
  onPrint,
  onDownloadPdf,
}) => {
  const cfg = TYPE_CONFIG[type];
  const TypeIcon = cfg.icon;

  const galleryImages = useMemo(() => {
    const items: Array<{ label: string; url: string }> = [];
    if (type === 'facial') {
      const candidates = [
        { label: 'Primary', url: reportData?.primary_image_url },
        { label: 'Forehead', url: reportData?.forehead_image_url },
        { label: 'Right Cheek', url: reportData?.right_cheek_image_url },
        { label: 'Left Cheek', url: reportData?.left_cheek_image_url },
        { label: 'Chin', url: reportData?.chin_image_url },
        { label: 'Nose', url: reportData?.nose_image_url },
      ];
      candidates.forEach((c) => {
        if (c.url) items.push({ label: c.label, url: c.url });
      });
    } else if (type === 'hair') {
      const candidates = [
        { label: 'Frontal', url: reportData?.frontal_image_url },
        { label: 'Crown', url: reportData?.crown_image_url },
        { label: 'Left Side', url: reportData?.left_side_image_url },
        { label: 'Right Side', url: reportData?.right_side_image_url },
        { label: 'Occipital', url: reportData?.back_image_url },
        { label: 'Macro', url: reportData?.macro_image_url },
      ];
      candidates.forEach((c) => {
        if (c.url) items.push({ label: c.label, url: c.url });
      });
    } else {
      if (reportData?.image_url) items.push({ label: 'Dermoscopy', url: reportData.image_url });
      if (Array.isArray(reportData?.additional_image_urls)) {
        reportData.additional_image_urls.forEach((url: string, i: number) => {
          if (url) items.push({ label: `View ${i + 2}`, url });
        });
      }
    }
    if (items.length === 0) {
      items.push({ label: 'Clinical Capture', url: cfg.fallbackImg });
    }
    return items;
  }, [type, reportData, cfg.fallbackImg]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const activeImage = galleryImages[activeImageIdx] || galleryImages[0];

  const summary = useMemo(() => {
    if (type === 'facial') {
      const u = reportData?.unified_analysis_data || {};
      const exec = u.executive_summary || {};
      const diff = u.differential_diagnosis?.primary;
      const meta = u.report_metadata || {};
      return {
        score: exec.overall_score ?? reportData?.overall_analysis?.overall_skin_health_score ?? 80,
        scoreLabel: 'Skin Health Score',
        diagnosis: diff?.condition || reportData?.overall_analysis?.summary || 'Facial Skin Assessment',
        severity: exec.clinical_severity || 'Mild',
        priority: exec.treatment_priority || 'Routine',
        confidence: meta.confidence_percentage ?? diff?.confidence ?? 89,
        imageQuality: meta.image_quality ? `${meta.image_quality}/10` : null,
        prognosis: exec.prognosis || 'Favorable with consistent care.',
        concerns: exec.primary_concerns || [],
      };
    }
    if (type === 'hair') {
      const oa = reportData?.overall_analysis || {};
      const pd = oa.primary_diagnosis || {};
      return {
        score: reportData?.overall_health_score ?? oa.overall_health_score ?? 76,
        scoreLabel: 'Hair Health Score',
        diagnosis: pd.name || 'Comprehensive Trichoscopy Assessment',
        severity: pd.severity_level || 'Mild to Moderate',
        priority: oa.treatment_priority || 'Routine',
        confidence: pd.diagnostic_confidence_percent ?? 87,
        imageQuality: null,
        prognosis: pd.rationale || 'Preserved follicular density with early miniaturization.',
        concerns: oa.primary_concerns || [],
      };
    }
    const ds = reportData?.doctor_summary || {};
    const cs = reportData?.clinical_scores || {};
    return {
      score: cs.diagnostic_confidence_score ?? reportData?.confidence_score ?? 90,
      scoreLabel: 'Diagnostic Confidence',
      diagnosis: ds.one_line_diagnosis || reportData?.diagnosis_name || 'Targeted Skin Assessment',
      severity: reportData?.region ? `${reportData.region}` : 'Localized',
      priority: ds.action_required || 'Routine Review',
      confidence: cs.diagnostic_confidence_score ?? reportData?.confidence_score ?? 90,
      imageQuality: reportData?.image_quality_assessment?.overall_score
        ? `${reportData.image_quality_assessment.overall_score}/100`
        : null,
      prognosis: ds.key_finding || 'Well-demarcated localized presentation.',
      concerns: [],
    };
  }, [type, reportData]);

  const createdDate = reportData?.created_at ? new Date(reportData.created_at) : new Date();

  return (
    <div className="min-h-full w-full bg-[#FCFCFB] pb-10">
      {/* Top Clinical Action Bar (non-overlapping) */}
      <div className="bg-[#FEFEFD] border-b border-stone-200 px-4 sm:px-6 lg:px-8 py-3">
        <div className="w-full flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="sm"
              onClick={onBack}
              className="h-8 px-2.5 gap-1.5 text-slate-700 hover:bg-slate-900 hover:text-white transition-all duration-150"
            >
              <ArrowLeft className="w-4 h-4" />
              Reports
            </Button>
            <div className="h-5 w-px bg-slate-200 hidden sm:block" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {patientName || 'Patient Report'}
                </h1>
                <Badge variant="outline" className={`${cfg.badge} text-xs gap-1`}>
                  <TypeIcon className="w-3 h-3" />
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-2">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {format(createdDate, 'MMM d, yyyy · h:mm a')}
                </span>
                {clinicName && <span>· {clinicName}</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onOpenVoiceRx && (
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenVoiceRx}
                className="h-8 text-xs gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 hover:shadow-sm transition-all duration-150 group"
              >
                <Mic className="w-3.5 h-3.5 text-slate-700 group-hover:text-white transition-colors" />
                <Pill className="w-3.5 h-3.5 text-slate-700 group-hover:text-white transition-colors" />
                <span className="hidden md:inline">Voice Rx</span>
              </Button>
            )}
            {allowShare && reportData?.id && (
              <SendReportWhatsApp
                reportId={reportData.id}
                reportType={type}
                patientName={patientName || 'Patient'}
                patientPhone={patientPhone}
                reportData={reportData}
              />
            )}
            {allowPrint && onPrint && (
              <Button
                variant="outline"
                size="sm"
                onClick={onPrint}
                className="h-8 text-xs gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 hover:shadow-sm transition-all duration-150"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Print</span>
              </Button>
            )}
            {allowDownload && onDownloadPdf && (
              <Button
                variant="outline"
                size="sm"
                onClick={onDownloadPdf}
                className="h-8 text-xs gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 hover:shadow-sm transition-all duration-150"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">PDF</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={onSwitchToClassic}
              className="h-8 text-xs gap-1.5 bg-slate-900 hover:bg-slate-700 text-white hover:shadow-sm hover:-translate-y-[1px] active:translate-y-0 transition-all duration-150"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Classic View
            </Button>
          </div>
        </div>
      </div>

      {/* Main Dossier Body */}
      <div className="w-full px-4 sm:px-6 lg:px-8 pt-5 space-y-5">
        {/* Executive Hero: Scan Image + Clinical Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Image Viewer */}
          <Card className="lg:col-span-4 border-slate-200 shadow-sm overflow-hidden bg-white flex flex-col">
            <CardContent className="p-4 flex flex-col justify-between flex-1 gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Clinical Capture
                </span>
                <span className="text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                  {activeImage.label}
                </span>
              </div>
              <div className="relative rounded-xl overflow-hidden bg-slate-100 border border-slate-300/80 aspect-[4/3] flex items-center justify-center">
                <img
                  src={activeImage.url}
                  alt={activeImage.label}
                  className="w-full h-full object-contain"
                />
              </div>
              {galleryImages.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {galleryImages.map((img, i) => (
                    <button
                      key={`${img.label}-${i}`}
                      type="button"
                      onClick={() => setActiveImageIdx(i)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap border transition-all duration-150 ${
                        i === activeImageIdx
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      {img.label}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Executive Summary Card */}
          <Card className="lg:col-span-8 border-slate-200 shadow-sm bg-white flex flex-col justify-between">
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    <Stethoscope className="w-3.5 h-3.5" />
                    {cfg.title}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 leading-snug">
                    {summary.diagnosis}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Badge variant="outline" className="bg-slate-100 text-slate-800 border-slate-300 text-xs">
                      Severity: {summary.severity}
                    </Badge>
                    <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-xs">
                      AI Confidence: {summary.confidence}%
                    </Badge>
                    {summary.imageQuality && (
                      <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200 text-xs">
                        Quality: {summary.imageQuality}
                      </Badge>
                    )}
                    <Badge variant="outline" className="bg-slate-900 text-white border-slate-900 text-xs">
                      Priority: {summary.priority}
                    </Badge>
                  </div>
                </div>
                <div className="flex-shrink-0">
                  <ScoreRing score={summary.score} label={summary.scoreLabel} />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Clinical Impression &amp; Prognosis
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">{summary.prognosis}</p>
              </div>

              {summary.concerns.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Primary Concerns
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {summary.concerns.map((c: string, i: number) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md font-medium"
                      >
                        <AlertCircle className="w-3 h-3 text-slate-500" />
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* FACIAL SECTIONS */}
        {type === 'facial' && reportData?.unified_analysis_data && (
          <FacialDetailsSection data={reportData.unified_analysis_data} barClass={cfg.bar} />
        )}

        {/* HAIR SECTIONS */}
        {type === 'hair' && <HairDetailsSection data={reportData} barClass={cfg.bar} />}

        {/* SKIN SECTIONS */}
        {type === 'skin' && <SkinDetailsSection data={reportData} barClass={cfg.bar} />}

        {/* Clinical Disclaimer Footer */}
        <Card className="border-slate-200 bg-white/80">
          <CardContent className="p-4 flex items-start gap-3 text-xs text-slate-500">
            <Info className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
            <p>
              <span className="font-semibold text-slate-700">AI-Generated Clinical Support Summary:</span>{' '}
              This report assists clinical decision-making and does not replace in-person dermatologic examination, dermoscopy, or biopsy when clinically indicated.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

function FacialDetailsSection({ data, barClass }: { data: any; barClass: string }) {
  const scoring = data?.comprehensive_scoring || {};
  const regions = data?.regional_analysis || {};
  const treatment = data?.treatment_recommendations || {};
  const bioAge = data?.biological_age_assessment;
  const skinType = scoring?.skin_type_classification;
  const exec = data?.executive_summary || {};
  const diff = data?.differential_diagnosis;
  const redFlags = data?.red_flag_indicators;
  const risk = data?.risk_profiling;
  const aiConf = data?.ai_confidence_indicators;
  const followUp = data?.follow_up_plan;

  const summaryMetrics = useMemo(() => {
    const m = facialSummaryMetrics(scoring);
    return [
      { label: 'Acne Control', value: m.acne },
      { label: 'Pigmentation', value: m.pigmentation },
      { label: 'Texture Quality', value: m.texture },
      { label: 'Hydration', value: m.hydration },
      { label: 'Aging Signs', value: m.aging },
      { label: 'Redness', value: m.redness },
    ].filter((x) => Number.isFinite(x.value));
  }, [scoring]);

  const detailedCategories = [
    { title: 'Texture & Surface', items: scoring?.texture_surface },
    { title: 'Pigmentation', items: scoring?.pigmentation },
    { title: 'Acne Classification', items: scoring?.acne_classification },
    { title: 'Sebum & Inflammation', items: scoring?.sebum_inflammation },
    { title: 'Aging & Elasticity', items: scoring?.aging_elasticity },
    { title: 'Hydration & Barrier', items: scoring?.hydration_barrier },
  ].filter((cat) => cat.items && Object.keys(cat.items).length > 0);

  const regionList = [
    { key: 'forehead', label: 'Forehead', item: regions.forehead },
    { key: 'right_cheek', label: 'Right Cheek', item: regions.right_cheek },
    { key: 'left_cheek', label: 'Left Cheek', item: regions.left_cheek },
    { key: 'chin_region', label: 'Chin & Jawline', item: regions.chin_region },
    { key: 'nose_profile', label: 'Nose & T-Zone', item: regions.nose_profile },
    { key: 'periocular', label: 'Periocular', item: regions.periocular },
  ].filter((r) => r.item);

  const phases = [
    { title: 'Immediate Care', data: treatment.immediate_management },
    { title: 'Short-Term Plan', data: treatment.short_term },
    { title: 'Medium-Term Plan', data: treatment.medium_term },
    { title: 'Maintenance', data: treatment.long_term_maintenance },
  ].filter((p) => p.data?.items?.length);

  const procedures = risk?.procedural_suitability
    ? [
        { label: 'Chemical Peels', item: risk.procedural_suitability.chemical_peels },
        { label: 'Microneedling', item: risk.procedural_suitability.microneedling },
        { label: 'Laser Therapies', item: risk.procedural_suitability.laser_therapies },
        { label: 'Comedone Extraction', item: risk.procedural_suitability.comedone_extraction },
        { label: 'Isotretinoin', item: risk.procedural_suitability.isotretinoin },
      ].filter((p) => p.item)
    : [];

  return (
    <div className="space-y-5">
      {/* 6 Core Domain Scores */}
      {summaryMetrics.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {summaryMetrics.map((m) => {
            const sem = getSemanticColors(m.value);
            return (
              <Card key={m.label} className="border-slate-200 shadow-sm bg-white">
                <CardContent className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-medium text-slate-500 truncate">{m.label}</span>
                    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 font-semibold ${sem.badge}`}>
                      {sem.label}
                    </Badge>
                  </div>
                  <p className="text-2xl font-bold text-slate-900 tabular-nums">
                    {Math.round(m.value)}
                    <span className="text-xs font-normal text-slate-400"> /100</span>
                  </p>
                  <div className="h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${sem.bar}`} style={{ width: `${Math.min(100, m.value)}%` }} />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Clinical Severity Indices + Alerts + Bio Age */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-slate-700" />
              Clinical Severity &amp; Risk Screening
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-lg bg-slate-100/80 border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">GAGS Score</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {exec.gags_score ?? '—'}/44
                </p>
              </div>
              <div className="rounded-lg bg-slate-100/80 border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">IGA Score</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  Grade {exec.iga_score ?? '—'}
                </p>
              </div>
              <div className="rounded-lg bg-slate-100/80 border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Malignancy Risk</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {redFlags?.malignancy_risk?.score ?? 8}%
                </p>
              </div>
              <div className="rounded-lg bg-slate-100/80 border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500">Infection Risk</p>
                <p className="text-lg font-bold text-slate-900 tabular-nums">
                  {redFlags?.infection_risk?.score ?? 12}%
                </p>
              </div>
            </div>

            {risk && (
              <div className="grid grid-cols-3 gap-2.5 pt-1">
                {risk.pih_risk && (
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <p className="text-[11px] text-slate-500">PIH Risk</p>
                    <p className="text-base font-bold text-slate-900">{risk.pih_risk.score}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{risk.pih_risk.assessment}</p>
                  </div>
                )}
                {risk.keloid_risk && (
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <p className="text-[11px] text-slate-500">Keloid Risk</p>
                    <p className="text-base font-bold text-slate-900">{risk.keloid_risk.score}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{risk.keloid_risk.assessment}</p>
                  </div>
                )}
                {risk.photosensitivity_risk && (
                  <div className="rounded-lg border border-slate-200 p-2.5">
                    <p className="text-[11px] text-slate-500">Photosensitivity</p>
                    <p className="text-base font-bold text-slate-900">{risk.photosensitivity_risk.score}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{risk.photosensitivity_risk.assessment}</p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6 border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <User className="w-4 h-4 text-slate-700" />
              Skin Profile &amp; Biological Skin Age
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3.5">
            {bioAge && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center bg-slate-100/80 rounded-xl p-3 border border-slate-200">
                  <div>
                    <p className="text-[11px] text-slate-500">Chronological</p>
                    <p className="text-lg font-bold text-slate-900">{bioAge.chronological_age} yrs</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Skin Age</p>
                    <p className="text-lg font-bold text-slate-900">{bioAge.biological_skin_age} yrs</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Delta</p>
                    <p className="text-lg font-bold text-slate-700">
                      {bioAge.age_difference > 0 ? `+${bioAge.age_difference}` : bioAge.age_difference} yrs
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="rounded-lg bg-slate-100/60 border border-slate-200 p-2">
                    <p className="text-[11px] text-slate-500">Photoaging</p>
                    <p className="font-bold text-slate-900">{bioAge.photoaging_score ?? '—'}</p>
                  </div>
                  <div className="rounded-lg bg-slate-100/60 border border-slate-200 p-2">
                    <p className="text-[11px] text-slate-500">Elasticity Loss</p>
                    <p className="font-bold text-slate-900">{bioAge.elasticity_decline_score ?? '—'}</p>
                  </div>
                  <div className="rounded-lg bg-slate-100/60 border border-slate-200 p-2">
                    <p className="text-[11px] text-slate-500">Volume Loss</p>
                    <p className="font-bold text-slate-900">{bioAge.volume_loss_score ?? '—'}</p>
                  </div>
                </div>
              </div>
            )}
            {skinType && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {skinType.fitzpatrick_type && (
                  <div className="p-2.5 rounded-lg bg-slate-100/80 border border-slate-200">
                    <span className="font-semibold text-slate-900">{skinType.fitzpatrick_type.type}: </span>
                    <span className="text-slate-600">{skinType.fitzpatrick_type.assessment}</span>
                  </div>
                )}
                {skinType.skin_character && (
                  <div className="p-2.5 rounded-lg bg-slate-100/80 border border-slate-200">
                    <span className="font-semibold text-slate-900">{skinType.skin_character.type} Skin: </span>
                    <span className="text-slate-600">{skinType.skin_character.assessment}</span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Differential Diagnosis */}
      {diff?.primary && (
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Microscope className="w-4 h-4 text-slate-700" />
              Differential Diagnosis
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 p-4 bg-slate-100/75 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Primary Diagnosis</p>
                  <h4 className="text-base font-bold text-slate-900">{diff.primary.condition}</h4>
                </div>
                <Badge className="bg-slate-900 text-white">{diff.primary.confidence}%</Badge>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-700 mb-1">Criteria Met</p>
                  <ul className="space-y-1 text-slate-600">
                    {(diff.primary.criteria_met || []).map((c: string, i: number) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-slate-700 flex-shrink-0 mt-0.5" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-700 mb-1">Criteria Not Met</p>
                  <ul className="space-y-1 text-slate-600">
                    {(diff.primary.criteria_not_met || []).map((c: string, i: number) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <X className="w-3.5 h-3.5 text-slate-400 flex-shrink-0 mt-0.5" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              {diff.primary.recommended_tests?.length > 0 && (
                <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2">
                  <span className="font-semibold text-slate-800">Recommended Tests: </span>
                  {diff.primary.recommended_tests.join(', ')}
                </p>
              )}
            </div>

            {diff.secondary && (
              <div className="rounded-xl border border-slate-200 p-4 bg-white space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Secondary Consideration</p>
                    <h4 className="text-base font-bold text-slate-900">{diff.secondary.condition}</h4>
                  </div>
                  <Badge variant="outline" className="text-slate-700">{diff.secondary.confidence}%</Badge>
                </div>
                <ul className="space-y-1 text-xs text-slate-600">
                  {(diff.secondary.criteria_met || []).map((c: string, i: number) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-slate-700 flex-shrink-0 mt-0.5" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Regional Analysis */}
      {regionList.length > 0 && (
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-slate-700" />
              Regional Facial Assessment
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {regionList.map((r) => {
              const sem = getSemanticColors(r.item.overall_score);
              return (
              <div key={r.key} className="rounded-xl border border-slate-200 p-3.5 bg-slate-100/75 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">{r.label}</span>
                  <Badge variant="outline" className={`text-xs tabular-nums ${sem.badge}`}>
                    {r.item.overall_score}/100
                  </Badge>
                </div>
                <ul className="space-y-1 text-xs text-slate-600">
                  {(r.item.key_findings || []).map((f: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-slate-400 mt-0.5">•</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                {r.item.treatment_focus && (
                  <p className="text-[11px] font-medium text-slate-800 bg-slate-200/75 rounded-md px-2 py-1 border border-slate-300/70">
                    Focus: {r.item.treatment_focus}
                  </p>
                )}
              </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Procedural Suitability Matrix */}
      {procedures.length > 0 && (
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-slate-700" />
              Procedural Suitability Assessment
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {procedures.map((p) => (
              <div key={p.label} className="rounded-xl border border-slate-200 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{p.label}</span>
                  <Badge variant="outline" className="text-[11px] tabular-nums">{p.item.score}%</Badge>
                </div>
                <p className="text-[11px] text-slate-600 leading-snug">{p.item.assessment}</p>
                {p.item.contraindications?.length > 0 && (
                  <p className="text-[11px] text-slate-700 bg-slate-100 rounded px-2 py-1">
                    Caution: {p.item.contraindications.join(', ')}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Detailed Clinical Metrics (All 6 Categories) */}
      {detailedCategories.length > 0 && (
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-700" />
              Detailed Clinical Metrics
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {detailedCategories.map((cat) => (
              <div key={cat.title} className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-100/70">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">{cat.title}</h4>
                <div className="space-y-2.5">
                  {Object.entries(cat.items).map(([key, val]: [string, any]) => {
                    if (!val || typeof val.score !== 'number') return null;
                    const label = key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
                    return (
                      <MetricBar
                        key={key}
                        label={label}
                        value={val.score}
                        max={10}
                        subtitle={val.assessment}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* AI Confidence & Structured Follow-Up Plan */}
      {(aiConf || followUp) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {aiConf && (
            <Card className="lg:col-span-5 border-slate-200 shadow-sm bg-white">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Brain className="w-4 h-4 text-slate-700" />
                  AI Analysis Confidence
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-100/80 border border-slate-200">
                  <span className="font-medium text-slate-700">Overall Confidence</span>
                  <Badge className="bg-slate-900 text-white">{aiConf.overall_confidence}</Badge>
                </div>
                {aiConf.image_quality_limitations && (
                  <p className="text-slate-600">{aiConf.image_quality_limitations}</p>
                )}
                {aiConf.section_confidence && (
                  <div className="space-y-1.5 pt-1">
                    {Object.entries(aiConf.section_confidence).map(([k, v]: [string, any]) => (
                      <div key={k} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                        <span className="text-slate-600 capitalize">{k.replace(/_/g, ' ')}</span>
                        <span className="font-semibold text-slate-800">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {followUp && (
            <Card className="lg:col-span-7 border-slate-200 shadow-sm bg-white">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-700" />
                  Structured Follow-Up Plan
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[followUp.short_term_followup, followUp.medium_term_followup]
                  .filter(Boolean)
                  .map((fu: any, i: number) => (
                    <div key={i} className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-100/70">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">
                          {i === 0 ? 'Short-Term Review' : 'Medium-Term Review'}
                        </span>
                        <Badge variant="outline">{fu.timing}</Badge>
                      </div>
                      <p className="text-slate-600">{fu.clinical_focus}</p>
                      {fu.escalation_triggers?.length > 0 && (
                        <p className="text-[11px] text-slate-500">
                          <span className="font-semibold text-slate-700">Escalate if: </span>
                          {fu.escalation_triggers.join(', ')}
                        </p>
                      )}
                    </div>
                  ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Phased Treatment Plan */}
      {phases.length > 0 && (
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-slate-700" />
              Recommended Clinical Regimen
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {phases.map((phase) => (
              <div key={phase.title} className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    {phase.title}
                  </h4>
                  {phase.data.timeline && (
                    <span className="text-[11px] text-slate-500">{phase.data.timeline}</span>
                  )}
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {phase.data.items.map((item: string, i: number) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 flex-shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function HairDetailsSection({ data, barClass }: { data: any; barClass: string }) {
  const oa = data?.overall_analysis || {};
  const pd = oa.primary_diagnosis || {};
  const diffs = oa.differential_diagnoses || [];
  const regions = [
    { label: 'Frontal', item: data?.frontal_analysis },
    { label: 'Crown', item: data?.crown_analysis },
    { label: 'Left Temporal', item: data?.left_side_analysis },
    { label: 'Right Temporal', item: data?.right_side_analysis },
    { label: 'Occipital', item: data?.back_analysis },
    { label: 'Macro Trichoscopy', item: data?.macro_analysis },
  ].filter((r) => r.item);

  return (
    <div className="space-y-5">
      {/* Primary & Differential Diagnosis */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Microscope className="w-4 h-4 text-slate-700" />
              Trichoscopy Classification &amp; Differential
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                <p className="text-[11px] text-slate-500">Norwood / Hamilton</p>
                <p className="text-sm font-bold text-slate-900">{pd.norwood_hamilton_stage || 'Stage II'}</p>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                <p className="text-[11px] text-slate-500">Most Affected</p>
                <p className="text-sm font-bold text-slate-900">{pd.region_most_affected || 'Crown & Frontal'}</p>
              </div>
              <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                <p className="text-[11px] text-slate-500">Follow-Up</p>
                <p className="text-sm font-bold text-slate-900">{oa.recommended_follow_up || '12 weeks'}</p>
              </div>
            </div>
            {diffs.length > 0 && (
              <div className="space-y-2 pt-1">
                <p className="font-semibold text-slate-700">Differential Considerations</p>
                {diffs.map((d: any, i: number) => (
                  <div key={i} className="rounded-lg border border-slate-200 p-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{d.name}</p>
                      <p className="text-slate-600 mt-0.5">{d.rationale}</p>
                    </div>
                    <Badge variant="outline">{d.confidence_percent}%</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-slate-700" />
              Care &amp; Follow-Up Guidance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs text-slate-600">
            {(regions[0]?.item?.recommended_actions || []).map((act: string, i: number) => (
              <div key={i} className="flex items-start gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 flex-shrink-0 mt-0.5" />
                <span>{act}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Regional Trichoscopy Grid */}
      <Card className="border-slate-200 shadow-sm bg-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-slate-700" />
            Regional Trichoscopy &amp; Follicular Density
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {regions.map((r) => {
            const density = r.item?.hair_density?.follicles_per_cm2;
            const thickness = r.item?.hair_thickness?.average_thickness_microns;
            const ratio = r.item?.growth_cycle?.anagen_to_telogen_ratio;
            const sem = getSemanticColors(r.item.region_health_score);
            return (
              <div key={r.label} className="rounded-xl border border-slate-200 p-4 bg-slate-100/70 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">{r.label}</span>
                  <Badge variant="outline" className={`text-xs ${sem.badge}`}>
                    {r.item.region_health_score}/100
                  </Badge>
                </div>
                <MetricBar label="Region Health" value={r.item.region_health_score} max={100} />
                <div className="grid grid-cols-3 gap-2 text-center bg-white rounded-lg p-2 border border-slate-100 text-xs">
                  <div>
                    <p className="text-[10px] text-slate-400">Density</p>
                    <p className="font-semibold text-slate-800">{density ?? '—'} /cm²</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Shaft</p>
                    <p className="font-semibold text-slate-800">{thickness ?? '—'} µm</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">A:T Ratio</p>
                    <p className="font-semibold text-slate-800">{ratio ?? '—'}</p>
                  </div>
                </div>
                <p className="text-xs text-slate-600">{r.item.summary}</p>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

function SkinDetailsSection({ data, barClass }: { data: any; barClass: string }) {
  const cs = data?.clinical_scores || {};
  const diffs = data?.differential_diagnoses || [];
  const risk = data?.risk_stratification || {};
  const abcde = data?.special_assessments?.abcde_melanoma_criteria;
  const skinConsiderations = data?.skin_type_considerations;
  const recs = data?.clinical_recommendations;

  const metrics = [
    { label: 'Diagnostic Confidence', val: cs.diagnostic_confidence_score ?? data?.confidence_score ?? 90, invert: false },
    { label: 'Lesion Severity', val: cs.severity_score ?? 38, invert: true },
    { label: 'Composite Risk', val: cs.risk_composite_score ?? 22, invert: true },
    { label: 'Treatment Urgency', val: cs.treatment_urgency_score ?? 35, invert: true },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-5 border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-slate-700" />
              Dermoscopic Risk &amp; Confidence Metrics
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {metrics.map((m) => (
              <MetricBar key={m.label} label={m.label} value={m.val} max={100} invertSemantic={m.invert} />
            ))}
            {(risk.malignancy_risk || risk.infection_risk || risk.progression_risk) && (
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-xs">
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[10px] text-slate-500">Malignancy</p>
                  <p className="font-semibold text-slate-900">{risk.malignancy_risk || 'Low'}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[10px] text-slate-500">Infection</p>
                  <p className="font-semibold text-slate-900">{risk.infection_risk || 'Low'}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-2">
                  <p className="text-[10px] text-slate-500">Progression</p>
                  <p className="font-semibold text-slate-900">{risk.progression_risk || 'Low'}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-slate-700" />
              Clinical Report Notes &amp; Skin Considerations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {data?.html_report ? (
              <div
                className="prose prose-sm max-w-none text-slate-700"
                dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(data.html_report) }}
              />
            ) : (
              <p className="text-sm text-slate-600">
                {data?.doctor_summary?.key_finding || 'Targeted lesion assessment completed.'}
              </p>
            )}

            {skinConsiderations && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <span>{skinConsiderations.fitzpatrick_type}</span>
                  <span>·</span>
                  <span>PIH Risk: {skinConsiderations.pih_risk}</span>
                </div>
                <p className="text-slate-600">{skinConsiderations.guidance}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ABCDE Criteria + Differential Diagnoses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {abcde && (
          <Card className="lg:col-span-5 border-slate-200 shadow-sm bg-white">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-slate-700" />
                ABCDE Dermoscopic Criteria
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {Object.entries(abcde).map(([k, v]: [string, any]) => (
                <div key={k} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
                  <span className="font-semibold text-slate-700 uppercase">{k}</span>
                  <span className="text-slate-600">{String(v)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {diffs.length > 0 && (
          <Card className={`${abcde ? 'lg:col-span-7' : 'lg:col-span-12'} border-slate-200 shadow-sm bg-white`}>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Microscope className="w-4 h-4 text-slate-700" />
                Differential Diagnoses
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {diffs.map((d: any, i: number) => (
                <div key={i} className="rounded-xl border border-slate-200 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{d.name}</span>
                    <Badge variant="outline">{d.confidence_percent}%</Badge>
                  </div>
                  <p className="text-slate-600">{d.clinical_rationale}</p>
                  {d.key_differentiator && (
                    <p className="text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-700">Key Differentiator: </span>
                      {d.key_differentiator}
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Clinical Recommendations */}
      {recs && (
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-slate-700" />
              Clinical Recommendations &amp; Follow-Up
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {recs.immediate?.length > 0 && (
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                <h4 className="font-bold uppercase tracking-wider text-slate-800">Immediate Care</h4>
                <ul className="space-y-1.5 text-slate-600">
                  {recs.immediate.map((item: string, i: number) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 flex-shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {recs.topical_regimen?.length > 0 && (
              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                <h4 className="font-bold uppercase tracking-wider text-slate-800">Topical Regimen</h4>
                <ul className="space-y-1.5 text-slate-600">
                  {recs.topical_regimen.map((item: string, i: number) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 flex-shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
              <h4 className="font-bold uppercase tracking-wider text-slate-800">Procedural &amp; Follow-Up</h4>
              <ul className="space-y-1.5 text-slate-600">
                {(recs.procedural_options || []).map((item: string, i: number) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-slate-700 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              {recs.follow_up && (
                <p className="text-slate-700 bg-slate-50 border border-slate-100 rounded-lg p-2 mt-2">
                  <span className="font-semibold">Follow-Up: </span>
                  {recs.follow_up}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
