import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calendarDayHours, isSlotOutsideClinicHours, isSlotInClinicBreak } from '@/lib/calendarBusinessHours';
import { branchHoursSummary } from '../../supabase/functions/_shared/branch-hours-summary';
import { MASTER_IMPORTERS } from '@/components/bulk-upload/masterImporters';
import { generateSlots } from '../../supabase/functions/_shared/appointment-slots';

const state = vi.hoisted(() => ({ upsert: vi.fn(), delete: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: (table: string) => {
  if (table === 'clinic_branches') return { select: () => ({ eq: async () => ({ data: [{ id: 'branch-a', branch_name: 'Main', branch_code: 'MAIN' }] }) }) };
  return { upsert: state.upsert, delete: state.delete };
} } }));
const row = { branch_id: 'branch-a', weekday: 2, is_closed: false, open_time: '09:00', close_time: '18:00' };
beforeEach(() => { vi.clearAllMocks(); state.upsert.mockResolvedValue({ error: null }); });

describe('opening-hours flow sweep', () => {
  it('calendar records closure even when closed-day timings are null', () => {
    expect(calendarDayHours([{ ...row, is_closed: true, open_time: null, close_time: null }], 2))
      .toEqual({ openMinutes: 0, closeMinutes: 0, isClosed: true });
    expect(calendarDayHours([row], 2)).toEqual({ openMinutes: 540, closeMinutes: 1080, isClosed: false });
  });
  it('WhatsApp facts include the corrected Tuesday open state', () => {
    expect(branchHoursSummary('branch-a', [row])).toBe('Tue: Open 09:00–18:00');
  });
  it('WhatsApp never describes all-closed or unknown branches as open all week', () => {
    expect(branchHoursSummary('branch-a', [{ ...row, is_closed: true }])).toBe('Tue: Closed');
    expect(branchHoursSummary('branch-b', [row])).toBe('Opening hours unconfirmed; contact reception');
  });
  it('WhatsApp facts preserve both saved shifts', () => {
    expect(branchHoursSummary('branch-a', [{ ...row, close_time: '13:30', operating_mode: 'shifts', shift2_open_time: '16:30', shift2_close_time: '21:00' }]))
      .toBe('Tue: Open 09:00–13:30 and 16:30–21:00');
  });
  it('hours imports update branch/weekday directly without deleting saved hours', async () => {
    const result = await MASTER_IMPORTERS.branch_business_hours.importData([
      { 'Branch Name': 'Main', Weekday: 'Tuesday', 'Open Time': '11:00', 'Close Time': '20:00', Closed: 'No' },
    ], { clinicId: 'clinic-a' });
    expect(result).toEqual({ success: 1, failed: 0 });
    expect(state.upsert).toHaveBeenCalledWith([{
      clinic_id: 'clinic-a', branch_id: 'branch-a', weekday: 2, open_time: '11:00:00', close_time: '20:00:00', is_closed: false,
    }], { onConflict: 'branch_id,weekday' });
    expect(state.delete).not.toHaveBeenCalled();
  });
  it('failed hours imports leave the saved schedule intact and expose the error', async () => {
    state.upsert.mockResolvedValue({ error: new Error('Save failed') });
    await expect(MASTER_IMPORTERS.branch_business_hours.importData([
      { 'Branch Name': 'Main', Weekday: 'Tuesday', 'Open Time': '11:00', 'Close Time': '20:00' },
    ], { clinicId: 'clinic-a' })).rejects.toThrow('Save failed');
    expect(state.delete).not.toHaveBeenCalled();
  });
  it('server slots change from closed to open with fresh Tuesday hours', () => {
    const input = { date: '2026-11-24', durationMinutes: 30, branchId: 'branch-a', schedules: [], exceptions: [], holidayDates: [], appointments: [], now: new Date('2026-11-20T00:00:00Z') };
    expect(generateSlots({ ...input, businessHours: [{ ...row, is_closed: true }] })).toHaveLength(0);
    const slots = generateSlots({ ...input, businessHours: [row] });
    expect(slots[0]?.start).toBe('2026-11-24T03:30:00.000Z');
  });
  it('calendar supports two shifts (morning and evening) with break interval', () => {
    const shiftRow = {
      ...row,
      open_time: '11:00',
      close_time: '13:00',
      operating_mode: 'shifts',
      shift2_open_time: '17:00',
      shift2_close_time: '20:00',
    };
    const hours = calendarDayHours([shiftRow], 2);
    expect(hours).toEqual({
      openMinutes: 660,
      closeMinutes: 1200,
      isClosed: false,
      isShifts: true,
      shift1OpenMinutes: 660,
      shift1CloseMinutes: 780,
      shift2OpenMinutes: 1020,
      shift2CloseMinutes: 1200,
    });
    // 11:30 (morning shift) is inside clinic hours
    expect(isSlotOutsideClinicHours(hours, 690, 15)).toBe(false);
    // 14:00 (afternoon break) is outside clinic hours and is break
    expect(isSlotOutsideClinicHours(hours, 840, 15)).toBe(true);
    expect(isSlotInClinicBreak(hours, 840, 15)).toBe(true);
    // 17:30 (evening shift) is inside clinic hours
    expect(isSlotOutsideClinicHours(hours, 1050, 15)).toBe(false);
    expect(isSlotInClinicBreak(hours, 1050, 15)).toBe(false);
    // 20:30 (night after close) is outside clinic hours and not break
    expect(isSlotOutsideClinicHours(hours, 1230, 15)).toBe(true);
    expect(isSlotInClinicBreak(hours, 1230, 15)).toBe(false);
  });
});