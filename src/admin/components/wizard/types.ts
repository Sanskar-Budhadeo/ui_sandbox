import { CLINIC_DEFAULTS } from '@/hooks/useClinicSettings';

export type OwnerMode = 'existing' | 'create' | 'none';
export type BranchDoctorMode = 'existing' | 'create' | 'none';

export interface NewDoctorData {
  full_name: string;
  email: string;
  phone: string;
  medical_license_number: string;
  specialization: string;
}

export interface BranchData {
  branch_name: string;
  branch_code: string;
  branch_address: string;
  branch_phone: string;
  landline_phone?: string;
  branch_email: string;
  branch_is_active: boolean;
  doctor_id: string;
  doctor_mode: BranchDoctorMode;
  new_doctor: NewDoctorData;
  rooms?: string[];
}

// ---------- New Settings-step slices ----------

export interface BusinessHoursDraft {
  weekday: number; // 0=Sun..6=Sat
  is_open: boolean;
  open_time: string; // HH:mm
  close_time: string;
}

export interface TaxRateDraft {
  name: string;
  percent: number;
  hsn_code?: string;
}

export interface InvoiceSettingsDraft {
  header: string;
  footer: string;
  terms: string;
  prefix: string;
  enabled_payment_methods: string[];
}

export interface MessageTemplateDraft {
  channel: 'whatsapp' | 'sms' | 'email';
  name: string;
  body: string;
}

export interface CommunicationsDraft {
  whatsapp_enabled: boolean;
  sms_enabled: boolean;
  email_enabled: boolean;
  reminders: {
    appointment_24h: boolean;
    appointment_2h: boolean;
    followup: boolean;
    birthday: boolean;
  };
  starter_templates: MessageTemplateDraft[];
}

export interface AppointmentTypeDraft {
  name: string;
  color: string;
  duration_minutes: number;
}

export interface AppointmentStatusDraft {
  name: string;
  color: string;
  order_index: number;
}

export interface LoyaltyDraft {
  enabled: boolean;
  preset: 'none' | 'basic' | 'tiered';
}

export interface AccessDraft {
  enabled_portals: string[];
}

// ---------- Main wizard data ----------

export interface ClinicWizardData {
  // Step 1: Basic Info
  clinic_name: string;
  phone: string;
  landline_phone?: string;
  email: string;
  address: string;
  license_tier_id: string;

  // Step 2: Branding
  clinic_logo_url: string | null;

  // Step 3: First Branch
  branch_name: string;
  branch_code: string;
  branch_address: string;
  branch_phone: string;
  branch_landline_phone?: string;
  branch_email: string;
  branch_is_active: boolean;
  branch_doctor_id: string;
  branch_doctor_mode: BranchDoctorMode;
  branch_new_doctor: NewDoctorData;
  branch_rooms?: string[];
  additional_branches: BranchData[];

  // Step 4: Owner (creation trigger)
  owner_mode: OwnerMode;
  owner_id: string;
  owner_invite_email: string;
  new_doctor: NewDoctorData;

  // Step 9: Settings — Operations JSONB
  settings: {
    default_consultation_price: number;
    default_follow_up_price?: number | null;
    default_consultation_duration: number;
    default_procedure_duration: number;
    tax_percent: number;
    tax_name: string;
    default_inventory_gst: number;
    default_min_stock_level: number;
    wallet_enabled: boolean;
    wallet_min_balance: number;
  };

  // Step 9: Settings — new slices
  business_hours: BusinessHoursDraft[];
  tax_rates: TaxRateDraft[];
  invoice: InvoiceSettingsDraft;
  communications: CommunicationsDraft;
  appointment_types: AppointmentTypeDraft[];
  appointment_statuses: AppointmentStatusDraft[];
  loyalty: LoyaltyDraft;

  // Step 11: Access & Roles
  access: AccessDraft;
}

const emptyNewDoctor: NewDoctorData = {
  full_name: '',
  email: '',
  phone: '',
  medical_license_number: '',
  specialization: '',
};

export const createEmptyBranch = (): BranchData => ({
  branch_name: '',
  branch_code: '',
  branch_address: '',
  branch_phone: '',
  branch_email: '',
  branch_is_active: true,
  doctor_id: '',
  doctor_mode: 'none',
  new_doctor: { ...emptyNewDoctor },
});

const DEFAULT_HOURS: BusinessHoursDraft[] = Array.from({ length: 7 }, (_, i) => ({
  weekday: i,
  is_open: i !== 0, // closed Sunday by default
  open_time: '09:00',
  close_time: '19:00',
}));

