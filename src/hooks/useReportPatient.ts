import { useEffect, useState } from 'react';
import { resolveReportPatient } from '@/lib/reports/resolveReportPatient';

export function useReportPatient(analysis: any) {
  const [patient, setPatient] = useState<{ patientId: string | null; patientAge: number | null }>({ patientId: null, patientAge: null });
  useEffect(() => {
    let active = true;
    setPatient({ patientId: null, patientAge: null });
    resolveReportPatient(analysis).then(value => { if (active) setPatient(value); }).catch(() => {});
    return () => { active = false; };
  }, [analysis?.patient_id, analysis?.clinic_id, analysis?.session_id, analysis?.created_at]);
  return patient;
}