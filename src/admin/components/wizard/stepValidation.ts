/**
 * Field-level validation for the platform-admin clinic creation wizard.
 *
 * One place decides whether a step may be left, which field is wrong, and what
 * the officer should do about it — so the Next button can explain itself
 * instead of silently staying disabled.
 */
import type { ClinicWizardData } from './types';
import { validatePhone } from '@/lib/phone';

export interface StepValidation {
  /** field key -> message, rendered under the input */
  fieldErrors: Record<string, string>;
  /** step-level blockers, rendered above the footer */
  blockers: string[];
  valid: boolean;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CODE_RE = /^[A-Za-z0-9-]{2,12}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const text = (v?: string | null) => String(v ?? '').trim();

const empty = (): StepValidation => ({ fieldErrors: {}, blockers: [], valid: true });

const finish = (v: StepValidation): StepValidation => ({
  ...v,
  valid: Object.keys(v.fieldErrors).length === 0 && v.blockers.length === 0,
});

function validateDoctorFields(
  prefix: string,
  doctor: { full_name?: string; email?: string; phone?: string; medical_license_number?: string; specialization?: string },
  out: StepValidation,
) {
  if (!text(doctor.full_name)) out.fieldErrors[`${prefix}full_name`] = 'Full name is required.';
  const email = text(doctor.email);
  if (!email) out.fieldErrors[`${prefix}email`] = 'Email is required — it is the login id.';
  else if (!EMAIL_RE.test(email)) out.fieldErrors[`${prefix}email`] = 'Enter a valid email, e.g. name@clinic.com.';
  const phone = validatePhone(doctor.phone);
  if (!text(doctor.phone)) out.fieldErrors[`${prefix}phone`] = 'Phone number is required.';
  else if (!phone.valid) {
    out.fieldErrors[`${prefix}phone`] = phone.error ?? 'Enter a valid phone number with country code';
  }
  if (!text(doctor.medical_license_number)) {
    out.fieldErrors[`${prefix}medical_license_number`] = 'Medical licence number is required for verification.';
  }
  if (!text(doctor.specialization)) {
    out.fieldErrors[`${prefix}specialization`] = 'Specialisation is required for verification.';
  }
}

export function validateWizardStep(
  step: number,
  data: ClinicWizardData,
  context: { hasExistingOwner?: boolean } = {},
): StepValidation {
  const out = empty();

  switch (step) {
    case 1: {
      const name = text(data.clinic_name);
      if (!name) out.fieldErrors.clinic_name = 'Clinic name is required.';
      else if (name.length < 3) out.fieldErrors.clinic_name = 'Clinic name must be at least 3 characters.';
      const email = text(data.email);
      if (email && !EMAIL_RE.test(email)) out.fieldErrors.email = 'Enter a valid email, e.g. clinic@example.com.';
      const phone = validatePhone(data.phone);
      if (data.phone && !phone.valid) {
        out.fieldErrors.phone = phone.error ?? 'Enter a valid phone number with country code';
      }
      return finish(out);
    }

    case 3: {
      if (!text(data.branch_name)) out.fieldErrors.branch_name = 'Main branch name is required.';
      const code = text(data.branch_code);
      if (code && !CODE_RE.test(code)) {
        out.fieldErrors.branch_code = 'Use 2–12 letters, numbers or hyphens (e.g. MAIN-01).';
      }
      const branchEmail = text(data.branch_email);
      if (branchEmail && !EMAIL_RE.test(branchEmail)) out.fieldErrors.branch_email = 'Enter a valid branch email.';
      const branchPhone = validatePhone(data.branch_phone);
      if (data.branch_phone && !branchPhone.valid) {
        out.fieldErrors.branch_phone = branchPhone.error ?? 'Enter a valid phone number with country code';
      }

      if (data.branch_doctor_mode === 'existing' && !text(data.branch_doctor_id)) {
        out.fieldErrors.branch_doctor_id = 'Pick the doctor in charge, or choose "Create new doctor".';
      }
      if (data.branch_doctor_mode === 'create') {
        validateDoctorFields('branch_new_doctor.', data.branch_new_doctor ?? {}, out);
      }

      (data.additional_branches ?? []).forEach((branch, index) => {
        const label = text(branch.branch_name) || `Branch ${index + 2}`;
        if (!text(branch.branch_name)) {
          out.blockers.push(`Branch ${index + 2}: name is required.`);
        }
        if (text(branch.branch_code) && !CODE_RE.test(text(branch.branch_code))) {
          out.blockers.push(`${label}: branch code must be 2–12 letters, numbers or hyphens.`);
        }
        if (branch.doctor_mode === 'existing' && !text(branch.doctor_id)) {
          out.blockers.push(`${label}: pick the doctor in charge or choose "Create new doctor".`);
        }
        if (branch.doctor_mode === 'create') {
          const d = branch.new_doctor ?? ({} as any);
          const missing: string[] = [];
          if (!text(d.full_name)) missing.push('full name');
          if (!text(d.email)) missing.push('email');
          else if (!EMAIL_RE.test(text(d.email))) missing.push('a valid email');
          if (!text(d.phone)) missing.push('phone');
          if (!text(d.medical_license_number)) missing.push('licence number');
          if (!text(d.specialization)) missing.push('specialisation');
          if (missing.length) out.blockers.push(`${label}: new doctor needs ${missing.join(', ')}.`);
        }
      });

      // Same branch code twice in one clinic is rejected by the database.
      const codes = [text(data.branch_code), ...(data.additional_branches ?? []).map((b) => text(b.branch_code))]
        .filter(Boolean)
        .map((c) => c.toUpperCase());
      const dupCode = codes.find((c, i) => codes.indexOf(c) !== i);
      if (dupCode) out.blockers.push(`Branch code "${dupCode}" is used twice — codes must be unique in a clinic.`);

      const names = [text(data.branch_name), ...(data.additional_branches ?? []).map((b) => text(b.branch_name))]
        .filter(Boolean)
        .map((n) => n.toLowerCase());
      const dupName = names.find((n, i) => names.indexOf(n) !== i);
      if (dupName) out.blockers.push(`Two branches are both called "${dupName}" — give each a distinct name.`);

      return finish(out);
    }

    case 4: {
      if (context.hasExistingOwner) return finish(out);
      if (data.owner_mode === 'existing') {
        if (!text(data.owner_id)) out.fieldErrors.owner_id = 'Select the doctor who owns this clinic.';
      } else if (data.owner_mode === 'create') {
        validateDoctorFields('new_doctor.', data.new_doctor ?? {}, out);
      }
      // "Assign owner later" is allowed: the clinic can be created and the owner
      // set afterwards from Review or Clinic Admin.
      return finish(out);
    }

    case 9: {
      (data.business_hours ?? []).forEach((h) => {
        if (!h.is_open) return;
        if (!TIME_RE.test(h.open_time) || !TIME_RE.test(h.close_time)) {
          out.blockers.push(`Business hours: use HH:MM (24h) for day ${h.weekday}.`);
          return;
        }
        if (h.close_time <= h.open_time) {
          out.blockers.push(`Business hours: closing time must be after opening time for day ${h.weekday}.`);
        }
      });
      (data.tax_rates ?? []).forEach((t, i) => {
        if (!text(t.name)) out.blockers.push(`Tax rate ${i + 1}: name is required.`);
        if (!Number.isFinite(Number(t.percent)) || Number(t.percent) < 0 || Number(t.percent) > 100) {
          out.blockers.push(`Tax rate "${text(t.name) || i + 1}": percentage must be between 0 and 100.`);
        }
      });
      const taxNames = (data.tax_rates ?? []).map((t) => text(t.name).toLowerCase()).filter(Boolean);
      const dupTax = taxNames.find((n, i) => taxNames.indexOf(n) !== i);
      if (dupTax) out.blockers.push(`Tax rate "${dupTax}" is listed twice.`);

      const prefix = text(data.invoice?.prefix);
      if (prefix && !/^[A-Za-z0-9/-]{1,10}$/.test(prefix)) {
        out.blockers.push('Invoice prefix can only use letters, numbers, - and / (max 10 characters).');
      }
      return finish(out);
    }

    default:
      return finish(out);
  }
}
