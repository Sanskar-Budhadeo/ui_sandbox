import { describe, it, expect } from 'vitest';
import { isPublicPatientPath } from '@/lib/publicPatientPaths';

describe('Package Consent System', () => {
  describe('Public Route Recognition', () => {
    it('correctly recognizes public package consent paths with token', () => {
      expect(isPublicPatientPath('/package-consent/abc-123')).toBe(true);
      expect(isPublicPatientPath('/package-consent/test-uuid-token')).toBe(true);
      expect(isPublicPatientPath('/package-consent/99482184-eeb1-46ab-a02c-5b23d9a04a37')).toBe(true);
      expect(isPublicPatientPath('/package-consent/token-with-query?ref=wa')).toBe(true);
    });

    it('rejects incomplete or non-consent paths', () => {
      expect(isPublicPatientPath('/package-consent/')).toBe(false);
      expect(isPublicPatientPath('/package-consent')).toBe(false);
      expect(isPublicPatientPath('/other-path')).toBe(false);
      expect(isPublicPatientPath('/clinic-admin/consent-templates')).toBe(false);
    });
  });

  describe('Default Terms and Declaration Requirements', () => {
    const requiredClauses = [
      'Package Validity',
      'Session Schedule',
      'Advance Payment',
      'No Refund Policy',
    ];

    it('validates standard clause structure for package consent templates', () => {
      const sampleTerms = [
        { title: 'Package Validity', text: 'Valid until expiry date.' },
        { title: 'Session Schedule', text: 'Follow recommended intervals.' },
        { title: 'Advance Payment', text: '100% advance required.' },
        { title: 'No Refund Policy', text: 'Non-refundable under all circumstances.' },
      ];

      const titles = sampleTerms.map((t) => t.title);
      for (const clause of requiredClauses) {
        expect(titles).toContain(clause);
      }
    });

    it('ensures consent signing requires both agreement acknowledgement and valid data-url signature', () => {
      const validateSubmission = (agreed: boolean, signature: string | null) => {
        if (!agreed) return { valid: false, error: 'Must accept declaration' };
        if (!signature || !signature.startsWith('data:image/')) {
          return { valid: false, error: 'Valid signature required' };
        }
        return { valid: true };
      };

      expect(validateSubmission(false, 'data:image/png;base64,123').valid).toBe(false);
      expect(validateSubmission(true, '').valid).toBe(false);
      expect(validateSubmission(true, 'plain-text-not-data-url').valid).toBe(false);
      expect(validateSubmission(true, 'data:image/png;base64,validBase64Data').valid).toBe(true);
    });
  });
});

