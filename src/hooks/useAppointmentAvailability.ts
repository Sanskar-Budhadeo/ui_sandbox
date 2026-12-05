/**
 * Shared appointment-availability hook.
 *
 * Re-exports the consumer-side hook so booking flows (clinic admin, staff,
 * doctor calendar, consumer) all consume the same `doctor_branch_schedules`
 * + `roster_exceptions` + same-day-appointments source of truth.
 */
export {
  useDoctorAvailability as useAppointmentAvailability,
  useDoctorDayOffMap as useAppointmentDayOffMap,
  type AvailabilityResult,
} from '@/consumer/hooks/useDoctorAvailability';
