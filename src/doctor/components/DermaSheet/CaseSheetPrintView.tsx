import { useBodyMapAnnotations } from '@/hooks/useBodyMapAnnotations';
import { HumanBodyFigure, areaLabel, type BodyView } from '@/components/doctor/HumanBodyFigure';
import React from 'react';
import { createPortal } from 'react-dom';
import type { CaseSheetData, PatientInfo } from './index';
import type { BcaReportRow } from '@/doctor/hooks/useBcaReports';
import { WatermarkLayer } from '@/lib/print/watermark';
import { useClinicWatermarkSettings, type DocumentWatermarkSettings } from '@/hooks/useClinicWatermarkSettings';

export interface PrintLabOrder {
  id: string;
  order_number?: string;
  test_name?: string;
  test_category?: string | null;
  status?: string;
  ordered_at?: string;
  completed_at?: string | null;
  clinical_notes?: string | null;
  result_summary?: string | null;
}

export interface PrintPrescription {
  id: string;
  prescription_number?: string | null;
  created_at?: string | null;
  medications?: any[];
  procedures?: any[];
  instructions?: string | null;
  warnings?: string | null;
  follow_up?: string | null;
  source_type?: string | null;
}

interface Props {
  caseSheet: CaseSheetData;
  patientInfo: PatientInfo;
  patientAge: number | null;
  doctorName?: string | null;
  clinicName?: string | null;
  clinicLogoUrl?: string | null;
  bcaRows?: BcaReportRow[];
  labCounts?: { total: number; pending?: number; completed?: number };
  labOrders?: PrintLabOrder[];
  prescription?: PrintPrescription | null;
  clinicId?: string | null;
  watermarkSettings?: DocumentWatermarkSettings | null;
}

