import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  ClipboardList,
  Mail,
  Phone,
  Sparkles,
  Stethoscope,
  UserRound,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ClinicalSectionHeader } from './ClinicalSectionHeader';
import { AIReportSummary } from '../AIReportSummary';
import { SubmittedIntakeSummary } from '../SubmittedIntakeSummary';
import { PreconsultPhotosPanel } from '../PreconsultPhotosPanel';
import { PreVisitAIIntakePanel } from '../PreVisitAIIntakePanel';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';
import type { CaseSheetData, PatientInfo } from '../index';
import type { DermaSectionId } from '../dermaSheetSections';

interface PatientOverviewSectionProps {
  patientId: string;
  patientInfo: PatientInfo;
  patientAge: number | null;
  caseSheet: CaseSheetData;
  createdByDoctorName?: string | null;
  procedureName?: string;
  procedureCategory?: string;
  appointmentId?: string;
  tokenId?: string;
  clinicId?: string;
  locked: boolean;
  questionnaireData: any;
  questionnaireApplied: boolean;
  onApplyQuestionnaire: () => void;
  onApplyAISummary: (data: any) => void;
  onUpdate: (updates: Partial<CaseSheetData>) => void;
  onNavigateSection: (section: DermaSectionId, subTab?: string) => void;
}

const VISIT_TYPE_OPTIONS = [
  { value: 'new_consultation', label: 'New Consultation' },
  { value: 'follow_up', label: 'Follow-up Visit' },
  { value: 'procedure', label: 'Procedure Visit' },
  { value: 'tele_consultation', label: 'Tele-consultation' },
  { value: 'emergency', label: 'Urgent / Walk-in' },
];

