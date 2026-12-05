import { supabase } from '@/integrations/supabase/client';
import type { DoctorProfile } from '@/types/doctor';

export type LatestPatientAnalysis = {
  id: string;
  sessionId?: string;
  reportType: 'facial' | 'hair' | 'targeted_skin';
  prescriptionReportType: 'facial' | 'hair' | 'skin';
  createdAt: string;
  diagnosis: string;
  context: string;
};

export const resolveWorkflowDoctorId = (doctorProfile: DoctorProfile | null | undefined) => {
  if (!doctorProfile || doctorProfile.id?.startsWith('virtual-doctor-')) return undefined;
  return doctorProfile.user_id;
};

export async function fetchClinicDoctorId(clinicId?: string | null) {
  if (!clinicId) return undefined;
  const { data } = await supabase
    .from('doctor_profiles')
    .select('user_id')
    .eq('clinic_id', clinicId)
    .eq('is_verified', true)
    .limit(1)
    .maybeSingle();
  return (data as any)?.user_id as string | undefined;
}

export async function fetchLatestPatientAnalysis(patientId: string): Promise<LatestPatientAnalysis | null> {
  const [skin, facial, hair] = await Promise.all([
    (supabase as any).from('targeted_skin_analysis').select('id, session_id, created_at, diagnosis_name, primary_diagnosis, condition_type, severity, clinical_findings, recommended_treatments, analysis_data, icd10_code').eq('patient_id', patientId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    (supabase as any).from('comprehensive_facial_analysis').select('id, session_id, created_at, primary_diagnosis, overall_analysis, clinical_assessment, treatment_suggestions, recommendations').eq('patient_id', patientId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
    (supabase as any).from('comprehensive_hair_analysis').select('id, session_id, created_at, overall_analysis, clinical_rationale, diagnostic_confidence').eq('patient_id', patientId).order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ]);

  const rows = [
    skin.data && { row: skin.data, reportType: 'targeted_skin' as const, prescriptionReportType: 'skin' as const },
    facial.data && { row: facial.data, reportType: 'facial' as const, prescriptionReportType: 'facial' as const },
    hair.data && { row: hair.data, reportType: 'hair' as const, prescriptionReportType: 'hair' as const },
  ].filter(Boolean) as Array<{ row: any; reportType: LatestPatientAnalysis['reportType']; prescriptionReportType: LatestPatientAnalysis['prescriptionReportType'] }>;

  rows.sort((a, b) => new Date(b.row.created_at || 0).getTime() - new Date(a.row.created_at || 0).getTime());
  const latest = rows[0];
  if (!latest?.row?.id) return null;

  const r = latest.row;
  const ad = r.analysis_data || {};
  const pickStr = (v: any): string | undefined => {
    if (!v) return undefined;
    if (typeof v === 'string') return v.trim() || undefined;
    if (typeof v === 'object') {
      return (
        (typeof v.name === 'string' && v.name.trim()) ||
        (typeof v.diagnosis === 'string' && v.diagnosis.trim()) ||
        (typeof v.summary === 'string' && v.summary.trim()) ||
        undefined
      );
    }
    return undefined;
  };

  const diagnosis =
    pickStr(r.diagnosis_name) ||
    pickStr(r.primary_diagnosis) ||
    pickStr(ad.primary_diagnosis) ||
    pickStr(ad.diagnosis) ||
    pickStr(ad.overall_analysis) ||
    pickStr(r.condition_type) ||
    pickStr(r.overall_analysis) ||
    'AI scan findings available';

  return {
    id: r.id,
    sessionId: r.session_id || undefined,
    reportType: latest.reportType,
    prescriptionReportType: latest.prescriptionReportType,
    createdAt: r.created_at,
    diagnosis: String(diagnosis),
    context: JSON.stringify(r),
  };
}
