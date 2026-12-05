import { describe, expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
import { calendarStatusVisible } from '@/lib/calendarMove';
describe('calendar cancellation visibility', () => {
  it('hides cancelled and dropped bookings by default without hiding completed appointments', () => {
    expect(calendarStatusVisible('cancelled', [])).toBe(false);
    expect(calendarStatusVisible('dropped', [])).toBe(false);
    expect(calendarStatusVisible('completed', [])).toBe(true);
  });
  it('shows cancelled appointments only when explicitly selected', () => {
    expect(calendarStatusVisible('cancelled', ['cancelled', 'dropped'])).toBe(true);
    expect(calendarStatusVisible('confirmed', ['cancelled', 'dropped'])).toBe(false);
  });
});