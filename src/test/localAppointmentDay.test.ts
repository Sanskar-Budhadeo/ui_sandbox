import { describe, expect, it } from 'vitest';
import { appointmentRangeBounds, localAppointmentDay } from '@/lib/calendar/localAppointmentDay';

describe('AT-20 local appointment dates', () => {
  it('groups an instant by its local calendar day rather than its UTC prefix', () => {
    const instant = new Date(2026, 9, 26, 0, 30);
    expect(localAppointmentDay(instant.toISOString())).toBe('2026-10-26');
  });
  it('includes the entire last day and excludes the next day', () => {
    const bounds = appointmentRangeBounds(new Date(2026, 9, 26), new Date(2026, 9, 27));
    expect(new Date(bounds.from).getTime()).toBe(new Date(2026, 9, 26).getTime());
    expect(new Date(bounds.until).getTime()).toBe(new Date(2026, 9, 28).getTime());
  });
});