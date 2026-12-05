import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Camera, RefreshCw, Loader2, Scale, ImageIcon, FileText, History,
  Activity, AlertCircle, CheckCircle2,
} from 'lucide-react';
import type { BcaReportRow, BcaMetrics } from '@/doctor/hooks/useBcaReports';

const FIELDS: { key: keyof BcaMetrics; label: string; unit: string; step?: string }[] = [
  { key: 'weight_kg', label: 'Weight', unit: 'kg', step: '0.1' },
  { key: 'height_cm', label: 'Height', unit: 'cm', step: '0.1' },
  { key: 'bmi', label: 'BMI', unit: 'kg/m²', step: '0.1' },
  { key: 'body_fat_pct', label: 'Body Fat', unit: '%', step: '0.1' },
  { key: 'body_fat_mass_kg', label: 'Fat Mass', unit: 'kg', step: '0.1' },
  { key: 'muscle_mass_kg', label: 'Muscle Mass', unit: 'kg', step: '0.1' },
  { key: 'skeletal_muscle_kg', label: 'Skeletal Muscle', unit: 'kg', step: '0.1' },
  { key: 'body_water_pct', label: 'Body Water', unit: '%', step: '0.1' },
  { key: 'body_water_kg', label: 'Water', unit: 'kg', step: '0.1' },
  { key: 'visceral_fat_level', label: 'Visceral Fat', unit: 'lvl', step: '1' },
  { key: 'bone_mass_kg', label: 'Bone Mass', unit: 'kg', step: '0.1' },
  { key: 'protein_kg', label: 'Protein', unit: 'kg', step: '0.1' },
  { key: 'minerals_kg', label: 'Minerals', unit: 'kg', step: '0.1' },
  { key: 'bmr_kcal', label: 'BMR', unit: 'kcal', step: '1' },
  { key: 'metabolic_age', label: 'Metabolic Age', unit: 'yrs', step: '1' },
  { key: 'waist_hip_ratio', label: 'W/H Ratio', unit: '', step: '0.01' },
  { key: 'obesity_degree_pct', label: 'Obesity Degree', unit: '%', step: '0.1' },
];

interface Props {
  report: BcaReportRow | null | undefined;
  onChange: (patch: Partial<BcaReportRow>) => void;
  onCapture: () => void;
  onReExtract: () => void;
  onSyncVitals?: () => void;
  onOpenHistory?: () => void;
  extracting?: boolean;
  uploading?: boolean;
}

