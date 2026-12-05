export interface NewDoctorData {
  full_name: string;
  email: string;
  phone: string;
  medical_license_number: string;
  specialization: string;
  is_clinic_owner?: boolean;
}

export interface NewStaffData {
  full_name: string;
  email: string;
  phone: string;
  staff_role: string;
  branch_id: string;
  notes?: string;
}

export interface NewKioskData {
  device_name: string;
  branch_id: string;
  location: string;
  password?: string;
}

export interface CreatedCredentials {
  email: string;
  password: string;
  name: string;
  type: 'staff' | 'doctor';
}
