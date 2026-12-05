export const SETTINGS_GROUPS = [
  { id: 'clinic', label: 'Clinic & Team', sections: [['profile', 'Profile & Logo'], ['branches', 'Branches'], ['doctors', 'Doctors'], ['fees', 'Doctor Fees'], ['staff', 'Staff'], ['rooms', 'Rooms & Equipment'], ['kiosks', 'Kiosks'], ['letterhead', 'Letterhead']] },
  { id: 'scheduling', label: 'Scheduling', sections: [['hours', 'Business Hours'], ['booking', 'Online Booking'], ['limits', 'Booking & Queue Limits'], ['types', 'Appointment Types'], ['statuses', 'Status Colors'], ['workflows', 'Visit Workflows'], ['payment-timing', 'Procedure Payment'], ['defaults', 'Booking Defaults']] },
  { id: 'billing', label: 'Billing & Tax', sections: [['invoice', 'Invoice Settings'], ['tax', 'Tax & HSN'], ['pricing', 'Pricing & Defaults'], ['pharmacy-billing', 'Pharmacy Billing & GSTIN'], ['series', 'Number Series'], ['coupons', 'Coupons'], ['wallet', 'Wallet'], ['pos', 'POS Rules'], ['cash', 'Opening Cash'], ['accounts', 'Accounts'], ['expenses', 'Expenses']] },
  { id: 'comms', label: 'WhatsApp & Comms', sections: [['whatsapp', 'WhatsApp Setup'], ['templates', 'Templates'], ['chats', 'Live Chats'], ['sms', 'SMS Setup'], ['preferences', 'Patient Alerts'], ['reminders', 'Automated Reminders'], ['care', 'Follow-ups & Feedback'], ['stock-alerts', 'Stock & Expiry Alerts'], ['reports', 'Report Delivery'], ['voice', 'Voice Scribe'], ['logs', 'Delivery Logs']] },
  { id: 'templates', label: 'Templates & Docs', sections: [['prescription', 'Prescription Format'], ['diagnosis-rx', 'Diagnosis Rx Templates'], ['intake', 'Intake Forms'], ['patient-details', 'Patient Details Form'], ['consent', 'Consent Forms'], ['package-consent', 'Package Consents'], ['questionnaire', 'Questionnaires'], ['watermark', 'Document Watermark'], ['bulk', 'Bulk Import'], ['mapping', 'Procedure Mapping'], ['sections', 'DermaSheet Sections'], ['patient-id', 'Patient ID Format'], ['compliance', 'Compliance Docs']] },
  { id: 'access', label: 'Security & Access', sections: [['portals', 'Portal Access'], ['roles', 'Roles & Matrix'], ['password', 'Change Password'], ['logins', 'Login History']] },
  { id: 'system', label: 'System & Data', sections: [['integrations', 'Integrations'], ['llm-documents', 'AI Knowledge Documents'], ['storage', 'Data & Storage'], ['language', 'Language'], ['audit', 'Audit Trail'], ['inventory', 'Inventory Defaults'], ['masters', 'Services & Lists'], ['scans', 'Scan Tools']] },
] as const;

const LEGACY: Record<string, [string, string]> = {
  general: ['clinic', 'profile'], hours: ['scheduling', 'hours'], 'business-hours': ['scheduling', 'hours'], 'online-booking': ['scheduling', 'booking'],
  invoice: ['billing', 'invoice'], 'invoice-settings': ['billing', 'invoice'], 'billing-masters': ['billing', 'series'],
  'pharmacy-billing': ['billing', 'pharmacy-billing'], 'pharmacy-gstin': ['billing', 'pharmacy-billing'],
  prescription: ['templates', 'prescription'], 'prescription-template': ['templates', 'prescription'], letterhead: ['clinic', 'letterhead'],
  'doc-templates': ['templates', 'intake'], 'document-templates': ['templates', 'intake'], 'consent-forms': ['templates', 'consent'], questionnaires: ['templates', 'questionnaire'],
  'patient-id': ['templates', 'patient-id'], 'patient-id-format': ['templates', 'patient-id'], 'patient-code': ['templates', 'patient-id'],
  watermark: ['templates', 'watermark'], 'document-watermark': ['templates', 'watermark'], 'print-config': ['templates', 'watermark'], 'document-print': ['templates', 'watermark'],
  whatsapp: ['comms', 'whatsapp'], 'wa-templates': ['comms', 'templates'], 'wa-chats': ['comms', 'chats'], sms: ['comms', 'sms'], reminders: ['comms', 'reminders'], 'automated-reminders': ['comms', 'reminders'], alerts: ['comms', 'stock-alerts'], voice: ['comms', 'voice'],
  reports: ['comms', 'reports'], 'auto-send': ['comms', 'reports'], 'report-delivery': ['comms', 'reports'], 'auto-send-reports': ['comms', 'reports'],
  'portal-access': ['access', 'portals'], 'access-management': ['access', 'roles'], security: ['access', 'portals'],
  compliance: ['templates', 'compliance'], documents: ['templates', 'compliance'], dpdpa: ['templates', 'compliance'], audit: ['system', 'audit'], 'audit-logs': ['system', 'audit'],
  integrations: ['system', 'integrations'], advanced: ['system', 'inventory'], other: ['system', 'masters'], 'data-storage': ['system', 'storage'], tools: ['system', 'scans'],
};

export function resolveSettingsLocation(params: URLSearchParams) {
  const tab = params.get('tab') || 'clinic';
  let [groupId, fallback] = LEGACY[tab] || [tab, ''];
  if (!LEGACY[tab] && !SETTINGS_GROUPS.some(g => g.id === groupId)) {
    const owner = SETTINGS_GROUPS.find(g => g.sections.some(s => s[0] === tab));
    if (owner) [groupId, fallback] = [owner.id, tab];
  }
  if (tab === 'general') {
    const section = params.get('section');
    if (section === 'facilities') [groupId, fallback] = ['clinic', 'branches'];
    if (section === 'defaults') [groupId, fallback] = ['scheduling', 'defaults'];
    if (section === 'calendar') [groupId, fallback] = ['scheduling', 'statuses'];
  }
  const group = SETTINGS_GROUPS.find(g => g.id === groupId) || SETTINGS_GROUPS[0];
  const requested = params.get('sub') || fallback;
  const section = group.sections.find(s => s[0] === requested) || group.sections[0];
  return { group, section: section[0] };
}
