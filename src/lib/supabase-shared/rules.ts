export function absenceMessage(template: string | null | undefined, doctorName: string, dateStr: string): string {
  const base = (template || '').trim() || 'Dr. {doctor} is unavailable on {date}. Our team will help reschedule your appointment.';
  return base.replace(/\{doctor\}/gi, doctorName || 'Doctor').replace(/\{date\}/gi, dateStr || '');
}