export const PatientOverviewSection: React.FC<PatientOverviewSectionProps> = ({
  patientId,
  patientInfo,
  patientAge,
  caseSheet,
  createdByDoctorName,
  procedureName,
  procedureCategory,
  appointmentId,
  tokenId,
  clinicId,
  locked,
  questionnaireData,
  questionnaireApplied,
  onApplyQuestionnaire,
  onApplyAISummary,
  onUpdate,
  onNavigateSection,
}) => {
  const contactEmail = patientContactEmail(patientInfo.email);
  const vitals = (caseSheet.vital_signs || {}) as Record<string, any>;
  const scoringEntries = Object.entries(caseSheet.scoring_instruments || {}).filter(([, d]) => Boolean(d));

  return (
    <div className="space-y-5">
      <ClinicalSectionHeader
        title="Patient Overview"
        description="Patient demographics, visit context, pre-visit intake, and clinical summary."
        actions={
          <Button
            type="button"
            size="sm"
            onClick={() => onNavigateSection('notes')}
            className="min-h-[44px] lg:min-h-[36px] gap-1.5 text-xs bg-[#0a0a0a] hover:bg-emerald-700 text-white border border-emerald-500/30 rounded-xl px-4"
          >
            <span>Open Clinical Notes</span>
            <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
          </Button>
        }
      />

      {/* Allergies / Medical Conditions alert strip (only when present) */}
      {((patientInfo.allergies?.length ?? 0) > 0 || (patientInfo.medical_conditions?.length ?? 0) > 0) && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 px-4 py-3 flex flex-wrap items-center gap-3">
          {(patientInfo.allergies?.length ?? 0) > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Allergies:
              </span>
              {patientInfo.allergies?.map((a, i) => (
                <Badge
                  key={i}
                  variant="outline"
                  className="bg-background/90 text-rose-700 border-rose-500/30 dark:text-rose-300 text-[11px] font-medium"
                >
                  {a}
                </Badge>
              ))}
            </div>
          )}
          {(patientInfo.medical_conditions?.length ?? 0) > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground">Conditions:</span>
              {patientInfo.medical_conditions?.map((c, i) => (
                <Badge key={i} variant="secondary" className="text-[11px] font-normal">
                  {c}
                </Badge>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Top 2-column grid: Demographics & Visit Information */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Patient Demographics */}
        <section className="rounded-2xl border border-border/80 bg-card p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <span className="h-7 w-7 rounded-lg bg-[#0a0a0a] border border-emerald-500/25 flex items-center justify-center">
                <UserRound className="h-3.5 w-3.5 text-emerald-400" />
              </span>
              Patient Information
            </h2>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-[11px] text-muted-foreground">Full Name</dt>
              <dd className="font-semibold text-foreground mt-0.5">{patientInfo.full_name}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Age &amp; Gender</dt>
              <dd className="text-foreground mt-0.5 capitalize">
                {[patientAge !== null ? `${patientAge} years` : null, patientInfo.gender]
                  .filter(Boolean)
                  .join(' · ') || 'Not specified'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Date of Birth</dt>
              <dd className="text-foreground mt-0.5 tabular-nums">
                {patientInfo.birth_date
                  ? new Date(patientInfo.birth_date).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-muted-foreground">Phone</dt>
              <dd className="text-foreground mt-0.5 inline-flex items-center gap-1.5 tabular-nums">
                <Phone className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                {patientInfo.phone || '—'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[11px] text-muted-foreground">Email</dt>
              <dd className="text-foreground mt-0.5 inline-flex items-center gap-1.5 truncate max-w-full">
                <Mail className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{contactEmail || '—'}</span>
              </dd>
            </div>
          </dl>
        </section>

        {/* Visit Information */}
        <section className="rounded-2xl border border-border/80 bg-card p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <span className="h-7 w-7 rounded-lg bg-[#0a0a0a] border border-emerald-500/25 flex items-center justify-center">
                <Calendar className="h-3.5 w-3.5 text-emerald-400" />
              </span>
              Visit Information
            </h2>
            {caseSheet.case_sheet_number && (
              <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/25">
                #{caseSheet.case_sheet_number}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="space-y-1">
              <Label className="text-[11px] text-muted-foreground font-normal">Visit Type</Label>
              <Select
                value={caseSheet.visit_type || 'new_consultation'}
                onValueChange={(v) => onUpdate({ visit_type: v })}
                disabled={locked}
              >
                <SelectTrigger className="min-h-[44px] lg:min-h-[36px] text-xs bg-background rounded-xl">
                  <SelectValue placeholder="Select visit type" />
                </SelectTrigger>
                <SelectContent>
                  {VISIT_TYPE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <div className="text-[11px] text-muted-foreground">Consulting Doctor</div>
              <div className="font-medium text-foreground mt-1.5 text-xs">
                {createdByDoctorName
                  ? `Dr. ${createdByDoctorName.replace(/^Dr\.?\s*/i, '')}`
                  : 'Current Doctor'}
              </div>
            </div>

            <div>
              <div className="text-[11px] text-muted-foreground">Case Status</div>
              <div className="mt-1">
                <Badge
                  variant="outline"
                  className="text-[11px] capitalize font-medium border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                >
                  {caseSheet.status?.replace(/_/g, ' ') || 'In Progress'}
                </Badge>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-muted-foreground">Planned Procedure</div>
              <div className="text-xs text-foreground mt-1">
                {procedureName ? (
                  <span>
                    {procedureName}
                    {procedureCategory ? ` (${procedureCategory})` : ''}
                  </span>
                ) : (
                  <span className="text-muted-foreground">General consultation</span>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Clinical Summary Snapshot */}
      <section className="rounded-2xl border border-border/80 bg-card p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <span className="h-7 w-7 rounded-lg bg-[#0a0a0a] border border-emerald-500/25 flex items-center justify-center">
              <Stethoscope className="h-3.5 w-3.5 text-emerald-400" />
            </span>
            Clinical Summary
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-[40px] lg:min-h-[30px] text-xs text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 rounded-lg"
            onClick={() => onNavigateSection('objective')}
          >
            Update Vitals →
          </Button>
        </div>

        {/* Key clinical fields preview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
          <button
            type="button"
            onClick={() => onNavigateSection('notes')}
            className="text-left rounded-xl border border-border/70 bg-muted/20 hover:border-emerald-500/45 hover:bg-emerald-500/5 p-3.5 transition-colors min-h-[72px]"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Chief Complaint
            </div>
            <p className="text-sm text-foreground mt-1 line-clamp-2">
              {caseSheet.chief_complaint?.trim() || (
                <span className="text-muted-foreground/75 italic">
                  Not documented yet — tap to record
                </span>
              )}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateSection('assessment')}
            className="text-left rounded-xl border border-border/70 bg-muted/20 hover:border-emerald-500/45 hover:bg-emerald-500/5 p-3.5 transition-colors min-h-[72px]"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Primary Diagnosis
            </div>
            <p className="text-sm text-foreground mt-1 line-clamp-2">
              {caseSheet.primary_diagnosis?.trim() || (
                <span className="text-muted-foreground/75 italic">
                  Pending assessment — tap to add
                </span>
              )}
            </p>
          </button>
        </div>

        {/* Vitals strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 pt-1">
          {[
            { label: 'BP', value: vitals.bp, unit: 'mmHg' },
            { label: 'Pulse', value: vitals.pulse, unit: 'bpm' },
            { label: 'Temp', value: vitals.temperature, unit: '°F' },
            { label: 'SpO₂', value: vitals.spo2, unit: '%' },
            { label: 'Weight', value: vitals.weight, unit: 'kg' },
            { label: 'BMI', value: vitals.bmi, unit: 'kg/m²' },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-border/70 bg-background px-3 py-2.5"
            >
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {item.label}
              </div>
              <div className="text-sm font-semibold text-foreground tabular-nums mt-0.5">
                {item.value || '—'}
                {item.value && item.unit && (
                  <span className="text-[10px] font-normal text-muted-foreground ml-1">
                    {item.unit}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {scoringEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
              <Activity className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" /> Scores:
            </span>
            {scoringEntries.map(([key, data]: [string, any]) => (
              <Badge key={key} variant="outline" className="text-xs font-medium border-emerald-500/30">
                {key}: {data.score}/{data.maxScore} ({data.interpretation})
              </Badge>
            ))}
          </div>
        )}
      </section>

      {/* Pre-visit Intake & AI Context */}
      <section className="space-y-3">
        <AIReportSummary
          patientId={patientId}
          caseSheet={caseSheet}
          onApplyToSheet={onApplyAISummary}
        />

        {questionnaireData && !questionnaireApplied && (
          <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-900 dark:text-emerald-200">
              <ClipboardList className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Pre-visit questionnaire submitted by patient
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={locked}
              className="min-h-[40px] lg:min-h-[34px] text-xs border-emerald-500/40 text-emerald-800 hover:bg-emerald-500/15 dark:text-emerald-200 rounded-xl"
              onClick={onApplyQuestionnaire}
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Auto-populate Clinical Notes
            </Button>
          </div>
        )}

        {questionnaireApplied && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5" />
            Questionnaire responses applied to Clinical Notes
          </div>
        )}

        {questionnaireData && <SubmittedIntakeSummary intake={questionnaireData} />}
        <PreconsultPhotosPanel appointmentId={appointmentId} clinicId={clinicId} />
        <PreVisitAIIntakePanel appointmentId={appointmentId || tokenId} />

        {caseSheet.ai_diagnosis_summary && !caseSheet.ai_report_summary && (
          <div className="rounded-2xl border border-border/80 bg-card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              AI Clinical Summary
            </div>
            <p className="text-sm mt-1.5 text-muted-foreground leading-relaxed">
              {caseSheet.ai_diagnosis_summary}
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
