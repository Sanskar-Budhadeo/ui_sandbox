import { describe, it, expect } from 'vitest';
import { parseManualTime } from '@/lib/booking/parseManualTime';

describe('parseManualTime', () => {
  it('parses 24-hour and 12-hour times', () => {
    expect(parseManualTime('12:45')).toBe('12:45');
    expect(parseManualTime('14:30')).toBe('14:30');
    expect(parseManualTime('2:30 PM')).toBe('14:30');
    expect(parseManualTime('9:05am')).toBe('09:05');
    expect(parseManualTime('12:15 am')).toBe('00:15');
    expect(parseManualTime('12:15 pm')).toBe('12:15');
    expect(parseManualTime('1430')).toBe('14:30');
  });

  it('rejects incomplete or invalid times', () => {
    expect(parseManualTime('')).toBeNull();
    expect(parseManualTime('12:4')).toBeNull();
    expect(parseManualTime('25:00')).toBeNull();
    expect(parseManualTime('12:75')).toBeNull();
    expect(parseManualTime('13:00 pm')).toBeNull();
  });
});
