import { describe, it, expect } from 'vitest';
import { fillConsentText, isKnownConsentPlaceholder } from './fillConsentText';

describe('fillConsentText (KAN-89)', () => {
  it.each([false, true])('fills persisted sections including JSON encoded content (%s)', (encoded) => {
    const stored = { sections: [{ title: 'Consent for {{patient_name}}', content: '[Clinic Name] — <doctor_name> — {{procedure_name}}' }] };
    expect(fillConsentText(encoded ? JSON.stringify(stored) : stored, {
      patient_name: 'QA Patient', clinic_name: 'QA Clinic', doctor_name: 'QA Doctor', procedure_name: 'QA Procedure',
    })).toBe('Consent for QA Patient\nQA Clinic — QA Doctor — QA Procedure');
  });

  it('fills patient, clinic, doctor and procedure placeholders', () => {
    const out = fillConsentText('<p>I, {{patient_name}}, consent to {{procedure_name}} by Dr. [Doctor Name] at {{clinic_name}}.</p>', {
      patient_name: 'Patient One', procedure_name: 'Chemical Peel', doctor_name: 'Maya Patel', clinic_name: 'Aurora Clinic',
    });
    expect(out).toBe('I, Patient One, consent to Chemical Peel by Dr. Maya Patel at Aurora Clinic.');
  });

  it('fills clinic and doctor variations like [Facility], [Treating Physician], [Patient Name]', () => {
    const template = `Informed Consent for Laser Hair Reduction - Full Arms
Patient & Procedure Details
Date: [Date]
Patient Name: [Patient Name]
Treating Physician: [Doctor Name]
Facility: [Clinic Name]
Procedure: [Procedure Name]`;

    const out = fillConsentText(template, {
      patient_name: 'Patient Three',
      doctor_name: 'Dr. Monika S.',
      clinic_name: 'Medikno Clinical Care',
      procedure_name: 'Laser Hair Reduction - Full Arms',
      date: '06 Nov 2026',
    });

    expect(out).toContain('Patient Name: Patient Three');
    expect(out).toContain('Treating Physician: Dr. Monika S.');
    expect(out).toContain('Facility: Medikno Clinical Care');
    expect(out).toContain('Procedure: Laser Hair Reduction - Full Arms');
    expect(out).toContain('Date: 06 Nov 2026');
  });

  it('resolves [Treating Physician] and [Facility] aliases directly', () => {
    const template = 'Physician: [Treating Physician], Clinic: [Facility], Patient: [Patient\'s Name]';
    const out = fillConsentText(template, {
      patient_name: 'Patient Three',
      doctor_name: 'Dr. Clark K.',
      clinic_name: 'Main Clinic',
    });
    expect(out).toBe('Physician: Dr. Clark K., Clinic: Main Clinic, Patient: Patient Three');
  });

  it('never shows raw code tags or unknown placeholders', () => {
    const out = fillConsentText('```html\n<div>ID: {{patient_code}} {{unknown_thing}}</div>\n```', {});
    expect(out).not.toMatch(/\{\{|\}\}|<|```/);
  });

  it('resolves alternate placeholder syntax in stored JSON text', () => {
    expect(fillConsentText({ text: '<p>[PATIENT_NAME] {clinic_name} <doctor_name> {{procedure_name}}</p>' }, {
      patient_name: 'Patient One', clinic_name: 'Aurora Clinic', doctor_name: 'Maya Patel', procedure_name: 'Chemical Peel',
    })).toBe('Patient One Aurora Clinic Maya Patel Chemical Peel');
  });

  it('preserves non-placeholder bracketed text like [Yes / No]', () => {
    const out = fillConsentText('Did you understand? [Yes / No] [Optional]', {
      patient_name: 'Patient Three',
    });
    expect(out).toBe('Did you understand? [Yes / No] [Optional]');
  });

  it('identifies known consent placeholders correctly', () => {
    expect(isKnownConsentPlaceholder('patient_name')).toBe(true);
    expect(isKnownConsentPlaceholder('treating physician')).toBe(true);
    expect(isKnownConsentPlaceholder('Facility')).toBe(true);
    expect(isKnownConsentPlaceholder('completely_unknown_token')).toBe(false);
  });
});