const DEFAULT_APPT_TYPES: AppointmentTypeDraft[] = [
  { name: 'Consultation', color: '#3b82f6', duration_minutes: 15 },
  { name: 'Follow-up', color: '#10b981', duration_minutes: 10 },
  { name: 'Procedure', color: '#f59e0b', duration_minutes: 45 },
  { name: 'Package Session', color: '#8b5cf6', duration_minutes: 30 },
];

const DEFAULT_APPT_STATUSES: AppointmentStatusDraft[] = [
  { name: 'Scheduled', color: '#3b82f6', order_index: 1 },
  { name: 'Confirmed', color: '#10b981', order_index: 2 },
  { name: 'Checked-in', color: '#f59e0b', order_index: 3 },
  { name: 'In Progress', color: '#8b5cf6', order_index: 4 },
  { name: 'Completed', color: '#059669', order_index: 5 },
  { name: 'No Show', color: '#ef4444', order_index: 6 },
];

const DEFAULT_TEMPLATES: MessageTemplateDraft[] = [
  {
    channel: 'whatsapp',
    name: 'Appointment Confirmation',
    body: 'Hi {{patient_name}}, your appointment at {{clinic_name}} is confirmed for {{appointment_time}}.',
  },
  {
    channel: 'whatsapp',
    name: '24h Reminder',
    body: 'Reminder: You have an appointment tomorrow at {{appointment_time}} at {{clinic_name}}.',
  },
  {
    channel: 'sms',
    name: 'Follow-up',
    body: 'Hi {{patient_name}}, please book your follow-up at {{clinic_name}}.',
  },
];

export const initialWizardData: ClinicWizardData = {
  clinic_name: '',
  phone: '',
  email: '',
  address: '',
  license_tier_id: 'dfba8984-507a-4c02-9ab6-47714a1777b0',
  clinic_logo_url: null,
  branch_name: 'Main Branch',
  branch_code: '',
  branch_address: '',
  branch_phone: '',
  branch_email: '',
  branch_is_active: true,
  branch_doctor_id: '',
  branch_doctor_mode: 'none',
  branch_new_doctor: { ...emptyNewDoctor },
  additional_branches: [],
  owner_mode: 'none',
  owner_id: '',
  owner_invite_email: '',
  new_doctor: { ...emptyNewDoctor },
  settings: {
    default_consultation_price: CLINIC_DEFAULTS.default_consultation_price,
    default_follow_up_price: CLINIC_DEFAULTS.default_follow_up_price,
    default_consultation_duration: CLINIC_DEFAULTS.default_consultation_duration,
    default_procedure_duration: CLINIC_DEFAULTS.default_procedure_duration,
    tax_percent: CLINIC_DEFAULTS.tax_percent,
    tax_name: CLINIC_DEFAULTS.tax_name,
    default_inventory_gst: CLINIC_DEFAULTS.default_inventory_gst,
    default_min_stock_level: CLINIC_DEFAULTS.default_min_stock_level,
    wallet_enabled: CLINIC_DEFAULTS.wallet_enabled,
    wallet_min_balance: CLINIC_DEFAULTS.wallet_min_balance,
  },
  business_hours: DEFAULT_HOURS,
  tax_rates: [
    { name: 'GST 5%', percent: 5 },
    { name: 'GST 12%', percent: 12 },
    { name: 'GST 18%', percent: 18 },
  ],
  invoice: {
    header: '',
    footer: 'Thank you for choosing us.',
    terms: 'Payments once made are non-refundable.',
    prefix: 'INV',
    enabled_payment_methods: ['cash', 'card', 'upi'],
  },
  communications: {
    whatsapp_enabled: true,
    sms_enabled: false,
    email_enabled: true,
    reminders: {
      appointment_24h: true,
      appointment_2h: false,
      followup: true,
      birthday: false,
    },
    starter_templates: DEFAULT_TEMPLATES,
  },
  appointment_types: DEFAULT_APPT_TYPES,
  appointment_statuses: DEFAULT_APPT_STATUSES,
  loyalty: { enabled: false, preset: 'none' },
  access: {
    enabled_portals: ['clinic_admin', 'doctor', 'staff', 'kiosk', 'consumer'],
  },
};

export interface StepProps {
  data: ClinicWizardData;
  onChange: (data: Partial<ClinicWizardData>) => void;
  /** field key -> message, produced by validateWizardStep */
  errors?: Record<string, string>;
  clinicId?: string | null;
  onSaved?: () => void;
}
