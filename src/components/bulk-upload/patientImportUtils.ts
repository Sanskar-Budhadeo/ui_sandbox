import * as XLSX from 'xlsx';
import type { ColumnFieldSpec } from './ExcelColumnMapper';

export const PATIENT_IMPORT_FIELDS: ColumnFieldSpec[] = [
  {
    key: 'clinicPatientId',
    label: 'Clinic Patient ID',
    required: false,
    aliases: [
      'clinic patient id',
      'patient id',
      'patient_id',
      'clinic_patient_id',
      'patient code',
      'patient_code',
      'mrn',
      'uhid',
      'id',
      'card no',
      'reg no',
    ],
    description: 'Clinic custom ID from your old system (optional, auto-generated if left blank)',
  },
  {
    key: 'patientName',
    label: 'Full Name',
    required: true,
    aliases: [
      'full name',
      'name',
      'patient name',
      'client name',
      'customer name',
      'patient_name',
      'first name',
    ],
    description: 'Patient first and last name',
  },
  {
    key: 'phone',
    label: 'Phone',
    required: true,
    aliases: [
      'phone',
      'mobile',
      'phone number',
      'mobile number',
      'contact',
      'contact number',
      'cell',
      'whatsapp',
    ],
    description: '10-digit primary mobile number',
  },
  {
    key: 'email',
    label: 'Email',
    required: false,
    aliases: ['email', 'email address', 'e-mail', 'mail'],
    description: 'Email address (optional)',
  },
  {
    key: 'birthDate',
    label: 'Date of Birth (DD-MM-YYYY)',
    required: false,
    aliases: [
      'date of birth (dd-mm-yyyy)',
      'date of birth',
      'dob',
      'birth date',
      'birthdate',
      'birth_date',
      'bday',
    ],
    description: 'Format: DD-MM-YYYY (e.g. 15-08-1990)',
  },
  {
    key: 'age',
    label: 'Age (years)',
    required: false,
    aliases: ['age', 'age (years)', 'age in years', 'years'],
    description: 'Used to spot duplicates when date of birth is missing',
  },
  {
    key: 'gender',
    label: 'Gender',
    required: false,
    aliases: ['gender', 'sex'],
    description: 'Male, Female, or Other',
  },
  {
    key: 'language',
    label: 'Language',
    required: false,
    aliases: ['language', 'preferred language', 'lang', 'language_code', 'language code'],
    description: 'Preferred spoken language (e.g. English, Hindi, Marathi)',
  },
  {
    key: 'address',
    label: 'Address',
    required: false,
    aliases: ['address', 'addr', 'residential address', 'address_line1', 'city', 'location'],
    description: 'Full residential address or city',
  },
  {
    key: 'occupation',
    label: 'Occupation',
    required: false,
    aliases: ['occupation', 'profession', 'job', 'work', 'designation'],
    description: 'Patient occupation or profession',
  },
  {
    key: 'reference',
    label: 'Reference',
    required: false,
    aliases: [
      'reference',
      'referred by',
      'referral',
      'referrer',
      'lead source',
      'source',
      'how did you hear',
    ],
    description: 'Referral source or referring doctor/patient name',
  },
  {
    key: 'referredByPatient',
    label: 'Referred By Patient',
    required: false,
    aliases: ['referred by patient', 'referral patient', 'ref patient', 'referred patient name', 'referrer patient'],
    description: 'Name (or clinic patient ID) of the existing patient who referred them. Matched after import; never creates a patient.',
  },
  {
    key: 'referredByDoctor',
    label: 'Referred By Doctor',
    required: false,
    aliases: ['referred by doctor', 'referral doctor', 'ref doctor', 'referring doctor', 'ref dr'],
    description: 'Referring doctor name (clinic doctor or outside doctor)',
  },
  {
    key: 'medicalConditions',
    label: 'Medical Conditions',
    required: false,
    aliases: [
      'medical conditions',
      'conditions',
      'medical history',
      'chronic conditions',
      'diseases',
      'history',
    ],
    description: 'Existing medical conditions (comma-separated)',
  },
  {
    key: 'allergies',
    label: 'Allergies',
    required: false,
    aliases: ['allergies', 'allergy', 'drug allergies', 'known allergies'],
    description: 'Known allergies or contraindications (comma-separated)',
  },
];

