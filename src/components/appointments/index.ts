// Schema and types
export * from './appointmentSchema';

// Main form
export { UnifiedAppointmentForm } from './UnifiedAppointmentForm';
export type { UnifiedAppointmentFormProps, AppointmentFormMode } from './UnifiedAppointmentForm';

// Sub-components
export { PatientSearchSection } from './PatientSearchSection';
export { NewPatientSection } from './NewPatientSection';
export { TherapistSelector } from './TherapistSelector';
export { RoomSelector } from './RoomSelector';
export { DateTimeSelector } from './DateTimeSelector';
export { AppointmentTypeSelector } from './AppointmentTypeSelector';
export { DurationSelector } from './DurationSelector';
export { ProcedureSelector } from './ProcedureSelector';
export { ServiceSelector } from './ServiceSelector';
export type { ServiceOption, ServiceKind } from './ServiceSelector';
export { NotesSection } from './NotesSection';
export { BookingSummary } from './BookingSummary';
export { PreviousVisitSection } from './PreviousVisitSection';
