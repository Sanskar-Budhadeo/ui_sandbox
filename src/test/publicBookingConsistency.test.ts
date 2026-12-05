import { describe, expect, it, vi } from 'vitest';
import { submitPublicBooking } from '@/lib/booking/submitPublicBooking';
import { serviceOfferedAtBranch } from '../../supabase/functions/public-book-appointment/rules';

describe('public booking consistency', () => {
  it('sends patient identity, international phone, clinic, branch, service and intake complaint together', async () => {
    const invoke = vi.fn().mockResolvedValue({ data: { success: true, appointmentId: 'appointment-A' }, error: null });
    const data = { clinic_id: 'clinic-A', branch_id: 'branch-A', procedure_id: 'procedure-A', booking_complaint: 'Acne',
      newPatient: { full_name: 'QA Patient', phone: '+6581234567', birth_date: '1990-01-01', gender: 'female' } };
    expect(await submitPublicBooking({ functions: { invoke } }, data)).toBe('appointment-A');
    expect(invoke).toHaveBeenCalledExactlyOnceWith('public-book-appointment', { body: data });
  });
  it('never shows booking success when patient registration or service saving failed', async () => {
    const invoke = vi.fn().mockResolvedValue({ data: { success: false, error: 'Service unavailable' }, error: null });
    await expect(submitPublicBooking({ functions: { invoke } }, {})).rejects.toThrow('Service unavailable');
  });
  it('keeps selected-branch restrictions for public bookings', () => {
    expect(serviceOfferedAtBranch('selected_branches', ['branch-A'], 'branch-B')).toBe(false);
    expect(serviceOfferedAtBranch('selected_branches', ['branch-A'], 'branch-A')).toBe(true);
    expect(serviceOfferedAtBranch('all', [], 'branch-B')).toBe(true);
  });
});