/** Robust Date of Birth normalizer supporting DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD, and Excel serial numbers */
export function parseImportDate(val?: string | number | null): string | null {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;

  // Excel serial number (e.g. 33100 -> 1990-08-15)
  if (/^\d{4,5}$/.test(s)) {
    const num = Number(s);
    if (num > 1000 && num < 60000) {
      const excelDate = new Date((num - (25567 + 2)) * 86400 * 1000);
      if (!isNaN(excelDate.getTime())) {
        return excelDate.toISOString().split('T')[0];
      }
    }
  }

  // DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    return `${year}-${month}-${day}`;
  }

  // YYYY-MM-DD
  const ymd = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (ymd) {
    const year = ymd[1];
    const month = ymd[2].padStart(2, '0');
    const day = ymd[3].padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.toISOString().split('T')[0];
  }
  return null;
}

/** Downloads the standard 12-column patient import template */
export function downloadStandardPatientTemplate(format: 'xlsx' | 'csv' = 'xlsx') {
  const sampleData = [
    {
      'Clinic Patient ID': 'CL-1001',
      'Full Name': 'Asha Verma',
      'Phone': '9876543210',
      'Email': 'asha.verma@example.com',
      'Date of Birth (DD-MM-YYYY)': '12-04-1990',
      'Gender': 'Female',
      'Language': 'English',
      'Address': 'Flat 402, Sunshine Heights, Mumbai',
      'Occupation': 'Teacher',
      'Reference': 'Dr. R. K. Sharma',
      'Medical Conditions': 'Hypertension, Mild Asthma',
      'Allergies': 'Penicillin, Peanuts',
    },
    {
      'Clinic Patient ID': 'CL-1002',
      'Full Name': 'Rajesh Patel',
      'Phone': '9823456789',
      'Email': 'rajesh.patel@example.com',
      'Date of Birth (DD-MM-YYYY)': '25-11-1985',
      'Gender': 'Male',
      'Language': 'Gujarati',
      'Address': '12 Nilkanth Society, Ahmedabad',
      'Occupation': 'Business Owner',
      'Reference': 'Instagram',
      'Medical Conditions': 'Type 2 Diabetes',
      'Allergies': 'Sulfa Drugs',
    },
    {
      'Clinic Patient ID': '',
      'Full Name': 'Pooja Nair',
      'Phone': '9712345678',
      'Email': '',
      'Date of Birth (DD-MM-YYYY)': '05-09-1998',
      'Gender': 'Female',
      'Language': 'Malayalam',
      'Address': 'Kochi, Kerala',
      'Occupation': 'Software Engineer',
      'Reference': 'Friend Referral',
      'Medical Conditions': 'None',
      'Allergies': 'None',
    },
  ];

  const ws = XLSX.utils.json_to_sheet(sampleData);

  // Style column widths
  ws['!cols'] = [
    { wch: 18 }, // Clinic Patient ID
    { wch: 22 }, // Full Name
    { wch: 15 }, // Phone
    { wch: 26 }, // Email
    { wch: 26 }, // Date of Birth (DD-MM-YYYY)
    { wch: 12 }, // Gender
    { wch: 14 }, // Language
    { wch: 34 }, // Address
    { wch: 18 }, // Occupation
    { wch: 20 }, // Reference
    { wch: 28 }, // Medical Conditions
    { wch: 22 }, // Allergies
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Patients');

  if (format === 'csv') {
    XLSX.writeFile(wb, 'patient-import-template.csv', { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, 'patient-import-template.xlsx', { bookType: 'xlsx' });
  }
}
