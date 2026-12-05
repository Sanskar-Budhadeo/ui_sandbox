import { describe, it, expect } from 'vitest';
import {
  validateIndianGstin,
  validatePharmacyBillingForm,
  INDIAN_GSTIN_REGEX,
  type PharmacyBillingConfig,
} from '@/hooks/usePharmacyBillingConfig';
import { resolveSettingsLocation } from '@/clinic-admin/lib/settingsNavigation';

describe('Pharmacy Billing Configuration & Indian GSTIN Validation', () => {
  describe('Indian GSTIN format & state code validation', () => {
    it('accepts valid 15-character GSTINs with valid state codes (01–38, 97, 99)', () => {
      // 27: Maharashtra
      expect(validateIndianGstin('27AAAAA0000A1Z5').isValid).toBe(true);
      // 07: Delhi
      expect(validateIndianGstin('07ABCDE1234F1Z9').isValid).toBe(true);
      // 01: Jammu & Kashmir
      expect(validateIndianGstin('01AAAAA0000A1Z5').isValid).toBe(true);
      // 38: Ladakh
      expect(validateIndianGstin('38AAAAA0000A1Z5').isValid).toBe(true);
      // 97: Other Territory
      expect(validateIndianGstin('97AAAAA0000A1Z5').isValid).toBe(true);
      // 99: Centre Jurisdiction / Non-resident
      expect(validateIndianGstin('99AAAAA0000A1Z5').isValid).toBe(true);
    });

    it('normalizes whitespace and lowercase characters', () => {
      const res = validateIndianGstin('  27aaaaa0000a1z5  ');
      expect(res.isValid).toBe(true);
    });

    it('rejects empty or whitespace-only inputs', () => {
      expect(validateIndianGstin('').isValid).toBe(false);
      expect(validateIndianGstin('   ').error).toBe('GSTIN is required');
    });

    it('rejects strings that are not exactly 15 characters', () => {
      const shortRes = validateIndianGstin('27AAAAA0000A1Z');
      expect(shortRes.isValid).toBe(false);
      expect(shortRes.error).toBe('GSTIN must be exactly 15 characters');

      const longRes = validateIndianGstin('27AAAAA0000A1Z5X');
      expect(longRes.isValid).toBe(false);
      expect(longRes.error).toBe('GSTIN must be exactly 15 characters');
    });

    it('rejects invalid state codes (e.g. 00, 39, 45, 96, 98)', () => {
      const invalidStates = ['00', '39', '45', '96', '98'];
      for (const st of invalidStates) {
        const res = validateIndianGstin(`${st}AAAAA0000A1Z5`);
        expect(res.isValid).toBe(false);
        expect(res.error).toContain('Invalid Indian state code');
      }
    });

    it('rejects invalid PAN structure or missing 14th character "Z"', () => {
      // 14th char is 'A' instead of 'Z'
      const wrongZ = validateIndianGstin('27AAAAA0000A1A5');
      expect(wrongZ.isValid).toBe(false);
      expect(wrongZ.error).toContain('Invalid GSTIN format');

      // 4th char of PAN should be an alphabet, but is a number
      const wrongPan = validateIndianGstin('27AAA1A0000A1Z5');
      expect(wrongPan.isValid).toBe(false);
      expect(wrongPan.error).toContain('Invalid GSTIN format');
    });
  });

  describe('Form validation for Option A vs Option B', () => {
    it('passes validation for Option A (Same Entity / GSTIN) without separate pharmacy fields', () => {
      const optionA: Partial<PharmacyBillingConfig> = {
        clinic_id: '11111111-1111-1111-1111-111111111111',
        is_separate_entity: false,
      };

      const result = validatePharmacyBillingForm(optionA);
      expect(result.isValid).toBe(true);
      expect(Object.keys(result.errors)).toHaveLength(0);
    });

    it('enforces mandatory fields for Option B (Different Entity / Separate GSTIN)', () => {
      const incompleteOptionB: Partial<PharmacyBillingConfig> = {
        clinic_id: '11111111-1111-1111-1111-111111111111',
        is_separate_entity: true,
        pharmacy_business_name: '',
        pharmacy_gstin: '',
        drug_license_number: '',
        pharmacy_registered_address: '',
      };

      const result = validatePharmacyBillingForm(incompleteOptionB);
      expect(result.isValid).toBe(false);
      expect(result.errors.pharmacy_business_name).toBeDefined();
      expect(result.errors.pharmacy_gstin).toBeDefined();
      expect(result.errors.drug_license_number).toBeDefined();
      expect(result.errors.pharmacy_registered_address).toBeDefined();
    });

    it('requires financial_account_id when separate_bank_settlement is enabled in Option B', () => {
      const optionBWithSeparateBank: Partial<PharmacyBillingConfig> = {
        clinic_id: '11111111-1111-1111-1111-111111111111',
        is_separate_entity: true,
        pharmacy_business_name: 'Apex Care Pharmacy LLP',
        pharmacy_gstin: '27AAAAA0000A1Z5',
        drug_license_number: 'DL-MH-123456',
        pharmacy_registered_address: '123 Health Ave, Mumbai',
        separate_bank_settlement: true,
        financial_account_id: null,
      };

      const result = validatePharmacyBillingForm(optionBWithSeparateBank);
      expect(result.isValid).toBe(false);
      expect(result.errors.financial_account_id).toBe(
        'Bank account is required when separate bank settlement is enabled'
      );

      // Now supply a valid account ID
      const resolved = validatePharmacyBillingForm({
        ...optionBWithSeparateBank,
        financial_account_id: '22222222-2222-2222-2222-222222222222',
      });
      expect(resolved.isValid).toBe(true);
      expect(Object.keys(resolved.errors)).toHaveLength(0);
    });

    it('does not require financial_account_id if separate_bank_settlement is false in Option B', () => {
      const optionBWithoutSeparateBank: Partial<PharmacyBillingConfig> = {
        clinic_id: '11111111-1111-1111-1111-111111111111',
        is_separate_entity: true,
        pharmacy_business_name: 'Apex Care Pharmacy LLP',
        pharmacy_gstin: '27AAAAA0000A1Z5',
        drug_license_number: 'DL-MH-123456',
        pharmacy_registered_address: '123 Health Ave, Mumbai',
        separate_bank_settlement: false,
        financial_account_id: null,
      };

      const result = validatePharmacyBillingForm(optionBWithoutSeparateBank);
      expect(result.isValid).toBe(true);
      expect(Object.keys(result.errors)).toHaveLength(0);
    });
  });

  describe('Settings Hub navigation for Pharmacy Billing', () => {
    it('resolves pharmacy-billing subtab under billing group', () => {
      const params = new URLSearchParams('tab=billing&sub=pharmacy-billing');
      const location = resolveSettingsLocation(params);

      expect(location.group.id).toBe('billing');
      expect(location.section).toBe('pharmacy-billing');
    });

    it('resolves legacy alias "pharmacy-billing" and "pharmacy-gstin"', () => {
      const params1 = new URLSearchParams('tab=pharmacy-billing');
      const loc1 = resolveSettingsLocation(params1);
      expect(loc1.group.id).toBe('billing');
      expect(loc1.section).toBe('pharmacy-billing');

      const params2 = new URLSearchParams('tab=pharmacy-gstin');
      const loc2 = resolveSettingsLocation(params2);
      expect(loc2.group.id).toBe('billing');
      expect(loc2.section).toBe('pharmacy-billing');
    });
  });
});
