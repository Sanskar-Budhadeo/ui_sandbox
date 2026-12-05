export interface CalendarBusinessHoursRow {
  weekday: number;
  is_closed: boolean;
  open_time: string | null;
  close_time: string | null;
  operating_mode?: string | null;
  shift2_open_time?: string | null;
  shift2_close_time?: string | null;
}

export interface CalendarDayHoursResult {
  openMinutes: number;
  closeMinutes: number;
  isClosed: boolean;
  isShifts?: boolean;
  shift1OpenMinutes?: number | null;
  shift1CloseMinutes?: number | null;
  shift2OpenMinutes?: number | null;
  shift2CloseMinutes?: number | null;
}

export function calendarDayHours(
  rows: CalendarBusinessHoursRow[],
  weekday: number
): CalendarDayHoursResult | null {
  const matches = rows.filter(row => Number(row.weekday) === weekday);
  const row = matches.find(item => !item.is_closed) ?? matches[0];
  if (!row) return null;
  const minutes = (value: string | null) => {
    if (!value) return 0;
    const [hour, minute] = value.split(':').map(Number);
    return Number.isFinite(hour) && Number.isFinite(minute) ? hour * 60 + minute : 0;
  };

  if (row.is_closed) {
    return { openMinutes: 0, closeMinutes: 0, isClosed: true };
  }

  const isShifts = (row.operating_mode === 'shifts' || (!row.operating_mode && Boolean(row.shift2_open_time))) &&
    Boolean(row.shift2_open_time && row.shift2_close_time);

  const m1Open = minutes(row.open_time);
  const m1Close = minutes(row.close_time);

  if (!isShifts) {
    return {
      openMinutes: m1Open,
      closeMinutes: m1Close,
      isClosed: false,
    };
  }

  const m2Open = minutes(row.shift2_open_time);
  const m2Close = minutes(row.shift2_close_time);

  const openMinutes = row.open_time ? m1Open : m2Open;
  const closeMinutes = row.shift2_close_time ? m2Close : m1Close;

  return {
    openMinutes,
    closeMinutes,
    isClosed: false,
    isShifts: true,
    shift1OpenMinutes: m1Open,
    shift1CloseMinutes: m1Close,
    shift2OpenMinutes: m2Open,
    shift2CloseMinutes: m2Close,
  };
}

export function isSlotOutsideClinicHours(
  dayHours: CalendarDayHoursResult | null,
  slotMinute: number,
  slotDuration: number = 0
): boolean {
  if (!dayHours || dayHours.isClosed) return false;
  if (!dayHours.isShifts) {
    return slotMinute < dayHours.openMinutes || slotMinute + slotDuration > dayHours.closeMinutes;
  }
  const inShift1 = dayHours.shift1OpenMinutes != null && dayHours.shift1CloseMinutes != null
    && slotMinute >= dayHours.shift1OpenMinutes && slotMinute + slotDuration <= dayHours.shift1CloseMinutes;
  const inShift2 = dayHours.shift2OpenMinutes != null && dayHours.shift2CloseMinutes != null
    && slotMinute >= dayHours.shift2OpenMinutes && slotMinute + slotDuration <= dayHours.shift2CloseMinutes;
  return !inShift1 && !inShift2;
}

export function isSlotInClinicBreak(
  dayHours: CalendarDayHoursResult | null,
  slotMinute: number,
  _slotDuration: number = 0
): boolean {
  if (!dayHours || dayHours.isClosed || !dayHours.isShifts) return false;
  if (dayHours.shift1CloseMinutes != null && dayHours.shift2OpenMinutes != null) {
    return slotMinute >= dayHours.shift1CloseMinutes && slotMinute < dayHours.shift2OpenMinutes;
  }
  return false;
}
