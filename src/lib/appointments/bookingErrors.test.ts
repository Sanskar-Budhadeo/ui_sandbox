import { describe, expect, it } from 'vitest';
import { getBookingErrorMessage } from './bookingErrors';

describe('getBookingErrorMessage', () => {
  it('maps clinic closed database errors to a clear message', () => {
    expect(getBookingErrorMessage({ message: 'CLINIC_CLOSED' })).toContain('clinic is closed');
  });

  it('maps outside-hours database errors to a clear message', () => {
    expect(getBookingErrorMessage({ details: 'OUTSIDE_CLINIC_HOURS' })).toContain('outside the clinic');
  });

  it('maps past time slot errors to a clear message', () => {
    expect(getBookingErrorMessage({ message: 'PAST_TIME_SLOT' })).toContain('Cannot book an appointment in the past');
  });
});