import React from 'react';

// AT-14: render nested finding objects as readable text, never raw JSON.
const humanizeFinding = (v: any): string => {
  if (v == null || v === '' || v === false) return '';
  if (v === true) return 'present';
  if (Array.isArray(v)) return v.map(humanizeFinding).filter(Boolean).join(', ');
  if (typeof v === 'object') {
    if (v.feature || v.name) {
      const st = v.status ?? v.description ?? v.value;
      const conf = typeof v.confidence === 'number' ? ` (${Math.round(v.confidence <= 1 ? v.confidence * 100 : v.confidence)}%)` : '';
      return `${v.feature || v.name}${st != null ? `: ${humanizeFinding(st)}` : ''}${conf}`;
    }
    return Object.entries(v).map(([k, x]) => {
      const t = humanizeFinding(x);
      return t ? (t === 'present' ? k.replace(/_/g, ' ') : `${k.replace(/_/g, ' ')}: ${t}`) : '';
    }).filter(Boolean).join('; ');
  }
  return String(v);
};
import { PrintReportLayout } from '../print/PrintReportLayout';

/**
 * Single-A4 beautified print layout for targeted skin analysis.
 *
 * `variant`:
 *   - 'patient': friendly summary, big diagnosis, thumbnail, plain-language guidance.
 *   - 'doctor' : compact clinical detail — rationale, ABCDE, features, follow-up.
 *
 * Both variants are constrained to one A4 page. Long fields wrap; nothing is
 * clipped. Callers that don't pass a variant fall back to 'doctor' to preserve
 * existing behaviour.
 */
interface TargetedSkinReportPrintProps {
  analysisData: any;
  patientName?: string;
  clinicName?: string;
  clinicLogoUrl?: string | null;
  clinicId?: string | null;
  variant?: 'patient' | 'doctor';

}

// The outer PrintReportLayout already adds letterhead + footer + page padding.
// Do NOT force a full 297mm min-height here or the disclaimer overflows to page 2.
// Let content flow naturally and rely on `page-break-inside: avoid` at the root.
const A4_PAGE_STYLE: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  pageBreakInside: 'avoid',
  breakInside: 'avoid',
};


// -----------------------------------------------------------------------------

