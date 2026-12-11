import React from 'react';
import { PrintReportLayout } from '../print/PrintReportLayout';
import { ClinicalFacialAnalysisJSON } from '../types/clinicalFacialTypes';
import { cn } from '@/lib/utils';
import { facialAgeComparison, scarSeverity } from '@/lib/reports/facialReportValues';
import { useReportPatient } from '@/hooks/useReportPatient';

interface FacialReportPrintProps {
  data: ClinicalFacialAnalysisJSON;
  patientName?: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  clinicId?: string | null;
  created_at?: string;
  patientAge?: number | null;
  patientDisplayId?: string | null;
}

// Helper function to get score level label
const getScoreLevel = (score: number): string => {
  if (score >= 8.5) return 'Excellent';
  if (score >= 7) return 'Good';
  if (score >= 5) return 'Average';
  if (score >= 3) return 'Poor';
  return 'Critical';
};

// Helper function to get color class
const getScoreLevelColor = (score: number): string => {
  if (score >= 8.5) return 'text-scoring-excellent';
  if (score >= 7) return 'text-scoring-good';
  if (score >= 5) return 'text-scoring-average';
  if (score >= 3) return 'text-scoring-poor';
  return 'text-scoring-critical';
};

// Validation helper functions
const hasValidData = (obj: any): boolean => {
  if (!obj) return false;
  return Object.values(obj).some(val => val !== null && val !== undefined && val !== '');
};

const hasValidMetrics = (section: any): boolean => {
  if (!section) return false;
  return Object.values(section).some(item => 
    (item && typeof item === 'object' && 'score' in item && item.score !== undefined) ||
    typeof item === 'number'
  );
};

const hasValidExecutiveSummary = (summary: any): boolean => {
  if (!summary) return false;
  return summary.gags_score !== undefined || 
         summary.iga_score !== undefined || 
         summary.clinical_severity !== undefined ||
         summary.overall_score !== undefined ||
         summary.overall_health_score !== undefined ||
         summary.health_score !== undefined;
};

// Helper component for consistent metric rendering
const MetricCard: React.FC<{ label: string; scoreItem?: any; severity?: boolean }> = ({ label, scoreItem, severity }) => {
  if (!scoreItem) return null;
  const rawScore = typeof scoreItem === 'number' ? scoreItem : scoreItem?.score;
  if (rawScore === undefined || !Number.isFinite(Number(rawScore))) return null;
  
  const numScore = Number(rawScore);
  const score10 = numScore > 10 ? Math.round((numScore / 10) * 10) / 10 : Math.round(numScore * 10) / 10;
  const effective10 = severity ? 10 - score10 : score10;
  const level = severity ? scarSeverity(score10).label : getScoreLevel(score10);
  const colorClass = getScoreLevelColor(effective10);
  const barColor = effective10 >= 7.5 ? 'bg-emerald-600' : effective10 >= 5 ? 'bg-amber-500' : 'bg-rose-600';
  const pct = Math.min(100, Math.max(0, score10 * 10));
  
  return (
    <div className="p-2 bg-[#F8F7F4] border border-stone-300 rounded-md space-y-1">
      <div className="flex items-center justify-between gap-1">
        <p className="font-semibold text-[7pt] text-slate-700 truncate">{label}</p>
        <span className={cn("text-[6.5pt] font-bold uppercase", colorClass)}>{level}</span>
      </div>
      <div className="flex items-baseline justify-between gap-1">
        <p className="text-[10pt] font-bold text-slate-900 tabular-nums">{score10}/10</p>
      </div>
      <div className="h-1.5 w-full bg-stone-200 rounded-full overflow-hidden">
        <div className={cn("h-full rounded-full", barColor)} style={{ width: `${pct}%` }} />
      </div>
      {scoreItem.assessment && (
        <p className="text-[6pt] text-slate-600 leading-snug">{scoreItem.assessment}</p>
      )}
    </div>
  );
};

