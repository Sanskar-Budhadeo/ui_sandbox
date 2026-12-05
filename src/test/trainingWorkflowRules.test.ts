import { describe, it, expect } from 'vitest';
import { resolveTrainingWorkflowSettings } from '@/hooks/useTrainingWorkflowSettings';
import { findMappedDiagnosisTemplate } from '@/lib/clinical/diagnosisTemplate';
import { consultationOnly, istAppointmentLabel, absenceMessage } from '../../supabase/functions/schedule-patient-notification/rules';
import { resolveAbsenceFacts } from '../../supabase/functions/_shared/doctor-absence';

describe('Training workflow rules', () => {
  it('maps absence facts only to the matching clinic doctor and date', () => {
    expect(resolveAbsenceFacts([{ staff_id: 'profile', exception_date: '2026-11-24' }], [{ id: 'profile', user_id: 'user', name: 'Dr Patel' }])).toEqual([{ doctor: 'Dr Patel', date: '2026-11-24' }]);
    expect(resolveAbsenceFacts([{ staff_id: 'outside', exception_date: '2026-11-24' }], [{ id: 'profile', user_id: 'user', name: 'Dr Patel' }])).toEqual([]);
  });
  it('honours clinic reschedule opt-out', () => {
    expect(resolveTrainingWorkflowSettings({ notify_patient_on_reschedule: false }).notify_patient_on_reschedule).toBe(false);
  });
  it('honours clinic prescription auto-fill opt-out', () => {
    expect(resolveTrainingWorkflowSettings({ auto_populate_rx_template_on_diagnosis: false }).auto_populate_rx_template_on_diagnosis).toBe(false);
  });
  it('requires opt-in for automated doctor-unavailability replies', () => {
    expect(resolveTrainingWorkflowSettings({}).doctor_unavailability_auto_reply).toBe(false);
    expect(resolveTrainingWorkflowSettings({ doctor_unavailability_auto_reply: true }).doctor_unavailability_auto_reply).toBe(true);
  });
  it('uses only an explicit unique diagnosis mapping, never a fuzzy drug match', () => {
    const acne = { is_default_for_condition: true, default_condition_name: 'Acne vulgaris' };
    expect(findMappedDiagnosisTemplate([acne], 'acne vulgaris')).toBe(acne);
    expect(findMappedDiagnosisTemplate([acne], 'Acne scars')).toBeUndefined();
    expect(findMappedDiagnosisTemplate([acne, { ...acne }], 'Acne vulgaris')).toBeUndefined();
  });
  it('notifies consultations without cancelling procedures or medicine pickup', () => {
    expect(consultationOnly('Consultation', [])).toBe(true);
    expect(consultationOnly('Laser', ['procedure'])).toBe(false);
    expect(consultationOnly('Medicine pickup', ['medicine'])).toBe(false);
  });
  it('formats 12:30 UTC as 6:00 PM IST including the correct local day', () => {
    expect(istAppointmentLabel('2026-11-23T12:30:00Z')).toMatch(/6:00\s*pm IST/i);
    expect(istAppointmentLabel('2026-11-23T20:00:00Z')).toContain('24 Nov 2026');
  });
  it('fills doctor and date from verified absence facts', () => {
    expect(absenceMessage('{doctor} is unavailable on {date}', 'Dr Jennifer', '2026-11-24')).toBe('Dr Jennifer is unavailable on 2026-11-24');
  });
});