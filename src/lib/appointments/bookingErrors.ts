const BOOKING_ERROR_MESSAGES: Record<string, string> = {
  CLINIC_CLOSED: 'The clinic is closed on the selected date. Please choose another date.',
  OUTSIDE_CLINIC_HOURS: 'This time is outside the clinic’s working hours. Please choose an available slot.',
  PAST_TIME_SLOT: 'Cannot book an appointment in the past. Please choose an upcoming time slot.',
};

export function getBookingErrorMessage(error: unknown): string {
  const value = error as { code?: string; message?: string; details?: string } | null;
  const combined = [value?.code, value?.message, value?.details].filter(Boolean).join(' ');
  const match = Object.keys(BOOKING_ERROR_MESSAGES).find((code) => combined.includes(code));
  return match ? BOOKING_ERROR_MESSAGES[match] : value?.message || 'Unable to book this appointment. Please try again.';
}