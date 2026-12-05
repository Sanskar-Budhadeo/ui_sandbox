import { describe, it, expect } from 'vitest';
import {
  MEDICAL_WHISPER_PROMPT,
  MEDICAL_CORRECTION_SYSTEM_PROMPT,
  buildMedicalCorrectionPrompt,
} from '../../supabase/functions/transcribe-audio/medicalTerms';

describe('Scribe medical terminology priming & correction', () => {
  it('primes Whisper with advanced dermatology and pharmacology terms', () => {
    expect(MEDICAL_WHISPER_PROMPT).toContain('isotretinoin');
    expect(MEDICAL_WHISPER_PROMPT).toContain('telogen effluvium');
    expect(MEDICAL_WHISPER_PROMPT).toContain('hidradenitis suppurativa');
    expect(MEDICAL_WHISPER_PROMPT).toContain('apremilast');
  });

  it('builds a medical correction prompt preserving clinical facts', () => {
    const raw = 'Patient has telogen a fluvium, start iso tretinoin 20mg.';
    const prompt = buildMedicalCorrectionPrompt(raw);
    expect(prompt).toContain(MEDICAL_CORRECTION_SYSTEM_PROMPT);
    expect(prompt).toContain(raw);
    expect(prompt).toContain('NEVER invent');
  });
});
