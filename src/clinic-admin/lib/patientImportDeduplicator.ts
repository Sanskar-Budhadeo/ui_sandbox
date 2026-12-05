import { supabase } from '@/integrations/supabase/client';
import { normalizePhone as normalizePatientPhone, validatePhone } from '@/lib/phone';
import { classifyMatch, MatchLevel } from '@/lib/patientMatch';
import { parseImportDate as validateImportDate } from '@/lib/supabase-shared/importSafety';
import { validPatientAge } from '@/lib/supabase-shared/patient-dob-policy';

export interface RawImportPatientRow {
  index: number;
  clinicPatientId?: string;
  name: string;
  phone?: string;
  email?: string;
  birthDate?: string | null;
  rawBirthDate?: string | null;
  age?: number | null;
  gender?: string;
  language?: string;
  address?: string;
  occupation?: string;
  reference?: string;
  medicalConditions?: string[];
  allergies?: string[];
  resolution?: SharedPhoneResolution;
  familyRelation?: {
    relatedPatientId?: string;
    relatedRowIndex?: number;
    relatedPatientName?: string;
    relationType: FamilyRelationType;
  };
  familyLink?: {
    primaryProfileId: string;
    primaryPatientName?: string;
    relationship: FamilyRelationType;
  };
  [key: string]: any;
}

export type DeduplicationStatus = 'ready' | 'duplicate' | 'needs_review' | 'review_required' | 'invalid' | 'id_conflict';

export type SharedPhoneResolution =
  | 'same_person_skip'
  | 'new_family_member'
  | 'unrelated_new_profile'
  | 'skip_row';

export type FamilyRelationType =
  | 'spouse'
  | 'parent'
  | 'child'
  | 'sibling'
  | 'guardian'
  | 'other';

export interface RowReviewResolution {
  resolution: SharedPhoneResolution;
  relatedPatientId?: string;
  relatedRowIndex?: number;
  relatedPatientName?: string;
  relationType?: FamilyRelationType;
}

export interface ClinicPatientCandidate {
  profileId: string;
  name: string;
  clinicPatientId?: string;
  patientCode?: string;
  phone?: string;
  email?: string;
  birthDate?: string | null;
  gender?: string;
  matchHint?: MatchLevel;
}

export interface ClassifiedPatientRow extends RawImportPatientRow {
  status: DeduplicationStatus;
  statusReason: string;
  duplicateType?: 'patient_id_clinic' | 'patient_id_sheet' | 'phone_clinic' | 'phone_sheet' | 'email_clinic' | 'email_sheet';
  duplicateDetail?: string;
  matchedCandidates?: ClinicPatientCandidate[];
  sheetMatches?: { index: number; name: string; phone?: string; birthDate?: string | null }[];
  matchedPatientName?: string;
  matchedProfileId?: string;
  action: 'create' | 'create_family' | 'review' | 'skip';
  resolution?: SharedPhoneResolution;
  familyRelation?: {
    relatedPatientId?: string;
    relatedRowIndex?: number;
    relatedPatientName?: string;
    relationType: FamilyRelationType;
  };
  familyLink?: {
    primaryProfileId: string;
    primaryPatientName?: string;
    relationship: FamilyRelationType;
  };
  originalPatientId?: string;
  temporaryPatientId?: boolean;
  result?: 'success' | 'failed' | 'skipped';
  resultMessage?: string;
}

export interface ExistingClinicPatientIndex {
  existingPatientIds: Map<string, ClinicPatientCandidate>;
  existingPhones: Map<string, ClinicPatientCandidate[]>;
  existingEmails: Map<string, ClinicPatientCandidate[]>;
}

export interface DeduplicationSummary {
  total: number;
  ready: number;
  duplicates: number;
  needsReview: number;
  invalid: number;
  duplicateById: number;
  sharedPhone: number;
  conflictEmail: number;
  idConflicts: number;
}

export function normalizePhone(phone?: string | null): string {
  return normalizePatientPhone(phone);
}

export function normalizeId(id?: string | null): string {
  if (!id) return '';
  return String(id).trim().toLowerCase();
}

