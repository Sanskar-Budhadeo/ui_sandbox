// Pure availability helpers — shared by booking & reschedule.
// No React, no Supabase imports — easy to reason about & unit-test.

export interface DoctorScheduleRow {
  day_of_week: number; // 0 = Sun .. 6 = Sat
  start_time: string;  // "HH:MM:SS"
  end_time: string;
  is_active: boolean;
  effective_from?: string | null;
  effective_until?: string | null;
  branch_id?: string | null;
}

export interface RosterExceptionRow {
  exception_date: string;            // "YYYY-MM-DD"
  exception_type: string;            // 'leave' | 'holiday' | 'override' | etc.
  override_start_time?: string | null;
  override_end_time?: string | null;
  reason?: string | null;
}

export interface AppointmentRow {
  id: string;
  appointment_date: string;
  status?: string | null;
  duration_minutes?: number | null;
}

export interface BranchBusinessHoursRow {
  weekday: number;
  open_time: string;
  close_time: string;
  is_closed: boolean;
  /** 'continuous' (full day) or 'shifts' (morning = open/close, evening = shift2). */
  operating_mode?: string | null;
  shift2_open_time?: string | null;
  shift2_close_time?: string | null;
}

/**
 * For split-shift days returns the whole day span (morning open → evening close)
 * plus the closed break between shifts. Continuous days have no break.
 */
export const resolveBranchDay = (row: BranchBusinessHoursRow): {
  row: BranchBusinessHoursRow;
  breakStart: string | null;
  breakEnd: string | null;
} => {
  if (row.operating_mode === 'shifts' && row.shift2_open_time && row.shift2_close_time) {
    return {
      row: { ...row, close_time: row.shift2_close_time },
      breakStart: row.close_time,
      breakEnd: row.shift2_open_time,
    };
  }
  return { row, breakStart: null, breakEnd: null };
};

export interface BranchHolidayRow {
  holiday_date: string;
  label?: string | null;
}

export interface SlotInfo {
  start: Date;
  end: Date;
  status: 'available' | 'booked' | 'past';
}

export interface DayAvailability {
  dayOff: boolean;
  reason?: string;
  window: { start: Date; end: Date } | null;
  slots: SlotInfo[];
}

