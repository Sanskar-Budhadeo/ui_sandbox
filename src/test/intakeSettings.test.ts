import { describe, expect, it } from 'vitest';
import { intakeSettings, validateIntakeSignature, intakeMatchesAppointment } from '../../supabase/functions/_shared/intake-settings';
describe('clinic opt-in intake rules', () => {
  it('keeps WhatsApp off unless the clinic explicitly enables it', () => {
    expect(intakeSettings(null).intake_whatsapp_enabled).toBe(false);
    expect(intakeSettings({ intake_whatsapp_enabled: false }).intake_whatsapp_enabled).toBe(false);
    expect(intakeSettings({ intake_whatsapp_enabled: true }).intake_whatsapp_enabled).toBe(true);
    expect(intakeSettings({ intake_whatsapp_enabled: 'yes' }).intake_whatsapp_enabled).toBe(false);
  });
  it('generates summaries only when enabled', () => {
    expect(intakeSettings({}).intake_ai_summary_enabled).toBe(false);
    expect(intakeSettings({ intake_ai_summary_enabled: true }).intake_ai_summary_enabled).toBe(true);
  });
  it('requires a patient signature only when enabled', () => {
    expect(validateIntakeSignature(false, null)).toBe(true);
    expect(validateIntakeSignature(true, null)).toBe(false);
    expect(validateIntakeSignature(true, 'data:image/png;base64,' + 'a'.repeat(200))).toBe(true);
  });
  it('sends completed summaries only with explicit clinic opt-in', () => {
    expect(intakeSettings({}).intake_summary_whatsapp_enabled).toBe(false);
    expect(intakeSettings({ intake_summary_whatsapp_enabled: true }).intake_summary_whatsapp_enabled).toBe(true);
  });
  it('requires the exact appointment, patient and clinic together', () => {
    const intake = { appointment_id: 'visit-1', patient_id: 'patient-1', clinic_id: 'clinic-1' };
    const appointment = { id: 'visit-1', patient_id: 'patient-1', clinic_id: 'clinic-1' };
    expect(intakeMatchesAppointment(intake, appointment)).toBe(true);
    expect(intakeMatchesAppointment(intake, { ...appointment, id: 'visit-2' })).toBe(false);
    expect(intakeMatchesAppointment(intake, { ...appointment, patient_id: 'patient-2' })).toBe(false);
    expect(intakeMatchesAppointment(intake, { ...appointment, clinic_id: 'clinic-2' })).toBe(false);
  });
});