const normName = (s?: string | null) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Same person = same name, or same phone with the same first name. */
export function isSamePerson(r: { name?: string; phone?: string }, c: { name?: string; phone?: string }): boolean {
  const a = normName(r.name), b = normName(c.name);
  if (a && a === b) return true;
  const pa = normalizePhone(r.phone), pb = normalizePhone(c.phone);
  return validatePhone(pa).valid && pa === pb && !!a && a.split(' ')[0] === b.split(' ')[0];
}

/** Check a manually typed ID is free in the clinic and in the rest of the sheet. */
export function checkReplacementId(
  newId: string,
  rowIndex: number,
  rows: { index: number; clinicPatientId?: string; action?: string }[],
  existingIndex: ExistingClinicPatientIndex | null,
): string | null {
  const id = normalizeId(newId);
  if (!id) return 'Type an ID';
  const owner = existingIndex?.existingPatientIds.get(id);
  if (owner) return `${newId.trim()} already belongs to ${owner.name}`;
  const clash = rows.find((o) => o.index !== rowIndex && o.action !== 'skip' && normalizeId(o.clinicPatientId) === id);
  if (clash) return `${newId.trim()} is used by sheet row ${clash.index}`;
  return null;
}

/**
 * Fetch all existing patients linked to this clinic in fast paginated chunks (1000 at a time).
 * Uses stable sorting and fails closed if loading cannot complete.
 * Supports multiple candidate patients sharing a phone number.
 */
export async function fetchExistingClinicPatientIndex(
  clinicId: string
): Promise<ExistingClinicPatientIndex> {
  const existingPatientIds = new Map<string, ClinicPatientCandidate>();
  const existingPhones = new Map<string, ClinicPatientCandidate[]>();
  const existingEmails = new Map<string, ClinicPatientCandidate[]>();

  if (!clinicId) {
    return { existingPatientIds, existingPhones, existingEmails };
  }

  const PAGE_SIZE = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from('clinic_patient_relationships')
      .select(`
        clinic_patient_id,
        patient_code,
        patient_id,
        patient:profiles!clinic_patient_relationships_patient_id_fkey(
          id, full_name, phone, email, birth_date, gender, clinic_patient_id, patient_code
        )
      `)
      .eq('clinic_id', clinicId)
      .is('deleted_at', null)
      .order('patient_id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error('[patient-dedup] Error fetching clinic patient index:', error);
      throw new Error(`Failed to load clinic patient index: ${error.message || 'Database error'}`);
    }

    if (!data || data.length === 0) break;

    for (const row of data) {
      const p = row.patient as any;
      const profileId = row.patient_id || p?.id || '';
      const name = p?.full_name || 'Existing Patient';
      const candidate: ClinicPatientCandidate = {
        profileId,
        name,
        clinicPatientId: row.clinic_patient_id || p?.clinic_patient_id,
        patientCode: row.patient_code || p?.patient_code,
        phone: p?.phone,
        email: p?.email,
        birthDate: p?.birth_date,
        gender: p?.gender,
      };

      // Index by clinic_patient_id and patient_code
      const rawIds = [
        row.clinic_patient_id,
        row.patient_code,
        p?.clinic_patient_id,
        p?.patient_code,
      ].filter(Boolean);

      for (const rawId of rawIds) {
        const normId = normalizeId(rawId);
        if (normId && !existingPatientIds.has(normId)) {
          existingPatientIds.set(normId, candidate);
        }
      }

      // Index by 10-digit normalized phone (list of candidates)
      const normPhone = normalizePhone(p?.phone);
      if (validatePhone(normPhone).valid) {
        const list = existingPhones.get(normPhone) || [];
        if (!list.some((item) => item.profileId === profileId)) {
          list.push(candidate);
        }
        existingPhones.set(normPhone, list);
      }

      // Index by email (list of candidates)
      const normEmail = p?.email ? String(p.email).trim().toLowerCase() : '';
      if (normEmail && !normEmail.includes('medikno-temp.local')) {
        const list = existingEmails.get(normEmail) || [];
        if (!list.some((item) => item.profileId === profileId)) {
          list.push(candidate);
        }
        existingEmails.set(normEmail, list);
      }
    }

    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  return { existingPatientIds, existingPhones, existingEmails };
}