function normalize(analysisData: any) {
  const inner = analysisData?.analysis_data ?? analysisData ?? {};

  const classification = inner?.classification || {};
  const riskAssessment = inner?.risk_assessment || {};
  const lesionChars = inner?.lesion_characteristics || {};
  const dermoscopic = inner?.dermoscopic_features || {};
  const measurements = inner?.measurements || {};
  const abcde = inner?.abcde || inner?.special_assessments?.abcde_melanoma_criteria || {};
  const clinicalRec = inner?.clinical_recommendation;

  const clinical = inner?.clinical_assessment || {};
  const findings = inner?.clinical_findings || {};
  const recommendations = inner?.clinical_recommendations || {};

  const rawPd =
    inner?.primary_diagnosis ||
    clinical?.primary_diagnosis ||
    analysisData?.primary_diagnosis ||
    null;

  const newConfidencePercent =
    typeof classification.confidence === 'number'
      ? Math.round(
          classification.confidence <= 1
            ? classification.confidence * 100
            : classification.confidence
        )
      : classification.confidence_percent;

  const primaryDiagnosis =
    rawPd || classification.primary_prediction
      ? {
          condition:
            rawPd?.condition ||
            rawPd?.name ||
            (typeof rawPd === 'string' ? rawPd : undefined) ||
            classification.primary_prediction ||
            analysisData?.diagnosis_name ||
            'Not specified',
          confidence_percent:
            rawPd?.confidence_percent ??
            rawPd?.diagnostic_confidence_percent ??
            inner?.clinical_scores?.diagnostic_confidence_score ??
            newConfidencePercent,
          clinical_rationale:
            rawPd?.clinical_rationale ||
            rawPd?.rationale ||
            riskAssessment?.rationale ||
            classification?.rationale,
        }
      : null;

  const severityGrading = clinical.severity_grading || {
    overall_severity: inner?.severity_level || riskAssessment?.risk_level,
    urgency_level: inner?.triage_level || riskAssessment?.urgency,
    functional_impact: inner?.functional_impact,
  };

  const morphology =
    findings.morphology ||
    (lesionChars.lesion_type
      ? {
          primary_lesion_type: lesionChars.lesion_type,
          distribution_pattern: lesionChars.distribution || lesionChars.pattern,
          secondary_changes: lesionChars.secondary_changes,
        }
      : undefined);

  const legacyDesc = findings.descriptive_features;
  const descriptiveFeatures = legacyDesc || {
    color: lesionChars.color,
    surface_texture: lesionChars.surface || lesionChars.texture,
    borders: abcde.border?.finding || abcde.border || lesionChars.borders,
    symmetry: abcde.asymmetry?.finding || abcde.asymmetry || lesionChars.symmetry,
    size_mm:
      measurements.diameter_mm ||
      measurements.longest_axis_mm ||
      abcde.diameter?.value_mm ||
      abcde.diameter,
    location_specifics:
      inner?.body_location?.specifics || inner?.body_location?.description,
  };

  const toActionString = (a: unknown): string =>
    typeof a === 'string'
      ? a
      : a && typeof a === 'object'
      ? String((a as any).recommendation || (a as any).action || (a as any).text || (a as any).title || '')
      : '';

  const rawActions =
    recommendations &&
    (recommendations.immediate_actions || recommendations.follow_up_timeline)
      ? recommendations.immediate_actions
      : typeof clinicalRec === 'string'
      ? [clinicalRec]
      : clinicalRec && typeof clinicalRec === 'object'
      ? clinicalRec.immediate_actions ||
        (clinicalRec.recommendation || clinicalRec.action ? [clinicalRec.recommendation || clinicalRec.action] : undefined)
      : recommendations?.immediate_actions;

  const normalizedRecommendations: any =
    recommendations &&
    (recommendations.immediate_actions || recommendations.follow_up_timeline)
      ? {
          ...recommendations,
          immediate_actions: Array.isArray(rawActions) ? rawActions.map(toActionString).filter(Boolean) : undefined,
        }
      : typeof clinicalRec === 'string'
      ? { immediate_actions: [clinicalRec] }
      : clinicalRec && typeof clinicalRec === 'object'
      ? {
          immediate_actions: Array.isArray(rawActions)
            ? rawActions.map(toActionString).filter(Boolean)
            : toActionString(clinicalRec)
            ? [toActionString(clinicalRec)]
            : undefined,
          follow_up_timeline:
            clinicalRec.follow_up || clinicalRec.follow_up_timeline,
        }
      : recommendations;

  const patientSummary =
    inner?.patient_summary ||
    inner?.patient_friendly_summary ||
    clinical?.patient_summary ||
    primaryDiagnosis?.clinical_rationale;

  const imageUrl =
    analysisData?.image_url ||
    inner?.image_url ||
    analysisData?.original_image_url ||
    null;

  const region =
    analysisData?.region || inner?.body_location?.region || 'Unspecified region';

  const urgencyLevel = (severityGrading?.urgency_level || 'routine').toString();
  const severity = severityGrading?.overall_severity || 'Moderate';

  return {
    inner,
    primaryDiagnosis,
    severity,
    urgencyLevel,
    morphology,
    descriptiveFeatures,
    normalizedRecommendations,
    patientSummary,
    imageUrl,
    region,
    abcde,
    dermoscopic,
    measurements,
  };
}

// -----------------------------------------------------------------------------

const urgencyTone = (u: string) => {
  const k = u.toLowerCase();
  if (k.includes('immediate')) return { bg: '#fef2f2', border: '#f87171', text: '#991b1b', label: 'Immediate' };
  if (k.includes('urgent')) return { bg: '#fff7ed', border: '#fb923c', text: '#9a3412', label: 'Urgent' };
  return { bg: '#f0fdf4', border: '#86efac', text: '#166534', label: 'Routine' };
};

// -----------------------------------------------------------------------------

