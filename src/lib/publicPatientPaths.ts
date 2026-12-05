import { matchPath } from 'react-router-dom';

/** Token/identifier validation belongs to the public form service, not portal login. */
export const PUBLIC_PATIENT_PATHS = [
  '/questionnaire/:token',
  '/complete-profile/:token',
  '/enquiry/:templateId',
  '/register/:branchId',
  '/consent-sign/:patientId/:templateId/:bookingId',
  '/n/:patientId/:templateId/:bookingId',
  '/care/:token',
  '/package-consent/:token',
] as const;

export function isPublicPatientPath(pathname: string): boolean {
  return PUBLIC_PATIENT_PATHS.some(path => matchPath({ path, end: true }, pathname) !== null);
}