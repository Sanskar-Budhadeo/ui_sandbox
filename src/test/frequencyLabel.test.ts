import { describe, it, expect } from 'vitest';
import { resolveFrequencyLabel } from '@/lib/prescriptions/frequencyLabel';

describe('resolveFrequencyLabel', () => {
  it('resolves 1-0-1 to Morning & Night even when storedLabel is stale Night', () => {
    expect(resolveFrequencyLabel('1-0-1', 'Night')).toBe('Morning & Night');
    expect(resolveFrequencyLabel('0-0-1', 'Morning & Night')).toBe('Night');
    expect(resolveFrequencyLabel('1-0-0', 'Night')).toBe('Morning');
  });

  it('does not show stale "Day and Night" when frequency is set to "Night"', () => {
    expect(resolveFrequencyLabel('Night', 'Day and Night')).toBe('');
    expect(resolveFrequencyLabel('Morning', 'Night')).toBe('');
  });

  it('uses clinic lookup option when provided', () => {
    const opts = [{ value: '1-0-1', label: 'Subah-Shaam' }];
    expect(resolveFrequencyLabel('1-0-1', 'Night', opts)).toBe('Subah-Shaam');
  });
});
