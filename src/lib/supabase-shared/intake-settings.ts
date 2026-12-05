export const INTAKE_SETTING_KEYS = [
  'intake_whatsapp_enabled',
  'intake_ai_summary_enabled',
  'intake_signature_required',
  'intake_summary_whatsapp_enabled',
  'profile_completion_whatsapp_enabled',
] as const;

export type IntakeSettingKey = typeof INTAKE_SETTING_KEYS[number];

export function intakeSettings(settings: any): Record<IntakeSettingKey, boolean> {
  const src = settings && typeof settings === 'object' ? settings : {};
  return {
    intake_whatsapp_enabled: Boolean(src.intake_whatsapp_enabled),
    intake_ai_summary_enabled: Boolean(src.intake_ai_summary_enabled),
    intake_signature_required: Boolean(src.intake_signature_required),
    intake_summary_whatsapp_enabled: Boolean(src.intake_summary_whatsapp_enabled),
    profile_completion_whatsapp_enabled: Boolean(src.profile_completion_whatsapp_enabled),
  };
}
