/**
 * Turns a stored consent template (HTML, markdown fences, placeholders) into
 * clean readable text with the patient, clinic, doctor and procedure filled in
 * (KAN-89). Unknown placeholders are removed rather than shown as code.
 */
export interface ConsentFillValues {
  patient_name?: string | null;
  patient_age?: string | number | null;
  patient_gender?: string | null;
  patient_phone?: string | null;
  patient_code?: string | null;
  clinic_name?: string | null;
  doctor_name?: string | null;
  procedure_name?: string | null;
  date?: string | null;
}

const ALIASES: Record<string, keyof ConsentFillValues> = {
  // Patient
  patient: 'patient_name',
  patientname: 'patient_name',
  patient_name: 'patient_name',
  name: 'patient_name',
  patient_full_name: 'patient_name',
  patientfullname: 'patient_name',
  full_name: 'patient_name',
  fullname: 'patient_name',
  client: 'patient_name',
  clientname: 'patient_name',
  client_name: 'patient_name',
  patients_name: 'patient_name',
  patientsname: 'patient_name',

  // Age, Gender, Phone, ID
  age: 'patient_age',
  patient_age: 'patient_age',
  patientage: 'patient_age',
  gender: 'patient_gender',
  patient_gender: 'patient_gender',
  patientgender: 'patient_gender',
  sex: 'patient_gender',
  phone: 'patient_phone',
  patient_phone: 'patient_phone',
  patientphone: 'patient_phone',
  phone_number: 'patient_phone',
  phonenumber: 'patient_phone',
  mobile: 'patient_phone',
  mobile_number: 'patient_phone',
  mobilenumber: 'patient_phone',
  patient_id: 'patient_code',
  patientid: 'patient_code',
  patient_code: 'patient_code',
  patientcode: 'patient_code',
  mrn: 'patient_code',
  uhid: 'patient_code',

  // Clinic / Facility
  clinic: 'clinic_name',
  clinicname: 'clinic_name',
  clinic_name: 'clinic_name',
  facility: 'clinic_name',
  facilityname: 'clinic_name',
  facility_name: 'clinic_name',
  hospital: 'clinic_name',
  hospitalname: 'clinic_name',
  hospital_name: 'clinic_name',
  center: 'clinic_name',
  centername: 'clinic_name',
  center_name: 'clinic_name',
  centre: 'clinic_name',
  centrename: 'clinic_name',
  centre_name: 'clinic_name',
  organization: 'clinic_name',
  organizationname: 'clinic_name',
  organization_name: 'clinic_name',
  practice: 'clinic_name',
  practicename: 'clinic_name',
  practice_name: 'clinic_name',

  // Doctor / Physician / Practitioner
  doctor: 'doctor_name',
  doctorname: 'doctor_name',
  doctor_name: 'doctor_name',
  physician: 'doctor_name',
  physicianname: 'doctor_name',
  physician_name: 'doctor_name',
  treating_physician: 'doctor_name',
  treatingphysician: 'doctor_name',
  treating_doctor: 'doctor_name',
  treatingdoctor: 'doctor_name',
  attending_physician: 'doctor_name',
  attendingphysician: 'doctor_name',
  attending_doctor: 'doctor_name',
  attendingdoctor: 'doctor_name',
  practitioner: 'doctor_name',
  practitionername: 'doctor_name',
  practitioner_name: 'doctor_name',
  provider: 'doctor_name',
  providername: 'doctor_name',
  provider_name: 'doctor_name',
  therapist: 'doctor_name',
  therapistname: 'doctor_name',
  therapist_name: 'doctor_name',
  doctor_therapist: 'doctor_name',
  doctortherapist: 'doctor_name',
  operator: 'doctor_name',
  operator_name: 'doctor_name',
  consultant: 'doctor_name',
  consultant_name: 'doctor_name',

  // Procedure
  procedure: 'procedure_name',
  procedurename: 'procedure_name',
  procedure_name: 'procedure_name',
  treatment: 'procedure_name',
  treatmentname: 'procedure_name',
  treatment_name: 'procedure_name',
  service: 'procedure_name',
  servicename: 'procedure_name',
  service_name: 'procedure_name',

  // Date
  date: 'date',
  today: 'date',
  current_date: 'date',
  currentdate: 'date',
  consent_date: 'date',
  consentdate: 'date',
  appointment_date: 'date',
  appointmentdate: 'date',
};

const normalizeKey = (raw: string): string => {
  return raw.trim().toLowerCase().replace(/['\/]+/g, '').replace(/[\s-]+/g, '_');
};

export const isKnownConsentPlaceholder = (raw: string): boolean => {
  const k = normalizeKey(raw);
  return k in ALIASES || k.replace(/_/g, '') in ALIASES;
};

const resolve = (raw: string, v: ConsentFillValues): string | undefined => {
  const k = normalizeKey(raw);
  const key = (k in v ? k : ALIASES[k] || ALIASES[k.replace(/_/g, '')]) as keyof ConsentFillValues | undefined;
  if (!key) return undefined;
  const val = v[key];
  return val === null || val === undefined || val === '' ? undefined : String(val);
};

export const htmlToConsentText = (input: unknown): string => {
  let t = typeof input === 'string' ? input : input && typeof input === 'object' && 'text' in (input as any) ? String((input as any).text) : '';
  t = t.replace(/```[a-z]*\n?/gi, '');
  t = t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
  t = t.replace(/<\s*br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n').replace(/<li[^>]*>/gi, '• ');
  t = t.replace(/<[^>]+>/g, ' ');
  t = t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  t = t.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n');
  return t.trim();
};

export const fillConsentText = (template: unknown, values: ConsentFillValues): string => {
  // Stored templates can be JSON objects or JSON-encoded sections, not only text.
  let content = template;
  if (typeof content === 'string' && /^[\[{]/.test(content.trim())) {
    try { content = JSON.parse(content); } catch { /* Plain bracketed text. */ }
  }
  if (content && typeof content === 'object') {
    const record = content as Record<string, unknown>;
    const sections = Array.isArray(content) ? content : record.sections;
    if (Array.isArray(sections)) {
      return sections.map((section) => {
        if (typeof section === 'string') return fillConsentText(section, values);
        if (!section || typeof section !== 'object') return '';
        return [section.title, section.content ?? section.text ?? section.body]
          .map((part) => fillConsentText(part, values)).filter(Boolean).join('\n');
      }).filter(Boolean).join('\n\n');
    }
    content = record.text ?? record.body ?? record.content ?? '';
  }
  // Preserve known angle-bracket placeholders before stripping actual HTML.
  const source = typeof content === 'string' ? content : '';
  let t = htmlToConsentText(source.replace(/<([A-Za-z0-9 _'\/ -]{2,40})>/g, (m, k) => resolve(k, values) !== undefined || isKnownConsentPlaceholder(k) ? `{{${k}}}` : m));
  // {{ key }} placeholders: fill or drop.
  t = t.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (_m, k) => resolve(k, values) ?? '');
  t = t.replace(/\{\s*([A-Za-z0-9 _'\/ -]{2,40})\s*\}/g, (_m, k) => resolve(k, values) ?? '');
  // [Patient Name] style placeholders: fill known ones, keep other bracketed text.
  t = t.replace(/\[\s*([A-Za-z0-9 _'\/ -]{2,40})\s*\]/g, (m, k) => resolve(k, values) ?? m);
  return t.replace(/[ \t]{2,}/g, ' ').trim();
};
