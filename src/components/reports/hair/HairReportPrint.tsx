import React from 'react';
import { PrintReportLayout } from '../print/PrintReportLayout';
import { DatabaseComprehensiveHairAnalysis } from '@/types/database-hair-analysis';
import { buildTrichoScoreboard, REGION_KEYS, STATUS_LABEL } from './trichoScoreboard';

interface HairReportPrintProps {
  analysis: DatabaseComprehensiveHairAnalysis;
  patientName?: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  clinicId?: string | null;
  /** 'patient' = pure diagnostic copy: scores + diagnosis only, no rationale/regimen. */
  variant?: 'doctor' | 'patient';
}

export const HairReportPrint: React.FC<HairReportPrintProps> = ({
  analysis,
  patientName,
  clinicName,
  clinicLogoUrl,
  clinicId,
  variant = 'doctor'
}) => {
  const isPatient = variant === 'patient';
  const board = buildTrichoScoreboard(analysis);
  const f1 = (v: number | null) => (v == null ? 'Insufficient' : v.toFixed(1));
  const overallAnalysis = analysis.overall_analysis as any;
  const primaryDiagnosis = overallAnalysis?.primary_diagnosis;
  const healthScore = analysis.overall_health_score || 0;
  const primaryConcerns = overallAnalysis?.primary_concerns || [];

  // Safe accessor for any region
  const r = (region: any) => region || {};

  // Normalize score to 0-10 scale
  const toTen = (v: number | null | undefined): string => {
    if (v == null) return '0.0';
    const n = Number(v);
    if (Number.isNaN(n)) return '0.0';
    return (n > 10 ? n / 10 : n).toFixed(1);
  };

  // Region list
  const regionEntries = [
    { name: 'Frontal', data: analysis.frontal_analysis },
    { name: 'Crown', data: analysis.crown_analysis },
    { name: 'Left', data: analysis.left_side_analysis },
    { name: 'Right', data: analysis.right_side_analysis },
    { name: 'Back', data: analysis.back_analysis },
    { name: 'Macro', data: analysis.macro_analysis },
  ];

  const clinicalRegions = regionEntries.slice(0, 5); // exclude macro for averages

  // Extract trichoscopic data from actual DB fields
  const extractTrichoscopic = (region: any) => {
    const tf = region?.trichoscopic_findings || {};
    return {
      miniaturization: tf.miniaturization_percentage ?? null,
      tvRatio: tf.terminal_vellus_ratio ?? null,
      fuPerCm2: tf.follicular_units_per_cm2 ?? null,
      yellowDots: tf.yellow_dots_count ?? 0,
      blackDots: tf.black_dots_count ?? 0,
      diameterDiversity: tf.hair_diameter_diversity_percent ?? null,
    };
  };

  // Extract inflammation from actual DB fields
  const extractInflammation = (region: any) => {
    const ia = region?.inflammation_assessment || {};
    return {
      erythema: ia.erythema_grade ?? '0',
      scaling: ia.scaling_percentage ?? 0,
      hyperkeratosis: ia.follicular_hyperkeratosis_count ?? 0,
    };
  };

  // Norwood from actual DB fields
  const extractNorwood = (region: any) => {
    const nha = region?.norwood_hamilton_assessment || {};
    return {
      stage: nha.stage || null,
      progressionRisk: nha.progression_risk || null,
    };
  };

  // Aggregate inflammation
  const allInflammation = clinicalRegions.map(r => extractInflammation(r.data));
  const totalYellowDots = regionEntries.reduce((sum, r) => sum + extractTrichoscopic(r.data).yellowDots, 0);
  const hasScaling = allInflammation.some(i => i.scaling > 0);
  const hasHyperkeratosis = allInflammation.some(i => i.hyperkeratosis > 0);

  // Most affected regions
  const mostAffected = clinicalRegions
    .filter(r => (r.data?.region_health_score ?? 100) < 70)
    .map(r => r.name);

  // Classification stage from overall_analysis
  const classificationStage = primaryDiagnosis?.classification_stage 
    || primaryDiagnosis?.norwood_hamilton_stage 
    || extractNorwood(analysis.frontal_analysis).stage 
    || 'N/A';

  // Confidence
  const confidence = primaryDiagnosis?.confidence_percentage 
    || primaryDiagnosis?.diagnostic_confidence_percent 
    || 0;

  // Comprehensive clinical assessment
  const clinicalAssessment = overallAnalysis?.comprehensive_clinical_assessment;
  const severityGrading = clinicalAssessment?.severity_grading;
  const patternAnalysis = clinicalAssessment?.pattern_analysis;

  // Supporting evidence
  const supportingEvidence = primaryDiagnosis?.supporting_evidence || [];

  // Frontal for characteristics
  const frontal = analysis.frontal_analysis as any;

  return (
    <PrintReportLayout
      clinicName={clinicName}
      clinicLogoUrl={clinicLogoUrl}
      patientName={patientName}
      patientId={(analysis as any)?.patient_id}
      clinicId={clinicId ?? (analysis as any)?.clinic_id}
      reportId={(analysis as any)?.id}
      reportDate={analysis.created_at || new Date().toISOString()}
      reportType={isPatient ? "Hair Analysis Report · Patient Copy" : "Hair Analysis Report"}
    >
      {/* Clinical Alert Status */}
      <section className="page-break-avoid">
        <h2 className="print-section-header">Clinical Alert Status</h2>
        <div className="p-2 bg-yellow-50 border border-yellow-300 rounded">
          <div className="grid grid-cols-3 gap-2 text-[9pt]">
            <div>
              <span className="font-semibold text-black">Severity:</span>{' '}
              <span className="text-black">{severityGrading?.overall_severity || primaryDiagnosis?.severity_level || 'Moderate'}</span>
            </div>
            <div>
              <span className="font-semibold text-black">Health Score:</span>{' '}
              <span className="text-black">{toTen(healthScore)}/10</span>
            </div>
            <div>
              <span className="font-semibold text-black">Urgency:</span>{' '}
              <span className="text-black">{severityGrading?.treatment_urgency || 'Routine'}</span>
            </div>
          </div>
          {primaryConcerns.length > 0 && (
            <div className="mt-2 pt-2 border-t border-gray-300">
              <p className="font-semibold text-[8pt] text-black mb-1">Primary Concerns:</p>
              <ul className="text-[8pt] text-black list-disc list-inside space-y-0.5">
                {primaryConcerns.slice(0, 5).map((c: string, i: number) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Clinical Assessment */}
      <section className="page-break-avoid">
        <h2 className="print-section-header">Clinical Assessment</h2>
        {primaryDiagnosis ? (
          <div className="text-[9pt] space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="font-semibold text-black mb-1">Primary Diagnosis:</p>
                <p className="text-black">{primaryDiagnosis.name}</p>
              </div>
              <div>
                <p className="font-semibold text-black mb-1">Classification:</p>
                <p className="text-black">{classificationStage}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="font-semibold text-black mb-1">Confidence:</p>
                <p className="text-black">{confidence}%</p>
              </div>
              {severityGrading?.progression_velocity && (
                <div>
                  <p className="font-semibold text-black mb-1">Progression:</p>
                  <p className="text-black">{severityGrading.progression_velocity}</p>
                </div>
              )}
            </div>
            {!isPatient && primaryDiagnosis.clinical_rationale && (
              <div className="p-2 bg-[#F8F7F4] border border-stone-300 rounded-md">
                <p className="font-semibold text-slate-900 mb-1 text-[8pt]">Clinical Rationale:</p>
                <p className="text-slate-700 text-[8pt]">{primaryDiagnosis.clinical_rationale}</p>
              </div>
            )}
            {!isPatient && supportingEvidence.length > 0 && (
              <div className="p-2 bg-[#F3F2EE] border border-stone-300 rounded-md">
                <p className="font-semibold text-slate-900 mb-1 text-[8pt]">Supporting Evidence:</p>
                <ul className="text-[8pt] text-slate-700 list-disc list-inside space-y-0.5">
                  {supportingEvidence.slice(0, 6).map((e: string, i: number) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <p className="text-[9pt] text-black">No clinical assessment available</p>
        )}
      </section>

      {/* Trichoscopy Scoreboard */}
      <section className="page-break-avoid">
        <h2 className="print-section-header">Trichoscopy Scoreboard</h2>
        <p className="text-[9pt] text-black mb-1">
          <span className="font-semibold">Overall scalp score:</span> {f1(board.overall)}/10
          {board.scalpType && <> · <span className="font-semibold">Scalp type:</span> {board.scalpType}</>}
          {board.vulnerableRegion && <> · <span className="font-semibold">Most vulnerable:</span> {board.vulnerableRegion}</>}
        </p>
        <table className="w-full text-[8pt] border-collapse">
          <thead>
            <tr className="bg-[#F3F2EE]">
              <th className="p-1.5 text-left text-slate-900 font-semibold border border-stone-300">Parameter</th>
              <th className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">Score</th>
              <th className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">Status</th>
              {!isPatient && REGION_KEYS.map(r => (
                <th key={r.key} className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">{r.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {board.params.map(p => (
              <tr key={p.key}>
                <td className="p-1.5 text-slate-800 border border-stone-300">{p.label}{p.value ? ` (${p.value})` : ''}</td>
                <td className={`p-1.5 text-center font-bold border border-stone-300 ${p.status === 'healthy' ? 'text-emerald-700 bg-emerald-50' : p.status === 'attention' ? 'text-amber-700 bg-amber-50' : p.status === 'priority' ? 'text-rose-700 bg-rose-50' : 'text-slate-500'}`}>{f1(p.score)}</td>
                <td className="p-1.5 text-center text-slate-800 border border-stone-300">{STATUS_LABEL[p.status]}</td>
                {!isPatient && REGION_KEYS.map(r => (
                  <td key={r.key} className="p-1.5 text-center text-slate-700 border border-stone-300">{p.regions[r.key] == null ? '—' : p.regions[r.key]!.toFixed(1)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Trichoscopic Findings */}
      {!isPatient && <section className="page-break-avoid">
        <h2 className="print-section-header">Trichoscopic Findings</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-[8pt] border-collapse">
            <thead>
              <tr className="bg-[#F3F2EE] border border-stone-300">
                <th className="p-1.5 text-left text-slate-900 font-semibold border border-stone-300">Region</th>
                <th className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">Score</th>
                <th className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">Miniaturization</th>
                <th className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">T:V Ratio</th>
                <th className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">FU/cm²</th>
                <th className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">Yellow Dots</th>
                <th className="p-1.5 text-center text-slate-900 font-semibold border border-stone-300">Erythema</th>
              </tr>
            </thead>
            <tbody>
              {regionEntries.map(({ name, data }, idx) => {
                const t = extractTrichoscopic(data);
                const inf = extractInflammation(data);
                const score = data?.region_health_score ?? 0;
                return (
                  <tr key={idx} className="border border-gray-300">
                    <td className="p-1 text-black font-medium border border-gray-300">{name}</td>
                    <td className={`p-1 text-center font-bold border border-gray-300 ${
                      score >= 80 ? 'text-green-700 bg-green-50' :
                      score >= 60 ? 'text-amber-700 bg-amber-50' :
                      'text-red-700 bg-red-50'
                    }`}>{toTen(score)}</td>
                    <td className={`p-1 text-center font-bold border border-gray-300 ${
                      t.miniaturization != null && t.miniaturization > 30 ? 'text-red-700 bg-red-50' :
                      t.miniaturization != null && t.miniaturization > 15 ? 'text-amber-700 bg-amber-50' :
                      'text-green-700 bg-green-50'
                    }`}>
                      {t.miniaturization != null ? `${t.miniaturization}%` : 'N/A'}
                    </td>
                    <td className="p-1 text-center text-black border border-gray-300">
                      {t.tvRatio != null ? `${t.tvRatio}:1` : 'N/A'}
                    </td>
                    <td className="p-1 text-center text-black border border-gray-300">
                      {t.fuPerCm2 ?? 'N/A'}
                    </td>
                    <td className={`p-1 text-center font-bold border border-gray-300 ${
                      t.yellowDots > 0 ? 'text-amber-700 bg-amber-50' : 'text-black'
                    }`}>{t.yellowDots}</td>
                    <td className="p-1 text-center text-black border border-gray-300">
                      Grade {inf.erythema}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {mostAffected.length > 0 && (
          <div className="mt-1 p-2 bg-amber-50 border border-amber-300 rounded text-[8pt]">
            <span className="font-semibold text-black">Most Affected: </span>
            <span className="text-black">{mostAffected.join(', ')}</span>
          </div>
        )}
      </section>}

      {/* Pattern Analysis */}
      {!isPatient && patternAnalysis && (
        <section className="page-break-avoid">
          <h2 className="print-section-header">Pattern Analysis</h2>
          <div className="grid grid-cols-2 gap-2 text-[9pt]">
            {patternAnalysis.symmetry && (
              <div className="p-2 bg-gray-50 border border-gray-300 rounded">
                <p className="font-semibold text-black text-[8pt] mb-1">Symmetry</p>
                <p className="text-black text-[8pt]">{patternAnalysis.symmetry}</p>
              </div>
            )}
            {patternAnalysis.activity_level && (
              <div className="p-2 bg-gray-50 border border-gray-300 rounded">
                <p className="font-semibold text-black text-[8pt] mb-1">Activity Level</p>
                <p className="text-black text-[8pt]">{patternAnalysis.activity_level}</p>
              </div>
            )}
          </div>
          {patternAnalysis.progression_stage && (
            <div className="mt-1 p-2 bg-gray-50 border border-gray-300 rounded">
              <p className="font-semibold text-black text-[8pt] mb-1">Progression Stage</p>
              <p className="text-black text-[8pt]">{patternAnalysis.progression_stage}</p>
            </div>
          )}
        </section>
      )}

    </PrintReportLayout>
  );
};