/** Strip common Markdown artifacts so print shows clean prose. */
const mdToText = (input: any): string => {
  if (input === null || input === undefined) return '';
  const s = typeof input === 'string' ? input : String(input);
  return s
    // Code fences/inline code
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, '').trim())
    .replace(/`([^`]+)`/g, '$1')
    // Bold/italic markers
    .replace(/\*\*\*(.+?)\*\*\*/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/(^|\s)_([^_\n]+)_/g, '$1$2')
    // Headings
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    // Markdown links [text](url) -> text (url)
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1 ($2)')
    // List markers
    .replace(/^\s*[-*+]\s+/gm, '• ')
    // Blockquote
    .replace(/^\s*>\s?/gm, '')
    // Stray HTML tags
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/\r/g, '')
    .trim();
};

const Section: React.FC<{ title: string; children: React.ReactNode; empty?: boolean }> = ({ title, children, empty }) => {
  if (empty) return null;
  return (
    <section className="cs-section">
      <h2 className="cs-h2">{title}</h2>
      <div className="cs-section-body">{children}</div>
    </section>
  );
};

const KV: React.FC<{ k: string; v?: React.ReactNode }> = ({ k, v }) => {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) return null;
  return (
    <div className="cs-kv">
      <span className="cs-k">{k}</span>
      <span className="cs-v">{v}</span>
    </div>
  );
};

const Para: React.FC<{ text?: any }> = ({ text }) => {
  const clean = mdToText(text);
  if (!clean) return null;
  return <p className="cs-p">{clean}</p>;
};

const BulletList: React.FC<{ items?: any[] }> = ({ items }) => {
  if (!Array.isArray(items) || items.length === 0) return null;
  return (
    <ul className="cs-ul">
      {items.map((it, i) => {
        const text = typeof it === 'string' ? mdToText(it) : mdToText(it?.text || it?.name || JSON.stringify(it));
        if (!text) return null;
        return <li key={i}>{text}</li>;
      })}
    </ul>
  );
};

const fmtDate = (d?: string | null) => {
  if (!d) return null;
  try { return new Date(d).toLocaleDateString(); } catch { return d; }
};

/** Structured rendering for AI counselling content (no raw JSON dumps). */
const CounsellingBlock: React.FC<{ content: any }> = ({ content }) => {
  let data: any = content;
  if (typeof content === 'string') {
    const trimmed = content.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try { data = JSON.parse(trimmed); } catch { /* fall through */ }
    }
  }

  if (!data) return null;
  if (typeof data === 'string') return <Para text={data} />;
  if (typeof data !== 'object') return <Para text={String(data)} />;

  const faqs: any[] = Array.isArray(data.faqs) ? data.faqs : [];
  const outcomes = data.expected_outcomes || data.expectedOutcomes;
  const visualAids: any[] = data.visual_aids_needed || data.visualAids || [];
  const postCare: any[] = data.post_procedure_care || data.postCare || [];
  const warnings: any[] = data.warning_signs || data.warnings || [];
  const lifestyle: any[] = data.lifestyle_modifications || data.lifestyle || [];
  const known = new Set([
    'faqs', 'expected_outcomes', 'expectedOutcomes', 'visual_aids_needed', 'visualAids',
    'post_procedure_care', 'postCare', 'warning_signs', 'warnings',
    'lifestyle_modifications', 'lifestyle', 'generated_at',
  ]);

  return (
    <>
      {faqs.length > 0 && (
        <>
          <h3 className="cs-h3">FAQs</h3>
          <div className="cs-qna">
            {faqs.map((f, i) => (
              <div key={i} className="cs-qna-item">
                <div className="cs-q">Q: {mdToText(f.question || f.q)}</div>
                <div className="cs-a">A: {mdToText(f.answer || f.a)}</div>
              </div>
            ))}
          </div>
        </>
      )}

      {outcomes && typeof outcomes === 'object' && (
        <>
          <h3 className="cs-h3">Expected Outcomes</h3>
          {outcomes.results && <Para text={outcomes.results} />}
          <div className="cs-kv-grid">
            {outcomes.timeline && <KV k="Timeline" v={mdToText(outcomes.timeline)} />}
            {outcomes.success_rate && <KV k="Success Rate" v={mdToText(outcomes.success_rate)} />}
          </div>
        </>
      )}

      {postCare.length > 0 && (
        <>
          <h3 className="cs-h3">Post-procedure Care</h3>
          <BulletList items={postCare} />
        </>
      )}

      {warnings.length > 0 && (
        <>
          <h3 className="cs-h3">Warning Signs</h3>
          <BulletList items={warnings} />
        </>
      )}

      {lifestyle.length > 0 && (
        <>
          <h3 className="cs-h3">Lifestyle Modifications</h3>
          <BulletList items={lifestyle} />
        </>
      )}

      {visualAids.length > 0 && (
        <>
          <h3 className="cs-h3">Visual Aids Recommended</h3>
          <BulletList items={visualAids} />
        </>
      )}

      {/* Render any remaining string/list keys */}
      {Object.entries(data).map(([k, v]) => {
        if (known.has(k)) return null;
        if (typeof v === 'string' && v.trim()) {
          return (
            <React.Fragment key={k}>
              <h3 className="cs-h3">{k.replace(/_/g, ' ')}</h3>
              <Para text={v} />
            </React.Fragment>
          );
        }
        if (Array.isArray(v) && v.every((x) => typeof x === 'string')) {
          return (
            <React.Fragment key={k}>
              <h3 className="cs-h3">{k.replace(/_/g, ' ')}</h3>
              <BulletList items={v} />
            </React.Fragment>
          );
        }
        return null;
      })}
    </>
  );
};

export const CaseSheetPrintView: React.FC<Props> = ({
  caseSheet, patientInfo, patientAge, doctorName, clinicName, clinicLogoUrl, bcaRows, labCounts, labOrders, prescription, clinicId, watermarkSettings,
}) => {
  const { watermarkSettings: autoWmSettings } = useClinicWatermarkSettings(clinicId);
  const effectiveWm = watermarkSettings ?? autoWmSettings;
  const { annotations: bodyMarks = [] } = useBodyMapAnnotations((caseSheet as any).patient_id);
  const marked = (bodyMarks as any[]).filter((a) => String(a.body_region).includes(':'));
  const markViews = (['front', 'back', 'face'] as BodyView[]).filter((vw) => marked.some((a) => a.body_region.startsWith(vw + ':')));
  const v = (caseSheet.vital_signs || {}) as Record<string, any>;
  const meds: any[] = Array.isArray(caseSheet.medications_prescribed) ? caseSheet.medications_prescribed : [];
  const procs: any[] = Array.isArray(caseSheet.procedures_planned) ? caseSheet.procedures_planned : [];
  const investigations: any[] = Array.isArray(caseSheet.investigations_ordered) ? caseSheet.investigations_ordered : [];
  const scoring = (caseSheet.scoring_instruments || {}) as Record<string, any>;
  const dermFindings = (caseSheet.dermatological_findings || {}) as Record<string, any>;
  const ros = (caseSheet.review_of_systems || {}) as Record<string, any>;

  const rxMeds: any[] = Array.isArray(prescription?.medications) ? prescription!.medications : [];
  const rxProcs: any[] = Array.isArray(prescription?.procedures) ? prescription!.procedures : [];

  return createPortal(
    <div className="derm-print-root relative" style={{ position: 'relative' }} aria-hidden>
      <WatermarkLayer
        scope="case_sheets"
        settings={effectiveWm}
        clinicLogoUrl={clinicLogoUrl}
        clinicName={clinicName}
      />
      {/* Header */}
      <header className="cs-header">
        <div className="cs-clinic">{clinicName || 'Clinic'}</div>
        <div className="cs-title">CASE SHEET</div>
        <div className="cs-meta">
          {caseSheet.case_sheet_number && <span>No. {caseSheet.case_sheet_number}</span>}
          {fmtDate(caseSheet.visit_date) && <span>· Visit: {fmtDate(caseSheet.visit_date)}</span>}
          {caseSheet.visit_type && <span>· {caseSheet.visit_type}</span>}
          {doctorName && <span>· Attending: {doctorName}</span>}
        </div>
      </header>

      {/* Patient block */}
      <section className="cs-patient">
        <div className="cs-patient-row">
          <KV k="Patient" v={patientInfo.full_name} />
          <KV k="Age" v={patientAge != null ? `${patientAge} y` : null} />
          <KV k="Gender" v={patientInfo.gender} />
          <KV k="Phone" v={patientInfo.phone} />
        </div>
        {(patientInfo.allergies?.length || patientInfo.medical_conditions?.length) ? (
          <div className="cs-patient-row">
            {patientInfo.allergies?.length ? (
              <KV k="Allergies" v={<span className="cs-allergy">{patientInfo.allergies.join(', ')}</span>} />
            ) : null}
            {patientInfo.medical_conditions?.length ? (
              <KV k="Conditions" v={patientInfo.medical_conditions.join(', ')} />
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Vitals */}
      {Object.keys(v).length > 0 && (
        <section className="cs-vitals">
          <h2 className="cs-h2">Vitals</h2>
          <div className="cs-vitals-grid">
            <KV k="BP" v={v.bp} />
            <KV k="Pulse" v={v.pulse} />
            <KV k="Temp" v={v.temperature || v.temp} />
            <KV k="SpO₂" v={v.spo2} />
            <KV k="Resp" v={v.respiratory_rate || v.resp} />
            <KV k="Weight" v={v.weight} />
            <KV k="Height" v={v.height} />
            <KV k="BMI" v={v.bmi} />
          </div>
        </section>
      )}

      {/* Subjective */}
      <Section
        title="Subjective"
        empty={!caseSheet.chief_complaint && !caseSheet.history_of_present_illness && !caseSheet.past_medical_history && !caseSheet.family_history && !caseSheet.social_history && Object.keys(ros).length === 0}
      >
        {caseSheet.chief_complaint && <><h3 className="cs-h3">Chief Complaint</h3><Para text={caseSheet.chief_complaint} /></>}
        {caseSheet.history_of_present_illness && <><h3 className="cs-h3">History of Present Illness</h3><Para text={caseSheet.history_of_present_illness} /></>}
        {caseSheet.past_medical_history && <><h3 className="cs-h3">Past Medical History</h3><Para text={caseSheet.past_medical_history} /></>}
        {caseSheet.family_history && <><h3 className="cs-h3">Family History</h3><Para text={caseSheet.family_history} /></>}
        {caseSheet.social_history && <><h3 className="cs-h3">Social History</h3><Para text={caseSheet.social_history} /></>}
        {Object.keys(ros).length > 0 && (
          <>
            <h3 className="cs-h3">Review of Systems</h3>
            <div className="cs-kv-grid">
              {Object.entries(ros).map(([k, val]) => (
                <KV key={k} k={k.replace(/_/g, ' ')} v={typeof val === 'object' ? mdToText(JSON.stringify(val)) : mdToText(String(val))} />
              ))}
            </div>
          </>
        )}
      </Section>

      {/* Objective */}
      <Section
        title="Objective"
        empty={!caseSheet.general_examination && !caseSheet.skin_examination && Object.keys(dermFindings).length === 0}
      >
        {caseSheet.general_examination && <><h3 className="cs-h3">General Examination</h3><Para text={caseSheet.general_examination} /></>}
        {caseSheet.skin_examination && <><h3 className="cs-h3">Skin Examination</h3><Para text={caseSheet.skin_examination} /></>}
        {Object.keys(dermFindings).length > 0 && (
          <>
            <h3 className="cs-h3">Dermatological Findings</h3>
            <div className="cs-kv-grid">
              {Object.entries(dermFindings).map(([k, val]) => (
                <KV key={k} k={k.replace(/_/g, ' ')} v={typeof val === 'object' ? mdToText(JSON.stringify(val)) : mdToText(String(val))} />
              ))}
            </div>
          </>
        )}
      </Section>

      {/* Assessment */}
      <Section
        title="Assessment"
        empty={!caseSheet.primary_diagnosis && (!caseSheet.differential_diagnoses?.length) && (!caseSheet.icd_codes?.length) && !caseSheet.severity_assessment}
      >
        {caseSheet.primary_diagnosis && (
          <div className="cs-dx-primary">
            <span className="cs-tag">Primary Dx</span>
            <span>{mdToText(caseSheet.primary_diagnosis)}</span>
          </div>
        )}
        {caseSheet.differential_diagnoses?.length > 0 && (
          <KV k="Differentials" v={caseSheet.differential_diagnoses.join(', ')} />
        )}
        {caseSheet.icd_codes?.length > 0 && <KV k="ICD-10" v={caseSheet.icd_codes.join(', ')} />}
        {caseSheet.severity_assessment && <KV k="Severity" v={mdToText(caseSheet.severity_assessment)} />}
      </Section>

      {/* Scoring */}
      {Object.keys(scoring).length > 0 && (
        <Section title="Scoring Instruments">
          <div className="cs-kv-grid">
            {Object.entries(scoring).map(([k, val]: [string, any]) => (
              <KV
                key={k}
                k={k.toUpperCase()}
                v={typeof val === 'object'
                  ? `${val.score ?? val.total ?? ''} ${val.interpretation ? `(${val.interpretation})` : ''}`.trim() || mdToText(JSON.stringify(val))
                  : mdToText(String(val))}
              />
            ))}
          </div>
        </Section>
      )}

      {/* Plan */}
      <Section
        title="Plan"
        empty={!caseSheet.treatment_plan && meds.length === 0 && procs.length === 0 && investigations.length === 0 && !caseSheet.patient_education && !caseSheet.follow_up_instructions && !caseSheet.follow_up_date}
      >
        {caseSheet.treatment_plan && <><h3 className="cs-h3">Treatment Plan</h3><Para text={caseSheet.treatment_plan} /></>}

        {meds.length > 0 && (
          <>
            <h3 className="cs-h3">Medications</h3>
            <table className="cs-table">
              <thead>
                <tr><th>Drug</th><th>Dose</th><th>Frequency</th><th>Timing</th><th>Duration</th><th>Notes</th></tr>
              </thead>
              <tbody>
                {meds.map((m, i) => (
                  <tr key={i}>
                    <td>{mdToText(m.name || m.drug || m.medication) || '—'}</td>
                    <td>{mdToText(m.dose || m.dosage || m.strength) || '—'}</td>
                    <td>{mdToText(m.frequency_label || m.frequency || m.freq) || '—'}</td>
                    <td>{mdToText(m.timing) || '—'}</td>
                    <td>{mdToText(m.duration) || '—'}</td>
                    <td>{mdToText(m.notes || m.instructions)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        {procs.length > 0 && (
          <>
            <h3 className="cs-h3">Procedures Planned</h3>
            <ul className="cs-ul">
              {procs.map((p, i) => (
                <li key={i}>{typeof p === 'string' ? mdToText(p) : mdToText(p.name || p.procedure || JSON.stringify(p))}</li>
              ))}
            </ul>
          </>
        )}

        {investigations.length > 0 && (
          <>
            <h3 className="cs-h3">Investigations Ordered</h3>
            <ul className="cs-ul">
              {investigations.map((p, i) => (
                <li key={i}>{typeof p === 'string' ? mdToText(p) : mdToText(p.name || p.test || JSON.stringify(p))}</li>
              ))}
            </ul>
          </>
        )}

        {caseSheet.patient_education && <><h3 className="cs-h3">Patient Education</h3><Para text={caseSheet.patient_education} /></>}
        {(caseSheet.follow_up_date || caseSheet.follow_up_instructions) && (
          <>
            <h3 className="cs-h3">Follow-up</h3>
            {caseSheet.follow_up_date && <KV k="Next Visit" v={fmtDate(caseSheet.follow_up_date)} />}
            {caseSheet.follow_up_instructions && <Para text={caseSheet.follow_up_instructions} />}
          </>
        )}
      </Section>

      {/* Prescription */}
      {prescription && (rxMeds.length > 0 || rxProcs.length > 0 || prescription.instructions) && (
        <Section title="Prescription">
          <div className="cs-rx-head">
            {prescription.prescription_number && <KV k="Rx No." v={prescription.prescription_number} />}
            {fmtDate(prescription.created_at) && <KV k="Issued" v={fmtDate(prescription.created_at)} />}
            {prescription.source_type && <KV k="Source" v={prescription.source_type} />}
          </div>
          {rxMeds.length > 0 && (
            <>
              <h3 className="cs-h3">Medications</h3>
              <table className="cs-table">
                <thead>
                  <tr><th>Drug</th><th>Strength</th><th>Dose</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr>
                </thead>
                <tbody>
                  {rxMeds.map((m: any, i: number) => (
                    <tr key={i}>
                      <td>{mdToText(m.name || m.drug) || '—'}</td>
                      <td>{mdToText(m.strength) || '—'}</td>
                      <td>{mdToText(m.dosage || m.dose) || '—'}</td>
                      <td>{mdToText(m.frequency_label || m.frequency) || '—'}</td>
                      <td>{mdToText(m.duration) || '—'}</td>
                      <td>{mdToText([m.timing, m.instructions].filter(Boolean).join(' · '))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {rxProcs.length > 0 && (
            <>
              <h3 className="cs-h3">Procedures</h3>
              <ul className="cs-ul">
                {rxProcs.map((p: any, i: number) => (
                  <li key={i}>
                    {mdToText(p.name || p.procedure)}
                    {p.frequency ? ` — ${mdToText(p.frequency)}` : ''}
                    {p.duration ? ` (${mdToText(p.duration)})` : ''}
                  </li>
                ))}
              </ul>
            </>
          )}
          {prescription.instructions && <><h3 className="cs-h3">Instructions</h3><Para text={prescription.instructions} /></>}
          {prescription.warnings && <><h3 className="cs-h3">Warnings</h3><Para text={prescription.warnings} /></>}
          {prescription.follow_up && <><h3 className="cs-h3">Follow-up</h3><Para text={prescription.follow_up} /></>}
        </Section>
      )}

      {/* BCA */}
      {bcaRows && bcaRows.length > 0 && (
        <Section title="Body Composition (BCA)">
          <table className="cs-table">
            <thead>
              <tr><th>Date</th><th>Weight</th><th>BMI</th><th>Body Fat %</th><th>Muscle</th><th>Visceral</th></tr>
            </thead>
            <tbody>
              {bcaRows.slice(0, 6).map((b: any) => (
                <tr key={b.id}>
                  <td>{fmtDate(b.reading_date || b.created_at)}</td>
                  <td>{b.weight_kg ?? '—'}</td>
                  <td>{b.bmi ?? '—'}</td>
                  <td>{b.body_fat_percent ?? '—'}</td>
                  <td>{b.muscle_mass_kg ?? '—'}</td>
                  <td>{b.visceral_fat ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {/* Lab Orders */}
      {Array.isArray(labOrders) && labOrders.length > 0 ? (
        <Section title="Lab Orders">
          <table className="cs-table">
            <thead>
              <tr><th>Date</th><th>Test</th><th>Category</th><th>Status</th><th>Result / Notes</th></tr>
            </thead>
            <tbody>
              {labOrders.map((o) => (
                <tr key={o.id}>
                  <td>{fmtDate(o.ordered_at) || '—'}</td>
                  <td>{mdToText(o.test_name) || o.order_number || '—'}</td>
                  <td>{mdToText(o.test_category) || '—'}</td>
                  <td style={{ textTransform: 'capitalize' }}>{(o.status || '').replace(/_/g, ' ') || '—'}</td>
                  <td>{mdToText(o.result_summary || o.clinical_notes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      ) : labCounts && labCounts.total > 0 ? (
        <Section title="Lab Orders">
          <KV k="Total" v={labCounts.total} />
          {labCounts.pending != null && <KV k="Pending" v={labCounts.pending} />}
          {labCounts.completed != null && <KV k="Completed" v={labCounts.completed} />}
        </Section>
      ) : null}

      {/* Counselling */}
      {caseSheet.counselling_content && (
        <Section title="Counselling">
          <CounsellingBlock content={caseSheet.counselling_content} />
        </Section>
      )}

      {/* AI Summary */}
      {(caseSheet.ai_diagnosis_summary || (caseSheet.ai_recommendations?.length)) && (
        <Section title="AI Clinical Summary">
          {caseSheet.ai_diagnosis_summary && <Para text={caseSheet.ai_diagnosis_summary} />}
          {caseSheet.ai_recommendations?.length > 0 && (
            <ul className="cs-ul">
              {caseSheet.ai_recommendations.map((r, i) => <li key={i}>{mdToText(r)}</li>)}
            </ul>
          )}
        </Section>
      )}

      {marked.length > 0 && (
        <section style={{ marginTop: 12, breakInside: 'avoid' }}>
          <h3 className="cs-h3">Body Diagram</h3>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            {markViews.map((vw) => (
              <div key={vw} style={{ width: vw === 'face' ? 140 : 110 }}>
                <HumanBodyFigure view={vw} marks={marked.filter((a) => a.body_region.startsWith(vw + ':')).map((a) => ({ id: a.id, x: Number(a.x_coordinate), y: Number(a.y_coordinate), color: a.color || '#ef4444' }))} />
              </div>
            ))}
            <ol className="cs-ul" style={{ flex: 1 }}>
              {marked.map((a) => <li key={a.id}>{areaLabel(a.body_region)} — {a.label}{a.severity ? ` (${a.severity})` : ''}{a.description ? `: ${a.description}` : ''}</li>)}
            </ol>
          </div>
        </section>
      )}

      {(caseSheet as any).special_remarks && (
        <section style={{ marginTop: 12 }}>
          <h3 className="cs-h3">Special Remarks</h3>
          <Para text={(caseSheet as any).special_remarks} />
        </section>
      )}

      {/* Footer */}
      <footer className="cs-footer">
        <div className="cs-sign-row">
          <div className="cs-sign-block">
            <div className="cs-sign-line" />
            <div className="cs-sign-label">Doctor Signature</div>
            {doctorName && <div className="cs-sign-name">{doctorName}</div>}
          </div>
          <div className="cs-generated">Generated on {new Date().toLocaleString()}</div>
        </div>
      </footer>
    </div>,
    document.body
  );
};
