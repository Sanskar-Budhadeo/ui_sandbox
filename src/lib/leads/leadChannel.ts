export const LEAD_CHANNELS = [
  { key: 'practo', label: 'Practo' },
  { key: 'google', label: 'Google' },
  { key: 'facebook', label: 'Facebook' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'website', label: 'Website' },
  { key: 'enquiry_form', label: 'Enquiry form' },
  { key: 'walk_in', label: 'Walk-in' },
  { key: 'other', label: 'Other' },
];

/** Maps an enquiry row to the channel shown in Leads Manager. */
export function leadChannel(l: { source?: string | null; utm_source?: string | null; form_template_id?: string | null }): string {
  const s = `${l.source ?? ''} ${l.utm_source ?? ''}`.toLowerCase();
  if (s.includes('practo')) return 'practo';
  if (s.includes('google') || s.includes('gmb')) return 'google';
  if (s.includes('insta') || s.includes('ig')) return 'instagram';
  if (s.includes('facebook') || s.includes('fb') || s.includes('meta')) return 'facebook';
  if (s.includes('whatsapp') || s.includes('wa_bot')) return 'whatsapp';
  if (s.includes('website') || s.includes('web')) return 'website';
  if (l.form_template_id || s.includes('qr') || s.includes('form') || s.includes('enquiry')) return 'enquiry_form';
  if (!l.source || s.includes('walk')) return 'walk_in';
  return 'other';
}