const PatientA4: React.FC<{ n: ReturnType<typeof normalize>; patientName?: string }> = ({
  n,
  patientName,
}) => {
  const tone = urgencyTone(n.urgencyLevel);
  return (
    <div style={{ ...A4_PAGE_STYLE, padding: '1mm 0 0', fontFamily: 'Inter, sans-serif' }}>
      {/* Compact diagnosis banner (letterhead above already carries report title) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: n.imageUrl ? '28mm 1fr auto' : '1fr auto',
          gap: '4mm',
          alignItems: 'center',
          padding: '3mm 4mm',
          borderRadius: 6,
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          pageBreakInside: 'avoid',
        }}
      >
        {n.imageUrl && (
          <img
            src={n.imageUrl}
            alt="Lesion"
            style={{
              width: '28mm',
              height: '28mm',
              objectFit: 'cover',
              borderRadius: 4,
              border: '1px solid #cbd5e1',
              background: '#fff',
            }}
          />
        )}
        <div>
          <p style={{ fontSize: 7, letterSpacing: 1.5, color: '#64748b', textTransform: 'uppercase', margin: 0 }}>
            Diagnosis · {n.region}
          </p>
          <h1 style={{ fontSize: 15, fontWeight: 700, color: '#0f172a', margin: '1mm 0 0', lineHeight: 1.2 }}>
            {n.primaryDiagnosis?.condition || 'Analysis complete'}
          </h1>
        </div>
        <div style={{ textAlign: 'right' }}>
          <span
            style={{
              display: 'inline-block',
              fontSize: 7,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1,
              padding: '0.8mm 2mm',
              borderRadius: 999,
              background: tone.bg,
              border: `1px solid ${tone.border}`,
              color: tone.text,
            }}
          >
            {tone.label}
          </span>
          {/* Confidence is shown once, in the Diagnostic confidence meter below. */}

        </div>
      </div>


      {/* Confidence meter */}
      {n.primaryDiagnosis?.confidence_percent != null && (
        <div style={{ marginTop: '4mm' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 8,
              color: '#64748b',
              marginBottom: '1mm',
            }}
          >
            <span style={{ letterSpacing: 1, textTransform: 'uppercase' }}>Diagnostic confidence</span>
            <span>{n.primaryDiagnosis.confidence_percent}%</span>
          </div>
          <div style={{ height: 4, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
            <div
              style={{
                width: `${n.primaryDiagnosis.confidence_percent}%`,
                height: '100%',
                background: 'linear-gradient(90deg,#10b981,#3b82f6)',
              }}
            />
          </div>
        </div>
      )}

      {/* Plain-language explanation */}
      {n.patientSummary && (
        <section style={{ marginTop: '4mm', pageBreakInside: 'avoid' }}>
          <p
            style={{
              fontSize: 8,
              letterSpacing: 1.5,
              color: '#64748b',
              textTransform: 'uppercase',
              margin: 0,
            }}
          >
            What this means for you
          </p>
          <p
            style={{
              fontSize: 10,
              lineHeight: 1.55,
              color: '#1e293b',
              margin: '2mm 0 0',
              whiteSpace: 'pre-wrap',
            }}
          >
            {n.patientSummary}
          </p>
        </section>
      )}

      {/* What we observed */}
      <section style={{ marginTop: '4mm', pageBreakInside: 'avoid' }}>
        <p
          style={{
            fontSize: 8,
            letterSpacing: 1.5,
            color: '#64748b',
            textTransform: 'uppercase',
            margin: '0 0 2mm',
          }}
        >
          What we observed
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '2mm' }}>
          {[
            ['Color', n.descriptiveFeatures?.color],
            ['Texture', n.descriptiveFeatures?.surface_texture],
            ['Border', n.descriptiveFeatures?.borders],
            ['Symmetry', n.descriptiveFeatures?.symmetry],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div
                key={k as string}
                style={{
                  padding: '2mm',
                  border: '1px solid #e2e8f0',
                  borderRadius: 6,
                  background: '#fff',
                }}
              >
                <p style={{ fontSize: 7, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, margin: 0 }}>
                  {k as string}
                </p>
                <p style={{ fontSize: 9, fontWeight: 600, color: '#0f172a', margin: '1mm 0 0', wordBreak: 'break-word' }}>
                  {String(v)}
                </p>
              </div>
            ))}
        </div>
      </section>

      {/* Next steps */}
      {n.normalizedRecommendations?.immediate_actions?.length > 0 && (
        <section style={{ marginTop: '4mm', pageBreakInside: 'avoid' }}>
          <p
            style={{
              fontSize: 8,
              letterSpacing: 1.5,
              color: '#64748b',
              textTransform: 'uppercase',
              margin: '0 0 2mm',
            }}
          >
            Recommended next steps
          </p>
          <ol style={{ margin: 0, paddingLeft: '5mm', fontSize: 9.5, lineHeight: 1.55, color: '#1e293b' }}>
            {n.normalizedRecommendations.immediate_actions.slice(0, 5).map((a: string, i: number) => (
              <li key={i} style={{ marginBottom: '1mm' }}>
                {a}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Reassurance strip */}
      <div
        style={{
          marginTop: '5mm', pageBreakInside: 'avoid',
          padding: '3mm 4mm',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: 6,
          fontSize: 8,
          color: '#64748b',
          lineHeight: 1.5,
        }}
      >
        This report is generated by Medikno DermAI Vision as decision support. Please review it with your treating
        physician. It does not replace an in-person consultation or biopsy where indicated.
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------

const DoctorA4: React.FC<{ n: ReturnType<typeof normalize>; patientName?: string }> = ({ n }) => {
  const tone = urgencyTone(n.urgencyLevel);
  const abcdeRows: Array<[string, string, any]> = ([
    ['A', 'Asymmetry', n.abcde?.asymmetry?.finding ?? n.abcde?.asymmetry],
    ['B', 'Border', n.abcde?.border?.finding ?? n.abcde?.border],
    ['C', 'Color', n.abcde?.color?.finding ?? n.abcde?.color],
    ['D', 'Diameter', n.abcde?.diameter?.value_mm ? `${n.abcde.diameter.value_mm} mm` : n.abcde?.diameter],
    ['E', 'Evolution', n.abcde?.evolution?.finding ?? n.abcde?.evolution],
  ] as Array<[string, string, any]>).filter(([, , v]) => v);

  const dermoscopicList = Array.isArray(n.dermoscopic)
    ? n.dermoscopic
    : n.dermoscopic && typeof n.dermoscopic === 'object'
    ? Object.entries(n.dermoscopic)
        .filter(([, v]) => v)
        .slice(0, 8)
        .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${humanizeFinding(v)}`)
    : [];

  return (
    <div style={{ ...A4_PAGE_STYLE, padding: '1mm 0 0', fontFamily: 'Inter, sans-serif' }}>
      {/* Compact diagnosis banner with image inline (letterhead above carries title/patient/date) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: n.imageUrl ? '26mm 1fr auto' : '1fr auto',
          gap: '4mm',
          alignItems: 'center',
          padding: '2.5mm 3mm',
          border: '1px solid #cbd5e1',
          borderRadius: 4,
          background: '#f8fafc',
          pageBreakInside: 'avoid',
        }}
      >
        {n.imageUrl && (
          <img
            src={n.imageUrl}
            alt="Lesion"
            style={{
              width: '26mm',
              height: '26mm',
              objectFit: 'cover',
              borderRadius: 3,
              border: '1px solid #cbd5e1',
            }}
          />
        )}
        <div>
          <p style={{ fontSize: 7, letterSpacing: 1.5, color: '#64748b', textTransform: 'uppercase', margin: 0 }}>
            Primary diagnosis · {n.region}
          </p>
          <h1 style={{ fontSize: 14, fontWeight: 700, margin: '0.8mm 0 0', color: '#0f172a', lineHeight: 1.2 }}>
            {n.primaryDiagnosis?.condition || 'Not specified'}
          </h1>
        </div>
        <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
          <span
            style={{
              display: 'inline-block',
              fontSize: 7,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 1,
              padding: '0.8mm 2mm',
              borderRadius: 3,
              background: tone.bg,
              border: `1px solid ${tone.border}`,
              color: tone.text,
            }}
          >
            {tone.label} · {String(n.severity)}
          </span>
          {n.primaryDiagnosis?.confidence_percent != null && (
            <p style={{ fontSize: 8, margin: '1mm 0 0', color: '#334155' }}>
              Confidence <strong>{n.primaryDiagnosis.confidence_percent}%</strong>
            </p>
          )}
        </div>
      </div>

      {/* Rationale (full width, image already shown above) */}
      <section style={{ marginTop: '4mm', pageBreakInside: 'avoid' }}>

          <p style={{ fontSize: 8, letterSpacing: 1.5, color: '#64748b', textTransform: 'uppercase', margin: 0 }}>
            Clinical rationale
          </p>
          <p
            style={{
              fontSize: 9,
              lineHeight: 1.5,
              color: '#1e293b',
              margin: '1.5mm 0 0',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {n.primaryDiagnosis?.clinical_rationale || n.patientSummary || 'Rationale not documented.'}
          </p>
      </section>

      {/* ABCDE + Features */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4mm', marginTop: '4mm', pageBreakInside: 'avoid' }}>
        <section>
          <p style={{ fontSize: 8, letterSpacing: 1.5, color: '#64748b', textTransform: 'uppercase', margin: '0 0 2mm' }}>
            ABCDE Assessment
          </p>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 9 }}>
            <tbody>
              {abcdeRows.length === 0 && (
                <tr>
                  <td style={{ color: '#94a3b8', fontStyle: 'italic', padding: '1mm 0' }}>Not documented</td>
                </tr>
              )}
              {abcdeRows.map(([k, label, v]) => (
                <tr key={k} style={{ borderBottom: '1px solid #e7e5e4' }}>
                  <td style={{ width: 14, fontWeight: 700, color: '#18181b', padding: '1.2mm 0' }}>{k}</td>
                  <td style={{ color: '#64748b', padding: '1.2mm 0', width: '30%' }}>{label}</td>
                  <td style={{ color: '#18181b', padding: '1.2mm 0', wordBreak: 'break-word' }}>
                    {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section>
          <p style={{ fontSize: 8, letterSpacing: 1.5, color: '#64748b', textTransform: 'uppercase', margin: '0 0 2mm' }}>
            Descriptive features
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2mm' }}>
            {[
              ['Color', n.descriptiveFeatures?.color],
              ['Texture', n.descriptiveFeatures?.surface_texture],
              ['Border', n.descriptiveFeatures?.borders],
              ['Symmetry', n.descriptiveFeatures?.symmetry],
              ['Size', n.descriptiveFeatures?.size_mm ? `${n.descriptiveFeatures.size_mm} mm` : null],
              ['Lesion type', n.morphology?.primary_lesion_type],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k as string} style={{ border: '1px solid #e2e8f0', padding: '1.5mm', borderRadius: 4 }}>
                  <p style={{ fontSize: 7, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1, margin: 0 }}>
                    {k as string}
                  </p>
                  <p style={{ fontSize: 9, fontWeight: 600, color: '#0f172a', margin: '0.5mm 0 0', wordBreak: 'break-word' }}>
                    {String(v)}
                  </p>
                </div>
              ))}
          </div>
        </section>
      </div>

      {/* Dermoscopic + Recommendations */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4mm', marginTop: '4mm', pageBreakInside: 'avoid' }}>
        <section>
          <p style={{ fontSize: 8, letterSpacing: 1.5, color: '#64748b', textTransform: 'uppercase', margin: '0 0 2mm' }}>
            Dermoscopic findings
          </p>
          {dermoscopicList.length ? (
            <ul style={{ margin: 0, paddingLeft: '4mm', fontSize: 8.5, lineHeight: 1.5, color: '#1e293b' }}>
              {dermoscopicList.slice(0, 6).map((d: any, i: number) => (
                <li key={i} style={{ marginBottom: '0.8mm', wordBreak: 'break-word' }}>
                  {humanizeFinding(d)}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ fontSize: 8.5, color: '#94a3b8', fontStyle: 'italic' }}>Not documented</p>
          )}
        </section>

        <section>
          <p style={{ fontSize: 8, letterSpacing: 1.5, color: '#64748b', textTransform: 'uppercase', margin: '0 0 2mm' }}>
            Management plan
          </p>
          {n.normalizedRecommendations?.immediate_actions?.length > 0 ? (
            <ol style={{ margin: 0, paddingLeft: '4mm', fontSize: 9, lineHeight: 1.5, color: '#1e293b' }}>
              {n.normalizedRecommendations.immediate_actions.slice(0, 6).map((a: string, i: number) => (
                <li key={i} style={{ marginBottom: '0.8mm' }}>
                  {a}
                </li>
              ))}
            </ol>
          ) : (
            <p style={{ fontSize: 8.5, color: '#94a3b8', fontStyle: 'italic' }}>Not documented</p>
          )}
          {n.normalizedRecommendations?.follow_up_timeline && (
            <p style={{ fontSize: 8.5, color: '#0f172a', marginTop: '2mm' }}>
              <strong>Follow-up:</strong>{' '}
              {typeof n.normalizedRecommendations.follow_up_timeline === 'object'
                ? JSON.stringify(n.normalizedRecommendations.follow_up_timeline)
                : n.normalizedRecommendations.follow_up_timeline}
            </p>
          )}
        </section>
      </div>

      {/* Disclaimer intentionally omitted here — PrintReportLayout's shared
          PrintFooter carries the single AI disclaimer for every report. */}

    </div>
  );
};

// -----------------------------------------------------------------------------

export const TargetedSkinReportPrint: React.FC<TargetedSkinReportPrintProps> = ({
  analysisData,
  patientName,
  clinicName,
  clinicLogoUrl,
  clinicId,

  variant = 'doctor',
}) => {
  const n = normalize(analysisData);

  return (
    <PrintReportLayout
      clinicName={clinicName}
      clinicLogoUrl={clinicLogoUrl}
      patientName={patientName}
      patientId={analysisData?.patient_id}
      clinicId={clinicId ?? analysisData?.clinic_id}
      reportId={analysisData?.id}
      reportDate={analysisData?.created_at || new Date().toISOString()}
      reportType={
        variant === 'patient'
          ? 'Skin Analysis · Patient Copy'
          : 'Skin Analysis · Physician Copy'
      }
    >
      {variant === 'patient' ? (
        <PatientA4 n={n} patientName={patientName} />
      ) : (
        <DoctorA4 n={n} patientName={patientName} />
      )}
    </PrintReportLayout>
  );
};
