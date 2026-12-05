// Keep in sync with supabase/functions/ai-patient-summary/template.ts
export const AI_SUMMARY_SECTIONS = [
  { key: 'demographics', label: 'Demographics & Patient Profile', hint: 'Name, gender, age, DOB, phone, blood group, skin & hair type.' },
  { key: 'allergies', label: 'Allergies & Medical Conditions', hint: 'All known allergies and documented medical conditions.' },
  { key: 'history', label: 'Chief Complaints & Clinical History', hint: 'Complaints, symptoms, history of present illness and findings from consultation notes and case sheets.' },
  { key: 'diagnoses', label: 'Diagnoses & Treatment Plans', hint: 'Primary/differential diagnoses, planned procedures and treatment protocols.' },
  { key: 'medications', label: 'Active Medications & Prescriptions', hint: 'Names, doses and schedules of prescribed medicines.' },
  { key: 'procedures', label: 'Procedures & Visits', hint: 'Completed, in-progress and scheduled procedure sessions with session counts and attendance.' },
  { key: 'progress', label: 'Treatment Progress', hint: 'How the patient is responding to treatment over time: improvement scores, key changes and trend from progress reports and session counts.' },
  { key: 'ai_reports', label: 'AI Reports & Scans', hint: 'Results of AI skin/hair/face analyses and scan sessions: health scores, main findings, change between scans.' },
  { key: 'labs', label: 'Lab Tests & Investigations', hint: 'Lab tests ordered, their status, results with units and normal ranges; flag abnormal values.' },
  { key: 'vitals', label: 'Vitals & Objective Diagnostics', hint: 'Latest vital signs (BP, pulse, temperature, BMI).' },
] as const;

export type AiSummarySectionKey = (typeof AI_SUMMARY_SECTIONS)[number]['key'];
export interface AiSummaryTemplate {
  sections: AiSummarySectionKey[];
  labels?: Partial<Record<AiSummarySectionKey, string>>;
  instructions?: string;
}

export const DEFAULT_AI_SUMMARY_TEMPLATE: AiSummaryTemplate = {
  sections: AI_SUMMARY_SECTIONS.map((s) => s.key),
  labels: {},
  instructions: '',
};

export function resolveAiSummaryTemplate(raw: any): AiSummaryTemplate {
  const valid = new Set<string>(AI_SUMMARY_SECTIONS.map((s) => s.key));
  const sections = Array.isArray(raw?.sections) ? raw.sections.filter((k: string) => valid.has(k)) : [];
  if (!sections.length) return { ...DEFAULT_AI_SUMMARY_TEMPLATE };
  return {
    sections,
    labels: raw?.labels && typeof raw.labels === 'object' ? raw.labels : {},
    instructions: typeof raw?.instructions === 'string' ? raw.instructions.slice(0, 1000) : '',
  };
}