export const BcaReportCard: React.FC<Props> = ({
  report, onChange, onCapture, onReExtract, onSyncVitals, onOpenHistory, extracting, uploading,
}) => {
  const [local, setLocal] = useState<BcaReportRow | null | undefined>(report);

  useEffect(() => { setLocal(report); }, [report?.id, report?.extracted_at, report?.extraction_status]);

  const updateMetric = (key: keyof BcaMetrics, raw: string) => {
    if (!local) return;
    const num = raw === '' ? null : Number(raw);
    const metrics = { ...(local.metrics || {}), [key]: Number.isFinite(num as number) ? num : null };
    const next = { ...local, metrics };
    setLocal(next);
    onChange({ metrics });
  };

  const updateField = (key: 'machine_brand' | 'measurement_date' | 'notes', val: string) => {
    if (!local) return;
    const next = { ...local, [key]: val || null } as BcaReportRow;
    setLocal(next);
    onChange({ [key]: val || null } as any);
  };

  const isPdf = local?.source_file_type === 'pdf';
  const hasReport = !!local;

  // Empty state
  if (!hasReport && !extracting && !uploading) {
    return (
      <Card className="p-4 border-dashed">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-category-skin" />
            <div>
              <div className="text-sm font-semibold">BCA Report</div>
              <div className="text-xs text-muted-foreground">
                Capture, upload an image, or attach a PDF of a Body Composition Analysis printout — AI will extract values.
              </div>
            </div>
          </div>
          <div className="flex gap-1.5 shrink-0">
            {onOpenHistory && (
              <Button size="sm" variant="ghost" onClick={onOpenHistory} className="gap-1.5">
                <History className="h-3.5 w-3.5" />History
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={onCapture} className="gap-1.5">
              <Camera className="h-3.5 w-3.5" />Capture / Upload
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  const status = local?.extraction_status;
  const statusChip = (() => {
    if (extracting || status === 'processing') return <Badge variant="secondary" className="gap-1"><Loader2 className="h-3 w-3 animate-spin" />Reading with AI…</Badge>;
    if (uploading) return <Badge variant="secondary" className="gap-1"><Loader2 className="h-3 w-3 animate-spin" />Uploading…</Badge>;
    if (status === 'failed') return <Badge variant="destructive" className="gap-1"><AlertCircle className="h-3 w-3" />Extraction failed</Badge>;
    if (status === 'completed') return <Badge variant="outline" className="gap-1 text-scoring-excellent border-scoring-excellent/40"><CheckCircle2 className="h-3 w-3" />Extracted</Badge>;
    if (status === 'manual') return <Badge variant="outline" className="gap-1">Manual entry</Badge>;
    return null;
  })();

  return (
    <Card className="p-4 border-l-4 border-l-category-skin/40">
      <div className="flex items-start gap-4">
        <div className="shrink-0">
          {local?.source_file_url ? (
            isPdf ? (
              <a
                href={local.source_file_url}
                target="_blank"
                rel="noreferrer"
                className="h-28 w-28 rounded-md border bg-muted flex flex-col items-center justify-center gap-1 hover:bg-muted/70 transition"
                title="Open PDF"
              >
                <FileText className="h-7 w-7 text-category-skin" />
                <span className="text-[10px] text-muted-foreground">PDF</span>
                <span className="text-[10px] underline">Open</span>
              </a>
            ) : (
              <a href={local.source_file_url} target="_blank" rel="noreferrer" className="block">
                <img src={local.source_file_url} alt="BCA report" className="h-28 w-28 object-cover rounded-md border bg-muted" />
              </a>
            )
          ) : (
            <div className="h-28 w-28 rounded-md border bg-muted flex items-center justify-center">
              <ImageIcon className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Scale className="h-4 w-4 text-category-skin" />
              <span className="text-sm font-semibold">BCA Report</span>
              {statusChip}
              {isPdf && <Badge variant="outline" className="text-[10px] gap-1"><FileText className="h-3 w-3" />PDF</Badge>}
              {local?.machine_brand && <Badge variant="outline" className="text-xs">{local.machine_brand}</Badge>}
            </div>
            <div className="flex gap-1.5">
              {onOpenHistory && (
                <Button size="sm" variant="ghost" onClick={onOpenHistory} className="gap-1 h-7 text-xs">
                  <History className="h-3 w-3" />History
                </Button>
              )}
              {onSyncVitals && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onSyncVitals}
                  disabled={!!local?.synced_to_vitals || status !== 'completed'}
                  className="gap-1 h-7 text-xs"
                  title={local?.synced_to_vitals ? 'Already synced to vitals' : 'Copy weight, height & BMI to Vital Signs'}
                >
                  <Activity className="h-3 w-3" />
                  {local?.synced_to_vitals ? 'Synced' : 'Sync to vitals'}
                </Button>
              )}
              {local?.source_file_url && (
                <Button size="sm" variant="ghost" onClick={onReExtract} disabled={extracting} className="gap-1 h-7 text-xs">
                  <RefreshCw className={`h-3 w-3 ${extracting ? 'animate-spin' : ''}`} />Re-extract
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={onCapture} disabled={uploading} className="gap-1 h-7 text-xs">
                <Camera className="h-3 w-3" />{local?.source_file_url ? 'Replace' : 'Capture'}
              </Button>
            </div>
          </div>

          {status === 'failed' && local?.extraction_error && (
            <div className="mb-2 text-[11px] text-destructive bg-destructive/10 rounded px-2 py-1">
              {local.extraction_error}
            </div>
          )}

          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-2">
            <div>
              <Label className="text-[10px] text-muted-foreground">Machine</Label>
              <Input
                value={local?.machine_brand || ''}
                onChange={(e) => updateField('machine_brand', e.target.value)}
                placeholder="InBody 270…"
                className="h-7 text-xs"
              />
            </div>
            <div>
              <Label className="text-[10px] text-muted-foreground">Measured On</Label>
              <Input
                type="date"
                value={local?.measurement_date || ''}
                onChange={(e) => updateField('measurement_date', e.target.value)}
                className="h-7 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {FIELDS.map((f) => {
              const v = local?.metrics?.[f.key];
              return (
                <div key={f.key}>
                  <Label className="text-[10px] text-muted-foreground">
                    {f.label}{f.unit && <span className="ml-0.5 text-muted-foreground/60">({f.unit})</span>}
                  </Label>
                  <Input
                    type="number"
                    step={f.step}
                    value={v === null || v === undefined ? '' : String(v)}
                    onChange={(e) => updateMetric(f.key, e.target.value)}
                    placeholder="—"
                    className="h-7 text-xs tabular-nums"
                  />
                </div>
              );
            })}
          </div>

          {local?.notes && (
            <div className="mt-2 text-[11px] text-muted-foreground italic">Notes: {local.notes}</div>
          )}
        </div>
      </div>
    </Card>
  );
};
