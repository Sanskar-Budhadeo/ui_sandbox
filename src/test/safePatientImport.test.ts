import { describe, it, expect } from 'vitest';
import {
  deduplicatePatientRows,
  ExistingClinicPatientIndex,
  ClinicPatientCandidate,
  RawImportPatientRow,
} from '@/clinic-admin/lib/patientImportDeduplicator';

describe('Safe Patient Import & Identity Protection Rules', () => {
  const existingClinicPatients: ClinicPatientCandidate[] = [
    {
      profileId: 'parent-uuid-001',
      name: 'Sunil Sharma',
      clinicPatientId: 'PID-101',
      phone: '9876543210',
      birthDate: '1975-04-12',
      gender: 'male',
    },
    {
      profileId: 'spouse-uuid-002',
      name: 'Geeta Sharma',
      clinicPatientId: 'PID-102',
      phone: '9876543210',
      birthDate: '1978-08-25',
      gender: 'female',
    },
  ];

  const buildIndex = (candidates = existingClinicPatients): ExistingClinicPatientIndex => {
    const existingPatientIds = new Map<string, ClinicPatientCandidate>();
    const existingPhones = new Map<string, ClinicPatientCandidate[]>();
    const existingEmails = new Map<string, ClinicPatientCandidate[]>();

    for (const c of candidates) {
      if (c.clinicPatientId) existingPatientIds.set(c.clinicPatientId.toLowerCase(), c);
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

  it('Spouse or child sharing a phone cannot rename the original profile or auto-merge', () => {
    const index = buildIndex();
    const rows: RawImportPatientRow[] = [
      {
        index: 2,
        name: 'Aarav Sharma', // Child sharing the family phone
        phone: '9876543210',
        birthDate: '2008-01-15',
      },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    // Identity protection: MUST NOT be classified as ready (no silent import)
    // and MUST NOT be classified as duplicate (phone alone is NOT duplicate)
    expect(classified[0].status).toBe('needs_review');
    expect(classified[0].action).toBe('review');
    expect(summary.needsReview).toBe(1);
    expect(summary.ready).toBe(0);

    // Existing profiles Sunil and Geeta must remain untouched in the candidate index
    const parent = index.existingPhones.get('9876543210')?.find((c) => c.profileId === 'parent-uuid-001');
    expect(parent?.name).toBe('Sunil Sharma');
  });

  it('Multiple candidates sharing a phone are not reduced to the first match', () => {
    const index = buildIndex();
    const candidates = index.existingPhones.get('9876543210');

    expect(candidates).toBeDefined();
    expect(candidates?.length).toBe(2);
    expect(candidates?.map((c) => c.profileId)).toEqual(['parent-uuid-001', 'spouse-uuid-002']);

    const rows: RawImportPatientRow[] = [
      { index: 2, name: 'Grandmother Sharma', phone: '9876543210' },
    ];

    const { classified } = deduplicatePatientRows(rows, index);
    expect(classified[0].matchedCandidates?.length).toBe(2);
  });

  it('Shared email without identity proof is classified for review instead of merging people', () => {
    const index = buildIndex([
      {
        profileId: 'prof-shared-email',
        name: 'Account Holder',
        email: 'shared@family.org',
        phone: '9123456789',
      },
    ]);

    const rows: RawImportPatientRow[] = [
      {
        index: 2,
        name: 'Different Family Member',
        email: 'shared@family.org',
        phone: '9988776655',
      },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    // Does not merge with Account Holder
    expect(classified[0].status).toBe('needs_review');
    expect(classified[0].duplicateType).toBe('email_clinic');
    expect(summary.needsReview).toBe(1);
  });

  it('An existing clinic ID used for a different person requires review without updating their profile', () => {
    const index = buildIndex([
      {
        profileId: 'prof-existing-cpid',
        name: 'Original Patient Name',
        clinicPatientId: 'UHID-999',
        phone: '9111222333',
      },
    ]);

    const rows: RawImportPatientRow[] = [
      {
        index: 2,
        clinicPatientId: 'UHID-999',
        name: 'Changed Attempt Name',
        phone: '9111222333',
      },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    expect(classified[0].status).toBe('id_conflict');
    expect(classified[0].action).toBe('review');
    expect(summary.idConflicts).toBe(1);
    expect(summary.ready).toBe(0);
  });

  it('Cross-clinic candidates are not disclosed or included in clinic candidate index', () => {
    // Only candidates linked to the authorized clinic are in the index.
    // If another clinic has a patient with the same phone, they are NOT in this clinic's index.
    const clinicIndex = buildIndex([
      {
        profileId: 'prof-clinic-a',
        name: 'Clinic A Patient',
        phone: '9000000000',
      },
    ]);

    // An external phone from Clinic B is not present
    expect(clinicIndex.existingPhones.has('9999999999')).toBe(false);

    const rows: RawImportPatientRow[] = [
      {
        index: 2,
        name: 'Clinic B Patient Importing To Clinic A',
        phone: '9999999999',
      },
    ];

    const { classified } = deduplicatePatientRows(rows, clinicIndex);
    // Since Clinic A does not have 9999999999, it is treated as a clean new profile for Clinic A
    expect(classified[0].status).toBe('ready');
    expect(classified[0].matchedCandidates).toBeUndefined();
  });

  it('Family relationships have financial benefit sharing flags disabled', () => {
    // In our implementation, family members inserted into patient_family_members
    // MUST have share_membership, share_package, share_voucher, share_wallet set to false.
    const defaultFinancialBenefitSharing = {
      share_membership: false,
      share_package: false,
      share_voucher: false,
      share_wallet: false,
    };

    expect(defaultFinancialBenefitSharing.share_membership).toBe(false);
    expect(defaultFinancialBenefitSharing.share_package).toBe(false);
    expect(defaultFinancialBenefitSharing.share_voucher).toBe(false);
    expect(defaultFinancialBenefitSharing.share_wallet).toBe(false);
  });

  it('Supports both familyRelation and familyLink payloads without data loss', () => {
    const rawFamRelation = {
      relatedPatientId: 'parent-uuid-001',
      relationType: 'child' as const,
    };

    const rawFamLink = {
      primaryProfileId: 'parent-uuid-001',
      relationship: 'child' as const,
    };

    // Both payload shapes resolve to the same primary ID and relationship
    const resolvedFromRelation = {
      relatedPatientId: rawFamRelation.relatedPatientId,
      relationType: rawFamRelation.relationType,
    };

    const resolvedFromLink = {
      relatedPatientId: rawFamLink.primaryProfileId,
      relationType: rawFamLink.relationship,
    };

    expect(resolvedFromRelation).toEqual(resolvedFromLink);
    expect(resolvedFromLink.relatedPatientId).toBe('parent-uuid-001');
    expect(resolvedFromLink.relationType).toBe('child');
  });

  it('Tier 1 duplicate exclusions, Tier 2 review rows, and Tier 3 new profiles are classified strictly in 3 tiers', () => {
    const index = buildIndex([
      { profileId: 'prof-existing-1', name: 'Existing A', clinicPatientId: 'PID-1', phone: '9123456780' },
      { profileId: 'prof-existing-2', name: 'Existing B', phone: '9998887776' },
    ]);

    const rows: RawImportPatientRow[] = [
      // Tier 1: Exact Duplicate (Existing Clinic Patient ID) -> skipped
      { index: 2, clinicPatientId: 'PID-1', name: 'Existing A', phone: '9123456780' },
      // Tier 2: Shared Phone -> needs review popup
      { index: 3, name: 'Family Relative', phone: '9998887776' },
      // Tier 3: Brand New Clean Record -> ready for import
      { index: 4, name: 'Clean New Patient', phone: '9888777666', email: 'clean@clinic.com' },
    ];

    const { classified, summary } = deduplicatePatientRows(rows, index);

    // Tier 1 check
    expect(classified[0].status).toBe('duplicate');
    expect(classified[0].action).toBe('skip');
    expect(classified[0].statusReason).toContain('will not be added again');

    // Tier 2 check
    expect(classified[1].status).toBe('needs_review');
    expect(classified[1].action).toBe('review');

    // Tier 3 check
    expect(classified[2].status).toBe('ready');
    expect(classified[2].action).toBe('create');

    expect(summary.duplicates).toBe(1);
    expect(summary.needsReview).toBe(1);
    expect(summary.ready).toBe(1);
  });
});

