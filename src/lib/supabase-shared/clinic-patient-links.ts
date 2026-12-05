export type PatientLinks = {
  google_map?: string;
  google_review?: string;
  instagram?: string;
  website?: string;
  facebook?: string;
};

export const PATIENT_LINK_FIELDS: Array<[keyof PatientLinks, string]> = [
  ['google_map', 'Google Maps'],
  ['google_review', 'Google Reviews'],
  ['instagram', 'Instagram'],
  ['website', 'Website'],
  ['facebook', 'Facebook'],
];

export function validPatientUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /^https?:\/\/.+/i.test(url.trim());
}

export function resolvePatientLinks(branch?: any, clinic?: any, fallback?: any): PatientLinks {
  const b = (branch?.patient_links && typeof branch.patient_links === 'object') ? branch.patient_links : {};
  const c = (clinic?.patient_links && typeof clinic.patient_links === 'object') ? clinic.patient_links : {};
  const f = (fallback && typeof fallback === 'object') ? fallback : {};
  return {
    google_map: b.google_map || branch?.google_maps_url || c.google_map || clinic?.google_maps_url || f.google_map || '',
    google_review: b.google_review || c.google_review || f.google_review || '',
    instagram: b.instagram || c.instagram || f.instagram || '',
    website: b.website || c.website || f.website || '',
    facebook: b.facebook || c.facebook || f.facebook || '',
  };
}

export function botPatientLinks(row?: any, clinic?: any): PatientLinks {
  const rec = (row?.receptionist_config?.patient_links && typeof row.receptionist_config.patient_links === 'object')
    ? row.receptionist_config.patient_links
    : (row?.receptionist?.patient_links && typeof row.receptionist.patient_links === 'object')
      ? row.receptionist.patient_links
      : null;
  return resolvePatientLinks(rec ? { patient_links: rec } : row, clinic);
}
