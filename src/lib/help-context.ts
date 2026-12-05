// Maps the current route to a User Guide chapter + section anchor so the
// Help button can deep-link into the right part of the manual.

export type HelpPortal = 'doctor' | 'staff' | 'clinic_admin' | 'admin';

export interface HelpTarget {
  portal: HelpPortal;
  /** Guide chapter id (matches UserGuideContent chapter ids). */
  chapter: string;
  /** Guide section title (used to build the slug anchor). Optional. */
  section?: string;
}

export const slugify = (input: string): string =>
  input
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const sectionElId = (title: string): string => `section-${slugify(title)}`;

/** Ordered pattern → target list. First match wins. */
const RULES: Array<{ test: RegExp; target: HelpTarget }> = [
  // --- Doctor portal ---
  { test: /^\/doctor\/dermasheet|^\/doctor\/session|^\/doctor\/report/, target: { portal: 'doctor', chapter: 'doctor', section: 'Sessions & Records' } },
  { test: /^\/doctor\/patient/, target: { portal: 'doctor', chapter: 'doctor', section: 'Patients' } },
  { test: /^\/doctor\/(calendar|appointments|bookings)/, target: { portal: 'doctor', chapter: 'doctor', section: 'Appointments' } },
  { test: /^\/doctor\/(analytics|ai)/, target: { portal: 'doctor', chapter: 'doctor', section: 'Analytics & AI' } },
  { test: /^\/doctor\/kiosk/, target: { portal: 'doctor', chapter: 'doctor', section: 'Kiosk Mode' } },
  { test: /^\/doctor\/settings/, target: { portal: 'doctor', chapter: 'doctor', section: 'Settings' } },
  { test: /^\/doctor/, target: { portal: 'doctor', chapter: 'doctor', section: 'Dashboard' } },

  // --- Staff portal ---
  { test: /^\/staff\/(calendar|appointments)/, target: { portal: 'staff', chapter: 'staff', section: 'Appointments & Queue' } },
  { test: /^\/staff\/(front-desk|quick-register|support)/, target: { portal: 'staff', chapter: 'staff', section: 'Appointments & Queue' } },
  { test: /^\/staff\/(billing|wallet)/, target: { portal: 'staff', chapter: 'staff', section: 'Billing & Finance' } },
  { test: /^\/staff\/(pharmacy|inventory)/, target: { portal: 'staff', chapter: 'staff', section: 'Inventory & Pharmacy' } },
  { test: /^\/staff\/(lab|nurse|paramedic)/, target: { portal: 'staff', chapter: 'staff', section: 'Patients & Clinical' } },
  { test: /^\/staff\/marketing/, target: { portal: 'staff', chapter: 'staff', section: 'Marketing & Outreach' } },
  { test: /^\/staff\/tasks/, target: { portal: 'staff', chapter: 'staff', section: 'HR & People' } },
  { test: /^\/staff\/branch-admin/, target: { portal: 'staff', chapter: 'staff', section: 'Settings' } },
  { test: /^\/staff/, target: { portal: 'staff', chapter: 'staff' } },

  // --- Clinic admin portal ---
  { test: /^\/clinic-admin\/(billing|invoices|finance|expenses)/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Billing & Finance' } },
  { test: /^\/clinic-admin\/(inventory|pharmacy|purchase|grn|vendors)/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Inventory & Pharmacy' } },
  { test: /^\/clinic-admin\/(hr|staff|payroll|attendance|roster)/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'HR & People' } },
  { test: /^\/clinic-admin\/marketing/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Marketing & Outreach' } },
  { test: /^\/clinic-admin\/(loyalty|packages|memberships|promotions)/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Programs & Loyalty' } },
  { test: /^\/clinic-admin\/(reports|analytics|mis)/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Reports & Analytics' } },
  { test: /^\/clinic-admin\/ai/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'AI & Insights' } },
  { test: /^\/clinic-admin\/(equipment|resources|kiosk-devices)/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Resources & Equipment' } },
  { test: /^\/clinic-admin\/(patients|procedures|clinical)/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Patients & Clinical' } },
  { test: /^\/clinic-admin\/(calendar|appointments|queue)/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Appointments & Queue' } },
  { test: /^\/clinic-admin\/settings/, target: { portal: 'clinic_admin', chapter: 'clinic_admin', section: 'Settings' } },
  { test: /^\/clinic-admin/, target: { portal: 'clinic_admin', chapter: 'clinic_admin' } },
];

export function getHelpTarget(pathname: string): HelpTarget {
  for (const rule of RULES) {
    if (rule.test.test(pathname)) return rule.target;
  }
  return { portal: 'admin', chapter: 'overview' };
}

export function getHelpUrl(pathname: string): string {
  const t = getHelpTarget(pathname);
  const base =
    t.portal === 'doctor' ? '/doctor/user-guide'
    : t.portal === 'staff' ? '/staff/user-guide'
    : t.portal === 'clinic_admin' ? '/clinic-admin/user-guide'
    : '/doctor/user-guide';
  const params = new URLSearchParams();
  params.set('chapter', t.chapter);
  if (t.section) params.set('section', slugify(t.section));
  return `${base}?${params.toString()}`;
}