/**
 * Server-side scan: sends only the sheet's IDs/phones/emails and receives the matching clinic
 * patients plus the list of IDs already in use. Same index shape as the full fetch, far less data.
 */
export async function scanExistingClinicPatientIndex(
  clinicId: string,
  rows: { clinicPatientId?: string; phone?: string; email?: string }[],
): Promise<ExistingClinicPatientIndex> {
  const existingPatientIds = new Map<string, ClinicPatientCandidate>();
  const existingPhones = new Map<string, ClinicPatientCandidate[]>();
  const existingEmails = new Map<string, ClinicPatientCandidate[]>();
  if (!clinicId) return { existingPatientIds, existingPhones, existingEmails };

  const ids = [...new Set(rows.map((r) => normalizeId(r.clinicPatientId)).filter(Boolean))];
  const phones = [...new Set(rows.map((r) => normalizePhone(r.phone)).filter((p) => validatePhone(p).valid))];
  const emails = [...new Set(rows.map((r) => String(r.email || '').trim().toLowerCase()).filter(Boolean))];

  const { data, error } = await (supabase.rpc as any)('scan_patient_import_matches', {
    _clinic_id: clinicId, _ids: ids, _phones: phones, _emails: emails,
  });
  if (error) throw new Error(`Failed to load clinic patient index: ${error.message || 'Database error'}`);

  const candidates: ClinicPatientCandidate[] = (data?.candidates || []) as ClinicPatientCandidate[];
  const byId = new Map<string, ClinicPatientCandidate>();
  for (const c of candidates) {
    for (const raw of [c.clinicPatientId, c.patientCode]) {
      const n = normalizeId(raw);
      if (n && !byId.has(n)) byId.set(n, c);
    }
    const p = normalizePhone(c.phone);
    if (validatePhone(p).valid) existingPhones.set(p, [...(existingPhones.get(p) || []), c]);
    const e = c.email ? String(c.email).trim().toLowerCase() : '';
    if (e && !e.includes('medikno-temp.local')) existingEmails.set(e, [...(existingEmails.get(e) || []), c]);
  }
  // Every in-use ID is reserved; unmatched ones carry a placeholder owner.
  for (const raw of (data?.ids || []) as string[]) {
    const n = normalizeId(raw);
    if (n) existingPatientIds.set(n, byId.get(n) || { profileId: '', name: 'another patient', clinicPatientId: raw });
  }
  byId.forEach((c, n) => existingPatientIds.set(n, c));
  return { existingPatientIds, existingPhones, existingEmails };
}

/**
 * Filter and deduplicate uploaded patient rows:
 * 1. Exact duplicates: repeated Clinic Patient IDs in database or within the sheet.
 *    Marked as "duplicate" with "Will not be added again".
 * 2. Shared contacts: phone shared with existing clinic patient(s) or multiple rows in sheet,
 *    or email match. Marked as "needs_review" (NOT silently merged, NOT auto-skipped).
 * 3. Validation: missing name or missing valid contact info. Marked as "invalid".
 * 4. Clean new rows: completely new profiles marked as "ready".
 */
