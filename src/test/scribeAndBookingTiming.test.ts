import { describe, expect, it } from 'vitest';
import { BOOKING_SUCCESS_DURATION_MS } from '@/lib/booking/notificationTiming';
import { requiresLongAudioProvider } from '../../supabase/functions/transcribe-audio/medical-context';

describe('consultation recording support', () => {
  it('routes the reported seven-to-eight-minute recordings away from short-audio REST', () => {
    expect(requiresLongAudioProvider(7 * 60)).toBe(true);
    expect(requiresLongAudioProvider(8 * 60)).toBe(true);
    expect(requiresLongAudioProvider(15)).toBe(false);
  });
});

describe('booking confirmation timing', () => {
  it('uses 1.5 seconds, within the requested one-to-two-second range', () => {
    expect(BOOKING_SUCCESS_DURATION_MS).toBe(1500);
  });
});