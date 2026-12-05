/** Account placeholders are identity keys, not patient contact addresses. */
export function patientContactEmail(value?: string | null): string {
  const email = value?.trim() ?? '';
  if (!email) return '';
  const normalized = email.toLowerCase();
  if (normalized.endsWith('@patients.sandbox.local')) return '';
  if (normalized.endsWith('@medikno-temp.local') || normalized.endsWith('.local')) return '';
  // Phone-OTP consumer placeholders.
  if (/@(phone|otp)\.sandbox\.local$/.test(normalized)) return '';
  // Legacy invite-patient generated a name/doctor prefix plus a six-digit stamp.
  if (/^[a-z]+\d{6}@sandbox\.local$/.test(normalized)) return '';
  return email;
}