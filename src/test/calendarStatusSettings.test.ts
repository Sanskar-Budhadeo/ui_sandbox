import { describe, expect, it } from 'vitest';
import { DEFAULT_CALENDAR_STATUSES, mergeCalendarStatuses, readStatusOverrides, STATUS_PALETTES, toStoredColor } from '@/lib/appointmentStatusSettings';

describe('clinic calendar settings', () => {
  it('keeps each clinic label and colour independent of platform defaults', () => {
    const a = mergeCalendarStatuses([], { booked: { status_name: 'Reserved', color_bg: STATUS_PALETTES[1].bg } });
    const b = mergeCalendarStatuses([], {});
    expect(a.find(s => s.status_code === 'booked')?.status_name).toBe('Reserved');
    expect(a.find(s => s.status_code === 'booked')?.color_bg).toBe(STATUS_PALETTES[1].bg);
    expect(b.find(s => s.status_code === 'booked')?.status_name).toBe('Booked');
    expect(DEFAULT_CALENDAR_STATUSES[0].status_name).toBe('Booked');
  });
  it('hiding a legend entry preserves its existing appointment display and workflow semantics', () => {
    const overrides = readStatusOverrides({ appointment_status_colors: { completed: { is_active: false, status_code: 'booked', is_terminal: false } } });
    const rows = mergeCalendarStatuses([], overrides);
    expect(rows.filter(s => s.is_active).some(s => s.status_code === 'completed')).toBe(false);
    expect(rows.find(s => s.status_code === 'completed')?.is_terminal).toBe(true);
    expect(rows.some(s => s.status_code === 'completed')).toBe(true);
  });
  it('orders the legend by clinic preference without removing unsaved statuses', () => {
    const rows = mergeCalendarStatuses([], { no_show: { display_order: -1 } });
    expect(rows[0].status_code).toBe('no_show');
    expect(rows).toHaveLength(16);
  });
  it('rejects unrecognised colour classes and malformed settings', () => {
    expect(readStatusOverrides({ appointment_status_colors: [] })).toEqual({});
    expect(mergeCalendarStatuses([], { booked: { color_bg: 'bg-arbitrary' } })[0].color_bg).toBe(DEFAULT_CALENDAR_STATUSES[0].color_bg);
  });
  it('applies a clinic custom hex colour and saves it back as hex', () => {
    const row = mergeCalendarStatuses([], { booked: { color_bg: '#1A73E8', color_text: 'zzz' } })[0];
    expect(row.color_bg).toBe('sc-bg-1a73e8');
    expect(toStoredColor(row.color_bg)).toBe('#1a73e8');
    expect(row.color_text).toBe(DEFAULT_CALENDAR_STATUSES[0].color_text);
  });
});
