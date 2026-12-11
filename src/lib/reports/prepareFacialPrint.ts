import { cloneElement, type ReactElement } from 'react';
import { FacialReportPrint } from '@/components/reports/facial/FacialReportPrint';
import { resolveReportPatient } from './resolveReportPatient';
import { isDummyDoctorReportId } from '@/doctor/data/dummyDoctorReports';

/** Resolve patient details before either static printing or canvas capture. */
export async function prepareFacialPrint(element: ReactElement, clinicId?: string | null) {
  if (element.type !== FacialReportPrint) return element;
  const props = element.props as { data?: any; clinicId?: string | null };
  if (isDummyDoctorReportId(props.data?.id)) {
    return element;
  }
  const patient = await resolveReportPatient({ ...props.data, clinic_id: clinicId ?? props.clinicId ?? props.data?.clinic_id });
  return cloneElement(element, { patientDisplayId: patient.patientId, patientAge: patient.patientAge });
}