export function deduplicatePatientRows(
  rows: RawImportPatientRow[],
  existingIndex: ExistingClinicPatientIndex,
  options: { requireBirthDate?: boolean } = {}
): { classified: ClassifiedPatientRow[]; summary: DeduplicationSummary } {
  const sheetIds = new Map<string, number[]>();

  // Pre-pass to identify multiple rows sharing the same phone in the spreadsheet
  const sheetPhonesMap = new Map<string, { index: number; name: string; phone?: string; birthDate?: string | null }[]>();
  for (const r of rows) {
    const id = normalizeId(r.clinicPatientId);
    if (id) sheetIds.set(id, [...(sheetIds.get(id) ?? []), r.index]);
    const phone = normalizePhone(r.phone);
    if (validatePhone(phone).valid) {
      const list = sheetPhonesMap.get(phone) || [];
      list.push({ index: r.index, name: r.name, phone: r.phone, birthDate: r.birthDate });
      sheetPhonesMap.set(phone, list);
    }
  }

  const summary: DeduplicationSummary = {
    total: rows.length,
    ready: 0,
    duplicates: 0,
    needsReview: 0,
    invalid: 0,
    duplicateById: 0,
    sharedPhone: 0,
    conflictEmail: 0,
    idConflicts: 0,
  };

  const classified: ClassifiedPatientRow[] = rows.map((r) => {
    const name = (r.name || '').trim();
    const phone = normalizePhone(r.phone);
    const email = (r.email || '').trim().toLowerCase();
    const normId = normalizeId(r.clinicPatientId);

    // A repeated sheet ID is invalid for ALL occurrences, before clinic matching.
    const idRows = sheetIds.get(normId) ?? [];
    if (idRows.length > 1) {
      summary.invalid++;
      return {
        ...r,
        status: 'invalid',
        duplicateType: 'patient_id_sheet',
        duplicateDetail: normId,
        statusReason: `Patient ID ${String(r.clinicPatientId).trim()} is repeated in spreadsheet rows ${idRows.join(', ')} — correct the IDs in Excel and upload again`,
        action: 'skip',
      };
    }

    // 1. Validation check
    const suppliedBirthDate = String(r.rawBirthDate ?? r.birthDate ?? '').trim();
    if ((options.requireBirthDate && !suppliedBirthDate && !validPatientAge(r.age)) || (suppliedBirthDate && !validateImportDate(suppliedBirthDate))) {
      summary.invalid++;
      return {
        ...r,
        status: 'invalid',
        statusReason: suppliedBirthDate ? `Invalid date of birth: ${suppliedBirthDate}` : 'Date of birth is missing',
        action: 'skip',
      };
    }
    if (!name) {
      summary.invalid++;
      return {
        ...r,
        status: 'invalid',
        statusReason: 'Full Name is required',
        action: 'skip',
      };
    }

    if (!email && !validatePhone(phone).valid) {
      summary.invalid++;
      return {
        ...r,
        status: 'invalid',
        statusReason: 'Valid phone with country code or email is required',
        action: 'skip',
      };
    }

    if (String(r.phone ?? '').trim() && !validatePhone(phone).valid) {
      summary.invalid++;
      return { ...r, status: 'invalid', statusReason: 'Invalid phone number with country code', action: 'skip' };
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      summary.invalid++;
      return {
        ...r,
        status: 'invalid',
        statusReason: 'Invalid email address format',
        action: 'skip',
      };
    }

    // 2. Exact Duplicate Check (Patient ID)
    // Patient ID is an exact identity duplicate. Highlight as "Will not be added again".
    if (normId) {
      // 2a. Already exists in clinic
      const matchClinicId = existingIndex.existingPatientIds.get(normId);
      if (matchClinicId && !isSamePerson(r, matchClinicId)) {
        // Same ID but a different person: never skip — staff must pick a new ID.
        summary.idConflicts++;
        return {
          ...r,
          status: 'id_conflict',
          duplicateType: 'patient_id_clinic',
          duplicateDetail: normId,
          matchedPatientName: matchClinicId.name,
          matchedProfileId: matchClinicId.profileId,
          statusReason: `ID ${r.clinicPatientId} already belongs to ${matchClinicId.name} — give this patient a new ID`,
          action: 'review',
        };
      }
      if (matchClinicId) {
        summary.duplicates++;
        summary.duplicateById++;
        return {
          ...r,
          status: 'duplicate',
          duplicateType: 'patient_id_clinic',
          duplicateDetail: normId,
          matchedPatientName: matchClinicId.name,
          statusReason: `Already exists in clinic (Patient ID: ${r.clinicPatientId} · ${matchClinicId.name}) — will not be added again`,
          action: 'skip',
        };
      }

    }

    // 3. Shared Phone / Family Contact Check (Needs Review)
    // Phone alone is NOT an exact duplicate: families share numbers.
    // Same phone + same name + same DOB (or age within 1 year) = same person → skip.
    // Anything less certain goes to review (family link or new profile).
    if (validatePhone(phone).valid) {
      const clinicCandidates = existingIndex.existingPhones.get(phone) || [];
      const sheetSamePhone = sheetPhonesMap.get(phone) || [];
      const hasOtherSheetRowsWithPhone = sheetSamePhone.length > 1;

      const samePerson = clinicCandidates.find(
        (c) =>
          classifyMatch(
            { name: r.name, birthDate: r.birthDate, age: r.age ?? null },
            { full_name: c.name, birth_date: c.birthDate },
          ) === 'same_person',
      );
      if (samePerson) {
        summary.duplicates++;
        return {
          ...r,
          status: 'duplicate',
          duplicateType: 'phone_clinic',
          duplicateDetail: phone,
          matchedPatientName: samePerson.name,
          statusReason: `Same name, phone and date of birth/age as existing patient ${samePerson.name}${samePerson.patientCode ? ` (ID ${samePerson.patientCode})` : ''} — will not be added again`,
          action: 'skip',
        };
      }

      if (clinicCandidates.length > 0 || hasOtherSheetRowsWithPhone) {
        summary.needsReview++;
        summary.sharedPhone++;

        // Add matching hints (using classifyMatch as review hints, never auto-merge authority)
        const candidatesWithHints = clinicCandidates.map((c) => ({
          ...c,
          matchHint: classifyMatch(
            { name: r.name, birthDate: r.birthDate },
            { full_name: c.name, birth_date: c.birthDate }
          ),
        }));

        const otherSheetMatches = sheetSamePhone.filter((s) => s.index !== r.index);

        const reason =
          clinicCandidates.length > 0
            ? `Phone shared with ${clinicCandidates.length} existing patient(s) in clinic (${clinicCandidates.map((c) => c.name).join(', ')}) — review required`
            : `Phone shared with ${otherSheetMatches.length} other row(s) in spreadsheet — review required`;

        return {
          ...r,
          status: 'needs_review',
          duplicateType: clinicCandidates.length > 0 ? 'phone_clinic' : 'phone_sheet',
          duplicateDetail: phone,
          matchedCandidates: candidatesWithHints,
          sheetMatches: otherSheetMatches,
          statusReason: reason,
          action: 'review',
        };
      }
    }

    // 4. Conflicting Email Check (Needs Review)
    if (email) {
      const clinicEmailMatches = existingIndex.existingEmails.get(email) || [];
      if (clinicEmailMatches.length > 0) {
        summary.needsReview++;
        summary.conflictEmail++;
        const matched = clinicEmailMatches[0];
        return {
          ...r,
          status: 'needs_review',
          duplicateType: 'email_clinic',
          duplicateDetail: email,
          matchedCandidates: clinicEmailMatches,
          matchedPatientName: matched.name,
          statusReason: `Email matches existing clinic patient (${matched.name} · ${email}) — review required`,
          action: 'review',
        };
      }
    }

    // 5. Unique Clean Row — Will be added as completely new profile
    summary.ready++;
    return {
      ...r,
      status: 'ready',
      statusReason: 'Will be added',
      action: 'create',
    };
  });

  return { classified, summary };
}

/**
 * Pick new IDs that clash with nobody: not an existing clinic patient and not ANY ID
 * written in the uploaded sheet (including skipped/invalid rows that will be re-uploaded).
 * Letting the database auto-number instead caused a later upload's sheet IDs to be taken.
 */
export function pickSafeNewIds(
  count: number,
  sheetIds: (string | undefined | null)[],
  existing: ExistingClinicPatientIndex | null,
): string[] {
  const taken = new Set<string>([...(existing?.existingPatientIds.keys() ?? [])]);
  sheetIds.forEach((id) => { const n = normalizeId(id); if (n) taken.add(n); });
  let max = 0;
  let width = 0;
  taken.forEach((id) => {
    const numeric = id.replace(/a$/i, '');
    if (/^\d{1,15}$/.test(numeric)) { const v = Number(numeric); if (v > max) { max = v; width = numeric.length; } }
  });
  const out: string[] = [];
  let next = max + 1;
  while (out.length < count) {
    const id = `${String(next).padStart(width, '0')}A`;
    if (!taken.has(normalizeId(id))) { out.push(id); taken.add(normalizeId(id)); }
    next++;
  }
  return out;
}
