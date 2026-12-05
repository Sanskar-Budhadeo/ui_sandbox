export interface CommonConsentRecord {
  template_id: string;
  consent_status: string;
  signature_data?: string | null;
  provider_signature_data?: string | null;
  signature_timestamp?: string | null;
  expires_at?: string | null;
  withdrawn_at?: string | null;
  revoked_at?: string | null;
}
export function reusableCommonConsent(record: CommonConsentRecord, templateId: string, days: number, now = Date.now()): boolean {
  return record.template_id === templateId && record.consent_status === 'signed' &&
    !!record.signature_data?.trim() && !!record.provider_signature_data?.trim() &&
    !record.withdrawn_at && !record.revoked_at &&
    !!record.expires_at && Date.parse(record.expires_at) > now &&
    !!record.signature_timestamp && Date.parse(record.signature_timestamp) + days * 86400000 > now;
}