const isoDate = (d: Date) => {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const setTime = (date: Date, hhmmss: string): Date => {
  const [h, m, s] = hhmmss.split(':').map(Number);
  const d = new Date(date);
  d.setHours(h || 0, m || 0, s || 0, 0);
  return d;
};

/** Find the doctor's working window for a given date, applying exceptions. */
export const getActiveWindow = (
  schedules: DoctorScheduleRow[],
  exceptions: RosterExceptionRow[],
  date: Date,
  branchId?: string | null,
  businessHours: BranchBusinessHoursRow[] = [],
  holidays: BranchHolidayRow[] = [],
  appointments: AppointmentRow[] = [],
): { window: { start: Date; end: Date } | null; dayOff: boolean; reason?: string } => {
  const dayIso = isoDate(date);

  const holiday = holidays.find((row) => row.holiday_date === dayIso);
  if (holiday) {
    return { window: null, dayOff: true, reason: holiday.label || 'Clinic closed for holiday' };
  }

  const rawBranchHours = businessHours.find((row) => Number(row.weekday) === date.getDay());
  const branchHours = rawBranchHours ? resolveBranchDay(rawBranchHours).row : undefined;
  if (branchHours?.is_closed) {
    return { window: null, dayOff: true, reason: 'Clinic closed on this day' };
  }

  // 1) Exception precedence
  const exception = exceptions.find((e) => e.exception_date === dayIso);
  if (exception) {
    const t = (exception.exception_type || '').toLowerCase();
    if (t === 'leave' || t === 'holiday' || t === 'unavailable' || t === 'closed') {
      return {
        window: null,
        dayOff: true,
        reason: exception.reason || (t === 'leave' ? 'Doctor on leave' : 'Closed'),
      };
    }
    if (t === 'override' && exception.override_start_time && exception.override_end_time) {
      return {
        window: {
          start: setTime(date, exception.override_start_time),
          end: setTime(date, exception.override_end_time),
        },
        dayOff: false,
      };
    }
  }

  // 2) Recurring weekly schedule
  const dow = date.getDay();
  let matching: DoctorScheduleRow[] = [];

  if (schedules.length > 0) {
    // Check schedules for the given branch (or clinic-wide rows)
    const branchSchedules = schedules.filter(
      (s) => !branchId || branchId === 'all' || !s.branch_id || s.branch_id === branchId
    );

    if (branchSchedules.length > 0) {
      const activeToday = branchSchedules.filter((s) => {
        if (!s.is_active) return false;
        if (Number(s.day_of_week) !== dow) return false;
        if (s.effective_from && dayIso < s.effective_from) return false;
        if (s.effective_until && dayIso > s.effective_until) return false;
        return true;
      });

      if (activeToday.length === 0) {
        return { window: null, dayOff: true, reason: 'Doctor is not scheduled on this day' };
      }
      matching = activeToday;
    } else {
      // Doctor has schedules configured for other branches, but not this branch
      return { window: null, dayOff: true, reason: 'Doctor is not scheduled at this branch' };
    }
  } else {
    // Unconfigured doctor (no schedule rows configured anywhere in clinic):
    // Fallback to clinic opening hours if open so new unconfigured doctors can still be booked.
    // If branch business hours are not configured (null/undefined), default to open standard hours (09:00 - 23:00).
    if (!branchHours || !branchHours.is_closed) {
      matching = [{
        day_of_week: dow,
        start_time: branchHours?.open_time || '09:00:00',
        end_time: branchHours?.close_time || '23:00:00',
        is_active: true,
      }];
    } else {
      return { window: null, dayOff: true, reason: 'Clinic closed on this day' };
    }
  }

  // Use the union of all matching windows (earliest start, latest end).
  // Most clinics will have just one row per day.
  let earliest = matching[0].start_time;
  let latest = matching[0].end_time;
  for (const r of matching) {
    if (r.start_time < earliest) earliest = r.start_time;
    if (r.end_time > latest) latest = r.end_time;
  }

  // If the branch operates earlier or later (e.g. 09:00 to 23:00 on Sunday),
  // expand the on-duty doctor's window to support the full branch operating window (Issue 99)
  if (branchHours && !branchHours.is_closed && branchHours.close_time) {
    if (branchHours.close_time > latest) {
      latest = branchHours.close_time;
    }
    if (branchHours.open_time && branchHours.open_time < earliest) {
      earliest = branchHours.open_time;
    }
  }

  // If the doctor already has scheduled appointments on this day, expand window to accommodate them
  for (const appt of appointments) {
    if (!appt.appointment_date) continue;
    const apptDate = new Date(appt.appointment_date);
    if (isoDate(apptDate) !== dayIso) continue;
    const apptH = `${apptDate.getHours()}`.padStart(2, '0');
    const apptM = `${apptDate.getMinutes()}`.padStart(2, '0');
    const apptTime = `${apptH}:${apptM}:00`;
    if (apptTime < earliest) earliest = apptTime;

    const endMs = apptDate.getTime() + (appt.duration_minutes ?? 30) * 60_000;
    const endDate = new Date(endMs);
    const endH = `${endDate.getHours()}`.padStart(2, '0');
    const endM = `${endDate.getMinutes()}`.padStart(2, '0');
    const endTime = `${endH}:${endM}:00`;
    if (endTime > latest) latest = endTime;
  }

  const doctorWindow = { start: setTime(date, earliest), end: setTime(date, latest) };
  if (!branchHours) return { window: doctorWindow, dayOff: false };

  // When branch hours are configured, clamp strictly to clinic open/close window (e.g. 09:00 to 15:00)
  const branchOpen = setTime(date, branchHours.open_time || '09:00:00');
  const branchClose = setTime(date, branchHours.close_time || '23:00:00');
  const start = new Date(Math.max(doctorWindow.start.getTime(), branchOpen.getTime()));
  const end = new Date(Math.min(doctorWindow.end.getTime(), branchClose.getTime()));
  if (start >= end) {
    return { window: null, dayOff: true, reason: 'Doctor hours are outside clinic hours' };
  }
  return { window: { start, end }, dayOff: false };
};

export const buildSlotsFromWindow = (
  window: { start: Date; end: Date },
  slotMinutes: number,
): SlotInfo[] => {
  const slots: SlotInfo[] = [];
  const cursor = new Date(window.start);
  while (cursor.getTime() + slotMinutes * 60_000 <= window.end.getTime()) {
    const slotStart = new Date(cursor);
    const slotEnd = new Date(cursor.getTime() + slotMinutes * 60_000);
    slots.push({ start: slotStart, end: slotEnd, status: 'available' });
    cursor.setMinutes(cursor.getMinutes() + slotMinutes);
  }
  return slots;
};

export const markSlots = (
  slots: SlotInfo[],
  appointments: AppointmentRow[],
  excludeAppointmentId: string | undefined,
  defaultDuration = 30,
  now = new Date(),
): SlotInfo[] => {
  const conflicts = appointments
    .filter((a) => a.id !== excludeAppointmentId)
    .filter((a) => {
      const s = (a.status || '').toLowerCase();
      return s !== 'cancelled' && s !== 'no_show';
    })
    .map((a) => {
      const start = new Date(a.appointment_date).getTime();
      const dur = (a.duration_minutes ?? defaultDuration) * 60_000;
      return { start, end: start + dur };
    });

  return slots.map((slot) => {
    const sStart = slot.start.getTime();
    const sEnd = slot.end.getTime();
    // A slot only counts as past once it has finished, so the in-progress slot
    // remains bookable for walk-ins.
    if (sEnd <= now.getTime()) return { ...slot, status: 'past' as const };
    const isBooked = conflicts.some((c) => c.start < sEnd && c.end > sStart);
    return { ...slot, status: isBooked ? ('booked' as const) : ('available' as const) };
  });
};

export const computeDayAvailability = (params: {
  schedules: DoctorScheduleRow[];
  exceptions: RosterExceptionRow[];
  appointments: AppointmentRow[];
  businessHours?: BranchBusinessHoursRow[];
  holidays?: BranchHolidayRow[];
  date: Date;
  branchId?: string | null;
  slotMinutes?: number;
  excludeAppointmentId?: string;
  now?: Date;
}): DayAvailability => {
  const slotMinutes = params.slotMinutes ?? 30;
  const { window, dayOff, reason } = getActiveWindow(
    params.schedules,
    params.exceptions,
    params.date,
    params.branchId,
    params.businessHours,
    params.holidays,
    params.appointments,
  );
  if (!window) return { dayOff, reason, window: null, slots: [] };
  let raw = buildSlotsFromWindow(window, slotMinutes);
  // Split shifts: drop slots that overlap the clinic's break between shifts.
  const dayRow = (params.businessHours || []).find((r) => Number(r.weekday) === params.date.getDay());
  if (dayRow) {
    const { breakStart, breakEnd } = resolveBranchDay(dayRow);
    if (breakStart && breakEnd) {
      const bs = setTime(params.date, breakStart).getTime();
      const be = setTime(params.date, breakEnd).getTime();
      raw = raw.filter((s) => !(s.start.getTime() < be && s.end.getTime() > bs));
    }
  }
  const slots = markSlots(
    raw,
    params.appointments,
    params.excludeAppointmentId,
    slotMinutes,
    params.now,
  );
  return { dayOff: false, window, slots };
};
