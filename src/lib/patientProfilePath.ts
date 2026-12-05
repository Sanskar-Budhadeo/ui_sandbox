/**
 * Base path of the patient profile for the portal the user is currently in.
 * There is no portal-less `/patient/:id` page, so every profile link must use this.
 */
export function patientProfileBase(pathname: string = typeof window !== 'undefined' ? window.location.pathname : ''): string {
  if (pathname.startsWith('/clinic-admin')) return '/clinic-admin/patient-profile';
  if (pathname.startsWith('/staff')) return '/staff/patient-profile';
  return '/doctor/patient';
}

/** Case sheets stay inside the same guarded portal as the originating profile. */
export function patientCaseSheetBase(pathname: string): string {
  if (pathname.startsWith('/clinic-admin')) return '/clinic-admin/case-sheet';
  if (pathname.startsWith('/staff')) return '/staff/case-sheet';
  return '/doctor/case-sheet';
}
