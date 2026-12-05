import { describe, it, expect, vi } from 'vitest';
import {
  deduplicatePatientRows,
  fetchExistingClinicPatientIndex,
  ExistingClinicPatientIndex,
  RawImportPatientRow,
  ClinicPatientCandidate,
} from './patientImportDeduplicator';
import { supabase } from '@/integrations/supabase/client';

describe('patientImportDeduplicator', () => {
  const mockClinicId = 'clinic-111';

  const buildMockIndex = (
    candidates: ClinicPatientCandidate[] = []
  ): ExistingClinicPatientIndex => {
    const existingPatientIds = new Map<string, ClinicPatientCandidate>();
    const existingPhones = new Map<string, ClinicPatientCandidate[]>();
    const existingEmails = new Map<string, ClinicPatientCandidate[]>();

    for (const c of candidates) {
      if (c.clinicPatientId) {
        existingPatientIds.set(c.clinicPatientId.toLowerCase(), c);
      }
      if (c.patientCode) {
        existingPatientIds.set(c.patientCode.toLowerCase(), c);
      }
      if (c.phone) {
        const normP = c.phone.replace(/\D+/g, '').slice(-10);
        const list = existingPhones.get(normP) || [];
        list.push(c);
        existingPhones.set(normP, list);
      }
      if (c.email) {
        const normE = c.email.toLowerCase().trim();
        const list = existingEmails.get(normE) || [];
        list.push(c);
        existingEmails.set(normE, list);
      }
    }

    return { existingPatientIds, existingPhones, existingEmails };
  };

  it('1. Exact duplicate Patient ID in clinic is classified as duplicate (Will not be added again)', () => {
    const index = buildMockIndex([
      { profileId: 'prof-1', name: 'Ravi Kumar', clinicPatientId: 'PID-001', phone: '9876543210' },
    ]);

    const rows: RawImportPatientRow[] = [
      {
        index: 2,
        clinicPatientId: 'PID-001',
        name: 'Ravi Kumar Updated',
        phone: '9876543210',
      },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified[0].status).toBe('duplicate');
    expect(classified[0].duplicateType).toBe('patient_id_clinic');
    expect(classified[0].statusReason).toContain('will not be added again');
    expect(classified[0].action).toBe('skip');
    expect(summary.duplicates).toBe(1);
    expect(summary.duplicateById).toBe(1);
    expect(summary.ready).toBe(0);
  });

  it('2. Repeated spreadsheet IDs invalidate both patients, including the first row', () => {
    const index = buildMockIndex([]);

    const rows: RawImportPatientRow[] = [
      { index: 2, clinicPatientId: 'PID-NEW-1', name: 'Alice Smith', phone: '9111111111' },
      { index: 3, clinicPatientId: 'PID-NEW-1', name: 'Alice Duplicate', phone: '9222222222' },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified.map((r) => r.status)).toEqual(['invalid', 'invalid']);
    expect(classified.map((r) => r.action)).toEqual(['skip', 'skip']);
    expect(classified[1].duplicateType).toBe('patient_id_sheet');
    expect(summary.invalid).toBe(2);
    expect(summary.duplicates).toBe(0);
    expect(summary.ready).toBe(0);
  });

  it('detects repeated IDs before clinic conflicts, ignoring surrounding spaces and case', () => {
    const index = buildMockIndex([
      { profileId: 'existing', name: 'Existing Person', clinicPatientId: 'PID-001' },
    ]);
    const { classified, summary } = deduplicatePatientRows([
      { index: 2, clinicPatientId: ' PID-001 ', name: 'Existing Person', phone: '9876543210' },
      { index: 3, clinicPatientId: 'pid-001', name: 'Another Person', phone: '9222222222' },
      { index: 4, clinicPatientId: 'Pid-001', name: 'Third Person', email: 'third@example.com' },
    ], index);
    expect(classified.every((r) => r.status === 'invalid' && r.duplicateType === 'patient_id_sheet')).toBe(true);
    expect(summary.invalid).toBe(3);
    expect(summary.idConflicts).toBe(0);
    expect(summary.duplicates).toBe(0);
  });

  it('does not treat blank generated IDs as repeated and allows corrected unique IDs', () => {
    const rows = [
      { index: 2, clinicPatientId: '', name: 'First Person', email: 'first@example.com' },
      { index: 3, name: 'Second Person', email: 'second@example.com' },
      { index: 4, clinicPatientId: 'PID-1', name: 'Third Person', email: 'third@example.com' },
      { index: 5, clinicPatientId: 'PID-2', name: 'Fourth Person', email: 'fourth@example.com' },
    ];
    expect(deduplicatePatientRows(rows, buildMockIndex()).summary.ready).toBe(4);
  });

  it('3. Multiple candidates sharing a phone in the clinic are preserved in candidate list (not reduced to first match)', () => {
    const parentCandidate: ClinicPatientCandidate = {
      profileId: 'prof-p',
      name: 'Sunil Sharma',
      clinicPatientId: 'PID-SUNIL',
      phone: '9876543210',
      birthDate: '1970-01-01',
    };
    const spouseCandidate: ClinicPatientCandidate = {
      profileId: 'prof-s',
      name: 'Geeta Sharma',
      clinicPatientId: 'PID-GEETA',
      phone: '9876543210',
      birthDate: '1974-05-12',
    };

    const index = buildMockIndex([parentCandidate, spouseCandidate]);

    // Ensure index preserved both candidates for the phone number
    expect(index.existingPhones.get('9876543210')?.length).toBe(2);

    const rows: RawImportPatientRow[] = [
      {
        index: 2,
        name: 'Aarav Sharma', // Child sharing parents' phone
        phone: '9876543210',
        birthDate: '2005-09-20',
      },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified[0].status).toBe('needs_review');
    expect(classified[0].action).toBe('review');
    expect(classified[0].matchedCandidates?.length).toBe(2);
    expect(classified[0].matchedCandidates?.map((c) => c.name)).toEqual(['Sunil Sharma', 'Geeta Sharma']);
    expect(summary.needsReview).toBe(1);
    expect(summary.ready).toBe(0);
    expect(summary.duplicates).toBe(0);
  });

  it('4. Phone shared without ID match is classified as needs_review, NOT duplicate and NOT ready', () => {
    const index = buildMockIndex([
      { profileId: 'prof-1', name: 'John Doe', phone: '9876543210' },
    ]);

    const rows: RawImportPatientRow[] = [
      { index: 2, name: 'Jane Doe', phone: '9876543210' },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified[0].status).toBe('needs_review');
    expect(classified[0].action).toBe('review');
    expect(summary.needsReview).toBe(1);
    expect(summary.duplicates).toBe(0);
    expect(summary.ready).toBe(0);
  });

  it('5. Phone shared within the spreadsheet without clinic match is classified as needs_review', () => {
    const index = buildMockIndex([]);

    const rows: RawImportPatientRow[] = [
      { index: 2, name: 'Husband', phone: '9988776655' },
      { index: 3, name: 'Wife', phone: '9988776655' },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified[0].status).toBe('needs_review');
    expect(classified[1].status).toBe('needs_review');
    expect(classified[0].sheetMatches?.length).toBe(1);
    expect(classified[0].sheetMatches?.[0].name).toBe('Wife');
    expect(summary.needsReview).toBe(2);
  });

  it('6. Email match without ID is classified as needs_review (does not merge silently)', () => {
    const index = buildMockIndex([
      { profileId: 'prof-9', name: 'Existing User', email: 'family@example.com', phone: '9111222333' },
    ]);

    const rows: RawImportPatientRow[] = [
      { index: 2, name: 'Family Member Two', email: 'family@example.com', phone: '9444555666' },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified[0].status).toBe('needs_review');
    expect(classified[0].duplicateType).toBe('email_clinic');
    expect(summary.needsReview).toBe(1);
  });

  it('7. Unique clean rows are classified as ready', () => {
    const index = buildMockIndex([
      { profileId: 'prof-1', name: 'Other Patient', phone: '9111111111' },
    ]);

    const rows: RawImportPatientRow[] = [
      { index: 2, name: 'Brand New Patient', phone: '9222222222', email: 'new@example.com' },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified[0].status).toBe('ready');
    expect(classified[0].action).toBe('create');
    expect(summary.ready).toBe(1);
    expect(summary.duplicates).toBe(0);
    expect(summary.needsReview).toBe(0);
  });

  it('8. Invalid rows (missing name, missing contacts, bad email format) are classified as invalid', () => {
    const index = buildMockIndex([]);

    const rows: RawImportPatientRow[] = [
      { index: 2, name: '', phone: '9876543210' }, // Missing name
      { index: 3, name: 'No Contact Patient', phone: '', email: '' }, // Missing phone and email
      { index: 4, name: 'Bad Email Patient', phone: '', email: 'not-an-email' }, // Bad email
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified[0].status).toBe('invalid');
    expect(classified[0].statusReason).toBe('Full Name is required');
    expect(classified[1].status).toBe('invalid');
    expect(classified[1].action).toBe('skip');
    expect(classified[2].status).toBe('invalid');
    expect(classified[2].statusReason).toBe('Invalid email address format');
    expect(summary.invalid).toBe(3);
  });

  it('9. fetchExistingClinicPatientIndex fails closed (throws error) if query fails', async () => {
    const fromSpy = vi.spyOn(supabase, 'from').mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Database connection timeout' },
      }),
    } as any);

    await expect(fetchExistingClinicPatientIndex(mockClinicId)).rejects.toThrow(
      'Failed to load clinic patient index: Database connection timeout'
    );

    fromSpy.mockRestore();
  });
});
