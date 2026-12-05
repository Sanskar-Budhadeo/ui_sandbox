import { supabase } from '@/integrations/supabase/client';

// Analysis rows have no clinic column or FK: resolve ownership through scan sessions.
export async function loadClinicAnalysis(patientId: string, clinicId: string | null) {
  if (!clinicId) return [];
  const rows: Array<{ id: string; analysis_type: string; overall_health_score: number | null; created_at: string }> = [];
  for (let offset = 0; ; offset += 1000) {
    const { data: sessions, error } = await supabase.from('patient_scan_sessions')
      .select('id').eq('patient_id', patientId).eq('clinic_id', clinicId)
      .order('id').range(offset, offset + 999);
    if (error) throw error;
    for (let i = 0; i < (sessions || []).length; i += 100) {
      const ids = (sessions || []).slice(i, i + 100).map(s => s.id);
      const { data, error: analysisError } = await supabase.from('analysis_results')
        .select('id, analysis_type, overall_health_score, created_at')
        .eq('patient_id', patientId).in('session_id', ids)
        .order('created_at', { ascending: false }).limit(50);
      if (analysisError) throw analysisError;
      rows.push(...(data || []));
    }
    if ((sessions || []).length < 1000) break;
  }
  return rows.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50);
}