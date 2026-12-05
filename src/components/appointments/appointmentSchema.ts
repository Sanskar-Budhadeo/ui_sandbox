import { isBlockedInternalBookingTime } from '@/lib/appointments/internalBookingTime';
import { z } from 'zod';
import { validatePhone } from '@/lib/phone';

export const patientPhoneSchema = z.string().trim().superRefine((value, ctx) => {
  const result = validatePhone(value);
  if (!result.valid) ctx.addIssue({ code: z.ZodIssueCode.custom, message: result.error });
}).transform(value => validatePhone(value).normalized);

// Appointment types enum
export const APPOINTMENT_TYPES = [
  'consultation',
  'follow_up',
  'procedure',
  'emergency',
  'treatment'
] as const;

export type AppointmentType = typeof APPOINTMENT_TYPES[number];

// Duration options
export const DURATION_OPTIONS = [
  { value: 5, label: '5 minutes' },
  { value: 10, label: '10 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 20, label: '20 minutes' },
  { value: 25, label: '25 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 35, label: '35 minutes' },
  { value: 40, label: '40 minutes' },
  { value: 45, label: '45 minutes' },
  { value: 60, label: '1 hour' },
  { value: 90, label: '1.5 hours' },
  { value: 120, label: '2 hours' },
];

// Time slots supporting full clinic operational hours (09:00 to 23:00)
export const DEFAULT_TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30', '22:00', '22:30', '23:00'
];

// Zod Schema for new patient (public booking)
export const newPatientSchema = z.object({
  full_name: z.string().min(2, 'Name must be at least 2 characters').max(100),
  phone: patientPhoneSchema,
  email: z.string().email().optional().or(z.literal('')),
  birth_date: z.string().optional().or(z.literal('')),
  age: z.number().int().min(0).max(120).optional().nullable(),
  gender: z.enum(['male', 'female', 'other']).optional().or(z.literal('')),
  language_code: z.enum(['M', 'H', 'E']).optional().or(z.literal('')),

}).refine((d) => !!d.gender, {
  message: 'Gender is required',
  path: ['gender'],
});

// Main appointment schema
export const appointmentSchema = z.object({
  // Patient - one of these should be present
  patient_id: z.string().uuid().optional().nullable(),
  new_patient: newPatientSchema.optional().nullable(),
  
  // Required fields
  doctor_id: z.string().uuid({ message: 'Please select a doctor' }),
  appointment_date: z.date({ required_error: 'Please select a date' }),
  appointment_time: z.string().min(1, 'Please select a time'),
  appointment_type: z.enum(APPOINTMENT_TYPES),
  duration_minutes: z.number().min(15).max(240),
  
  // Optional fields
  branch_id: z.string().uuid().optional().nullable(),
  room_id: z.string().uuid().optional().nullable(),
  procedure_id: z.string().uuid().optional().nullable(),
  clinic_id: z.string().uuid().optional().nullable(),
  notes: z.string().max(500).optional(),
}).refine((data) => {
  // Either patient_id or new_patient must be provided
  return data.patient_id || data.new_patient;
}, {
  message: 'Please select or add a patient',
  path: ['patient_id'],
}).refine((data) => {
  return !isBlockedInternalBookingTime(data.appointment_date, data.appointment_time);
}, {
  message: 'Choose today or a future date',
  path: ['appointment_time'],
});

export type AppointmentFormData = z.infer<typeof appointmentSchema>;
export type NewPatientData = z.infer<typeof newPatientSchema>;

// Interface for existing patient
export interface Patient {
  id: string;
  clinic_patient_id?: string | null;
  patient_code?: string | null;
  full_name: string;
  phone: string | null;
  email: string | null;
  birth_date?: string | null;
  gender?: string | null;
}

// Interface for therapist/doctor
export interface Therapist {
  id: string;
  full_name: string;
  avatar_url?: string | null;
  specialization?: string;
}

// Interface for room/resource
export interface Room {
  id: string;
  resource_name: string;
  resource_type: string;
}

// Interface for procedure
export interface Procedure {
  id: string;
  procedure_name: string;
  procedure_category: string;
  duration_minutes: number;
  base_price?: number;
}

// Interface for branch
export interface Branch {
  id: string;
  branch_name: string;
  address?: string | null;
}

// Interface for clinic
export interface Clinic {
  id: string;
  clinic_name: string;
  address?: string | null;
}
