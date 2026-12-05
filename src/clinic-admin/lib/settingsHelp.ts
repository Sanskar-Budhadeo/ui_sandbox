export const GROUP_HELP: Record<string, string> = {
  clinic: 'Your clinic profile, branches, doctors, staff, rooms and kiosks. Changes here affect every portal.',
  scheduling: 'Opening hours, online booking, appointment types and calendar colors used by the front desk and doctors.',
  billing: 'Invoice format, GST/tax, pricing, numbering, coupons, wallet and cash rules used at billing counters.',
  comms: 'WhatsApp, SMS, reminders, follow-ups and alerts sent to patients and staff.',
  templates: 'Prescription layout, diagnosis templates, intake and consent forms, and patient ID formats.',
  access: 'Who can open which portal, role permissions, password and login history.',
  system: 'Integrations, storage, language, audit trail, inventory defaults and master lists.',
};

export const SECTION_HELP: Record<string, string> = {
  'clinic/branches': 'Each branch keeps its own GST/tax details. Rooms can be shared across branches.',
  'clinic/fees': 'Default consultation fees per doctor, used when booking and billing.',
  'scheduling/hours': 'Bookings outside these hours are blocked on calendars and online booking.',
  'scheduling/statuses': 'Colors shown on appointment cards in every calendar.',
  'billing/tax': 'GST is split 50/50 into CGST and SGST. Use No-GST mode for exempt clinics or branches.',
  'billing/series': 'Invoice and receipt numbering. Changing it affects only new bills.',
  'comms/whatsapp': 'Connect your WhatsApp number so reminders and reports can be sent automatically.',
  'templates/diagnosis-rx': 'Save prescriptions per diagnosis so doctors can apply them in one click.',
  'templates/watermark': 'Configure background watermarks (logo or custom text) across clinical documentation, prescriptions, invoices, and reports.',
  'templates/patient-id': 'Format of patient IDs. Existing IDs are not changed.',
  'access/roles': 'Choose what each role can see and do. Hidden actions are also blocked on the server.',
};
