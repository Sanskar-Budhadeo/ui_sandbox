import React, { useEffect, useState } from 'react';
import { isSameDay } from 'date-fns';

interface NowLineProps {
  selectedDate: Date;
  startHour: number;
  endHour: number;
  slotInterval: number;
  slotHeight: number;
  /** px offset for the calendar header above the slot grid (matches paddingTop: 42px). */
  headerOffset?: number;
  /** Left offset (px) to clear the time gutter. */
  leftOffset?: number;
  /** Maps minute-of-day to grid px (accounts for collapsed break rows). */
  minuteToY?: (minuteOfDay: number) => number;
}

/**
 * Auto-advancing "now line" rendered as an orange horizontal bar across the
 * vertical-day calendar grid. Updates every 30 seconds. Renders nothing when
 * the selected date is not today or the current time is outside business hours.
 */
export const NowLine: React.FC<NowLineProps> = ({
  selectedDate,
  startHour,
  endHour,
  slotInterval,
  slotHeight,
  headerOffset = 42,
  leftOffset = 64,
  minuteToY,
}) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  if (!isSameDay(selectedDate, now)) return null;

  const minutesFromStart = (now.getHours() - startHour) * 60 + now.getMinutes();
  const totalMinutes = (endHour - startHour) * 60;
  if (minutesFromStart < 0 || minutesFromStart > totalMinutes) return null;

  const slotsPerMinute = 1 / slotInterval;
  const top = headerOffset + (minuteToY ? minuteToY(now.getHours() * 60 + now.getMinutes()) : minutesFromStart * slotsPerMinute * slotHeight);

  return (
    <>
      {/* Marker in the time gutter — above the sticky time column */}
      <div
        className="pointer-events-none absolute z-[31]"
        style={{ top: top - 6, left: leftOffset - 8 }}
        aria-hidden
      >
        <div className="w-3 h-3 rounded-full bg-orange-500 shadow-[0_0_0_3px_hsl(var(--background))]" />
      </div>

      {/* The line itself — behind the appointment cards */}
      <div
        className="pointer-events-none absolute right-0 z-[5]"
        style={{ top, left: leftOffset }}
        aria-hidden
      >
        <div className="h-px w-full bg-orange-500/50" />
      </div>
    </>
  );
};