export const FacialReportPrint: React.FC<FacialReportPrintProps> = ({
  data,
  patientName,
  clinicName,
  clinicLogoUrl,
  clinicId,
  created_at,
  patientAge,
  patientDisplayId,
}) => {
  const reportPatient = useReportPatient({ ...data, clinic_id: clinicId ?? (data as any)?.clinic_id });
  // Debug: Log the incoming data structure and clinic info
  console.log('[FacialReportPrint] Received props:', {
    hasData: !!data,
    dataKeys: data ? Object.keys(data) : [],
    clinicName,
    clinicLogoUrl,
    clinicLogoUrlType: typeof clinicLogoUrl,
    patientName,
    created_at
  });

  // Support both normalized payloads and raw DB rows (with unified_analysis_data)
  const unified = (data as any).unified_analysis_data;

  const executive_summary =
    (data as any).executive_summary ||
    unified?.executive_summary ||
    (data as any).overall_analysis ||
    (data as any).clinical_assessment;

  const comprehensive_scoring =
    (data as any).comprehensive_scoring ||
    unified?.comprehensive_scoring ||
    (data as any).skin_metrics ||
    (data as any).detailed_scoring;

  const biological_age_assessment =
    (data as any).biological_age_assessment ||
    unified?.biological_age_assessment ||
    (data as any).overall_analysis?.biological_age_assessment;

  const report_metadata =
    (data as any).report_metadata || unified?.report_metadata;

  const analysisDate = created_at || report_metadata?.analysis_date || new Date().toISOString();
  const age = facialAgeComparison(biological_age_assessment?.chronological_age, biological_age_assessment?.biological_skin_age, patientAge ?? reportPatient.patientAge);

  return (
    <PrintReportLayout
      clinicName={clinicName}
      clinicLogoUrl={clinicLogoUrl}
      patientName={patientName}
      patientId={(data as any)?.patient_id}
      patientDisplayId={patientDisplayId || reportPatient.patientId}
      clinicId={clinicId ?? (data as any)?.clinic_id}
      reportId={(data as any)?.id}
      reportDate={analysisDate}
      reportType="Facial Analysis Report"
    >
      {/* Clinical Alert Status - Only show if we have meaningful data */}
      {executive_summary && (executive_summary.treatment_priority || executive_summary.assessment_level || executive_summary.primary_concerns?.length > 0) && (
        <section className="page-break-avoid">
          <h2 className="print-section-header">Clinical Alert Status</h2>
          <div className={cn(
            'p-2 rounded border',
            executive_summary.treatment_priority === 'High' || executive_summary.treatment_priority === 'Urgent'
              ? 'bg-red-50 border-red-300' : 'bg-yellow-50 border-yellow-300'
          )}>
            <div className="grid grid-cols-3 gap-2 text-[9pt]">
              {executive_summary.assessment_level && (
                <div>
                  <span className="font-semibold">Status:</span> {executive_summary.assessment_level}
                </div>
              )}
              {executive_summary.treatment_priority && (
                <div>
                  <span className="font-semibold">Priority:</span> {executive_summary.treatment_priority}
                </div>
              )}
              {executive_summary.prognosis && (
                <div>
                  <span className="font-semibold">Prognosis:</span> {executive_summary.prognosis}
                </div>
              )}
            </div>
            {executive_summary.primary_concerns?.length > 0 && (
              <div className="mt-2 pt-2 border-t border-gray-300">
                <p className="font-semibold text-[8pt] mb-1">Critical Findings:</p>
                <ul className="text-[8pt] list-disc list-inside space-y-0.5">
                  {executive_summary.primary_concerns.map((concern, idx) => (
                    <li key={idx}>{concern}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Biological Skin Age - Only show if we have actual age data */}
      {biological_age_assessment && 
       age.skinAge !== null && (
        <section className="page-break-avoid">
          <h2 className="print-section-header">Biological Skin Age</h2>
          <div className="mb-2">
            <div className="grid grid-cols-2 gap-2 text-[9pt] mb-2">
              <div className="p-2 bg-gray-50 border border-gray-300 rounded">
                <span className="text-[8pt] text-gray-600 font-semibold">Chronological Age:</span>
                <span className="ml-2 font-bold text-gray-900">
                  {age.chronologicalAge !== null ? `${age.chronologicalAge} years` : 'Not recorded'}
                </span>
              </div>
              <div className="p-2 bg-gray-50 border border-gray-300 rounded">
                <span className="text-[8pt] text-gray-600 font-semibold">Biological Skin Age:</span>
                <span className="ml-2 font-bold text-gray-900">
                  {biological_age_assessment.biological_skin_age} years
                </span>
              </div>
            </div>
            {age.difference !== null && (
              <div className="p-2 bg-gray-50 border border-gray-300 rounded mb-2">
                <span className="text-[8pt] text-gray-600 font-semibold">Age Difference:</span>
                <span className={cn(
                  "ml-2 font-bold text-[9pt]",
                  age.difference > 0 ? 'text-scoring-poor' : 'text-scoring-good'
                )}>
                  {age.difference > 0 ? '+' : ''}{age.difference} years
                  {age.difference > 0 ? ' (Older)' : age.difference < 0 ? ' (Younger)' : ' (Matching)'}
                </span>
              </div>
            )}
            {biological_age_assessment.aging_drivers?.length > 0 && (
              <div className="p-2 bg-gray-50 border border-gray-300 rounded mb-2">
                <p className="font-semibold text-[8pt] text-gray-600 mb-1">Key Aging Factors:</p>
                <ul className="text-[8pt] text-gray-700 space-y-0.5">
                  {biological_age_assessment.aging_drivers.slice(0, 4).map((driver, idx) => (
                    <li key={idx} className="flex items-start gap-1">
                      <span className="text-gray-400">•</span>
                      <span>{driver}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {biological_age_assessment.clinical_implications && (
              <div className="p-2 bg-[#F3F2EE] border border-stone-300 rounded-md">
                <p className="font-semibold text-[8pt] text-slate-900 mb-1">Clinical Implications:</p>
                <p className="text-[8pt] text-slate-700">{biological_age_assessment.clinical_implications}</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Skin Type & Character */}
      {comprehensive_scoring?.skin_type_classification && (
        <section className="page-break-avoid">
          <h2 className="print-section-header">Skin Type & Character</h2>
          <div className="grid grid-cols-2 gap-2 text-[9pt]">
            {comprehensive_scoring.skin_type_classification.fitzpatrick_type && (
              <div className="p-2 bg-gray-50 border border-gray-300 rounded">
                <p className="font-bold text-[8pt] text-gray-600 mb-1">Fitzpatrick Type</p>
                <p className="font-bold">
                  {comprehensive_scoring.skin_type_classification.fitzpatrick_type.type}
                </p>
                <p className="text-[8pt] text-gray-700">
                  {comprehensive_scoring.skin_type_classification.fitzpatrick_type.assessment}
                </p>
              </div>
            )}
            {comprehensive_scoring.skin_type_classification.skin_character && (
              <div className="p-2 bg-gray-50 border border-gray-300 rounded">
                <p className="font-bold text-[8pt] text-gray-600 mb-1">Skin Character</p>
                <p className="font-bold">
                  {comprehensive_scoring.skin_type_classification.skin_character.type}
                </p>
                <p className="text-[8pt] text-gray-700">
                  {comprehensive_scoring.skin_type_classification.skin_character.assessment}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Clinical Assessment - Only show if we have at least one score */}
      {hasValidExecutiveSummary(executive_summary) && (
        <section className="page-break-avoid page-break-before">
          <h2 className="print-section-header">Clinical Assessment</h2>
          <div className="grid grid-cols-2 gap-2 text-[9pt]">
            {executive_summary.gags_score !== undefined && (
              <div>
                <p className="font-semibold text-[8pt] text-gray-600">GAGS Score</p>
                <p className="font-bold">{executive_summary.gags_score}</p>
              </div>
            )}
            {executive_summary.iga_score !== undefined && (
              <div>
                <p className="font-semibold text-[8pt] text-gray-600">IGA Score</p>
                <p className="font-bold">{executive_summary.iga_score}</p>
              </div>
            )}
            {executive_summary.clinical_severity !== undefined && (
              <div>
                <p className="font-semibold text-[8pt] text-gray-600">Clinical Severity</p>
                <p className="font-bold">{executive_summary.clinical_severity}</p>
              </div>
            )}
            {(executive_summary.overall_score !== undefined || executive_summary.overall_health_score !== undefined || executive_summary.health_score !== undefined) && (
              <div>
                <p className="font-semibold text-[8pt] text-gray-600">Overall Score</p>
                <p className="font-bold">
                  {Math.round(
                    Number(executive_summary.overall_score ?? executive_summary.overall_health_score ?? executive_summary.health_score) > 10
                      ? Number(executive_summary.overall_score ?? executive_summary.overall_health_score ?? executive_summary.health_score) / 10
                      : Number(executive_summary.overall_score ?? executive_summary.overall_health_score ?? executive_summary.health_score)
                  )}/10
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Detailed Metrics - Only show categories with actual data */}
      {comprehensive_scoring && hasValidData(comprehensive_scoring) && (
        <section className="page-break-avoid">
          <h2 className="print-section-header">Detailed Metrics</h2>
          <div className="print-metrics-grid">
            {hasValidMetrics(comprehensive_scoring.scar_typing) && Object.entries(comprehensive_scoring.scar_typing).map(([key, value]) => (
              <MetricCard key={key} label={`${key} scars`} scoreItem={value} severity />
            ))}
            {/* Texture & Surface - only if category has data */}
            {hasValidMetrics(comprehensive_scoring.texture_surface) && (
              <>
                <MetricCard label="Smoothness" scoreItem={comprehensive_scoring.texture_surface?.smoothness} />
                <MetricCard label="Pore Visibility" scoreItem={comprehensive_scoring.texture_surface?.pore_visibility} />
                <MetricCard label="Fine Lines/Wrinkles" scoreItem={comprehensive_scoring.texture_surface?.fine_lines_wrinkles} />
                <MetricCard label="Scarring/Irregularities" scoreItem={comprehensive_scoring.texture_surface?.scarring_irregularities} />
              </>
            )}

            {/* Pigmentation - only if category has data */}
            {hasValidMetrics(comprehensive_scoring.pigmentation) && (
              <>
                <MetricCard label="Hyperpigmentation" scoreItem={comprehensive_scoring.pigmentation?.hyperpigmentation} />
                <MetricCard label="Hypopigmentation" scoreItem={comprehensive_scoring.pigmentation?.hypopigmentation} />
                <MetricCard label="Melasma" scoreItem={comprehensive_scoring.pigmentation?.melasma} />
                <MetricCard label="Uneven Tone" scoreItem={comprehensive_scoring.pigmentation?.uneven_tone} />
                <MetricCard label="Freckles" scoreItem={comprehensive_scoring.pigmentation?.freckles} />
              </>
            )}

            {/* Acne Classification - only if category has data */}
            {hasValidMetrics(comprehensive_scoring.acne_classification) && (
              <>
                <MetricCard label="Blackheads" scoreItem={comprehensive_scoring.acne_classification?.blackheads} />
                <MetricCard label="Whiteheads" scoreItem={comprehensive_scoring.acne_classification?.whiteheads} />
                <MetricCard label="Papules" scoreItem={comprehensive_scoring.acne_classification?.papules} />
                <MetricCard label="Pustules" scoreItem={comprehensive_scoring.acne_classification?.pustules} />
                <MetricCard label="Nodules/Cysts" scoreItem={comprehensive_scoring.acne_classification?.nodules_cysts} />
                <MetricCard label="Scarring Risk" scoreItem={comprehensive_scoring.acne_classification?.scarring_risk} />
              </>
            )}

            {/* Sebum & Inflammation - only if category has data */}
            {hasValidMetrics(comprehensive_scoring.sebum_inflammation) && (
              <>
                <MetricCard label="Oil/Shine" scoreItem={comprehensive_scoring.sebum_inflammation?.oil_shine} />
                <MetricCard label="Redness/Erythema" scoreItem={comprehensive_scoring.sebum_inflammation?.redness_erythema} />
              </>
            )}

            {/* Aging & Elasticity - only if category has data */}
            {hasValidMetrics(comprehensive_scoring.aging_elasticity) && (
              <>
                <MetricCard label="Dynamic Wrinkles" scoreItem={comprehensive_scoring.aging_elasticity?.dynamic_wrinkles} />
                <MetricCard label="Static Wrinkles" scoreItem={comprehensive_scoring.aging_elasticity?.static_wrinkles} />
                <MetricCard label="Sagging/Volume Loss" scoreItem={comprehensive_scoring.aging_elasticity?.sagging_volume_loss} />
                <MetricCard label="Elasticity/Firmness" scoreItem={comprehensive_scoring.aging_elasticity?.elasticity_firmness} />
                <MetricCard label="Photoaging Spots" scoreItem={comprehensive_scoring.aging_elasticity?.photoaging_spots} />
              </>
            )}

            {/* Hydration & Barrier - only if category has data */}
            {hasValidMetrics(comprehensive_scoring.hydration_barrier) && (
              <>
                <MetricCard label="Hydration Level" scoreItem={comprehensive_scoring.hydration_barrier?.hydration_level} />
                <MetricCard label="Barrier Integrity" scoreItem={comprehensive_scoring.hydration_barrier?.barrier_integrity} />
              </>
            )}

            {/* Direct/flat metrics fallback (e.g. skin_metrics: { hydration: 80, texture: 75, redness: 60 }) */}
            {!hasValidMetrics(comprehensive_scoring.texture_surface) &&
             !hasValidMetrics(comprehensive_scoring.pigmentation) &&
             !hasValidMetrics(comprehensive_scoring.acne_classification) &&
             !hasValidMetrics(comprehensive_scoring.sebum_inflammation) &&
             !hasValidMetrics(comprehensive_scoring.aging_elasticity) &&
             !hasValidMetrics(comprehensive_scoring.hydration_barrier) &&
             Object.entries(comprehensive_scoring).map(([key, val]: [string, any]) => {
               if (val === null || val === undefined) return null;
               if (typeof val === 'number') {
                 return (
                   <MetricCard
                     key={key}
                     label={key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ')}
                     scoreItem={{ score: val > 10 ? Math.round(val / 10) : val }}
                   />
                 );
               }
               if (typeof val === 'object' && val.score !== undefined) {
                 return (
                   <MetricCard
                     key={key}
                     label={key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ')}
                     scoreItem={val}
                   />
                 );
               }
               return null;
             })}
          </div>
        </section>
      )}
    </PrintReportLayout>
  );
};
