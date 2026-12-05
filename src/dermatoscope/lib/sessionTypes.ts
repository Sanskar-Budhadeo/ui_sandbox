// Shared literals matching the patient_scan_sessions.session_type CHECK constraint.
// DB allows exactly these two values — do not drift.
export const SESSION_TYPE_BASELINE = 'baseline' as const;
export const SESSION_TYPE_FOLLOW_UP = 'follow_up' as const;
export type SessionType = typeof SESSION_TYPE_BASELINE | typeof SESSION_TYPE_FOLLOW_UP;
