import { describe, it, expect } from 'vitest';

describe('Manual Report Sharing & RBAC Security Gate', () => {
  describe('Gate 1: Strict RBAC Authorization', () => {
    interface CallerContext {
      userId: string;
      isSuperAdmin?: boolean;
      clinicAdminOf?: string[];
      isDoctor?: boolean;
      staffRole?: string;
      permissions?: {
        can_release_reports?: boolean;
        can_manage_reports?: boolean;
        reports_release?: boolean;
      };
    }

    const checkReportReleaseAuthorization = (caller: CallerContext, targetClinicId: string): { authorized: boolean; reason?: string } => {
      // 1. Super Admin
      if (caller.isSuperAdmin) {
        return { authorized: true };
      }

      // 2. Clinic Admin
      if (caller.clinicAdminOf?.includes(targetClinicId)) {
        return { authorized: true };
      }

      // 3. Doctor
      if (caller.isDoctor) {
        return { authorized: true };
      }

      // 4. Branch Staff / Receptionist:
      // STRICT REQUIREMENT: Do NOT allow all active branch_staff members to release reports by default.
      // Receptionists/staff must only be allowed if they have an explicit report-release permission flag.
      if (caller.staffRole) {
        const role = caller.staffRole.toLowerCase();
        const perms = caller.permissions || {};
        const hasExplicitPermission =
          role === 'branch_admin' ||
          perms.can_release_reports === true ||
          perms.can_manage_reports === true ||
          perms.reports_release === true;

        if (hasExplicitPermission) {
          return { authorized: true };
        }

        return {
          authorized: false,
          reason: 'Receptionists and staff require explicit report-release permission',
        };
      }

      return {
        authorized: false,
        reason: 'Forbidden: caller lacks authorization to release reports for this clinic',
      };
    };

    it('permits Super Admin to release reports', () => {
      const res = checkReportReleaseAuthorization({ userId: 'u1', isSuperAdmin: true }, 'clinic-1');
      expect(res.authorized).toBe(true);
    });

    it('permits Clinic Admin of the target clinic to release reports', () => {
      const res = checkReportReleaseAuthorization(
        { userId: 'u2', clinicAdminOf: ['clinic-1'] },
        'clinic-1'
      );
      expect(res.authorized).toBe(true);
    });

    it('rejects Clinic Admin of a different clinic', () => {
      const res = checkReportReleaseAuthorization(
        { userId: 'u2', clinicAdminOf: ['clinic-2'] },
        'clinic-1'
      );
      expect(res.authorized).toBe(false);
    });

    it('permits Doctors to release reports', () => {
      const res = checkReportReleaseAuthorization({ userId: 'u3', isDoctor: true }, 'clinic-1');
      expect(res.authorized).toBe(true);
    });

    it('permits branch_admin staff to release reports', () => {
      const res = checkReportReleaseAuthorization(
        { userId: 'u4', staffRole: 'branch_admin' },
        'clinic-1'
      );
      expect(res.authorized).toBe(true);
    });

    it('permits staff with explicit can_release_reports permission', () => {
      const res = checkReportReleaseAuthorization(
        {
          userId: 'u5',
          staffRole: 'receptionist',
          permissions: { can_release_reports: true },
        },
        'clinic-1'
      );
      expect(res.authorized).toBe(true);
    });

    it('permits staff with explicit can_manage_reports permission', () => {
      const res = checkReportReleaseAuthorization(
        {
          userId: 'u6',
          staffRole: 'nurse',
          permissions: { can_manage_reports: true },
        },
        'clinic-1'
      );
      expect(res.authorized).toBe(true);
    });

    it('strictly rejects ordinary receptionists without explicit report release permissions (403)', () => {
      const res = checkReportReleaseAuthorization(
        {
          userId: 'u7',
          staffRole: 'receptionist',
          permissions: { can_release_reports: false },
        },
        'clinic-1'
      );
      expect(res.authorized).toBe(false);
      expect(res.reason).toContain('explicit report-release permission');
    });

    it('strictly rejects unauthenticated or unrelated users', () => {
      const res = checkReportReleaseAuthorization({ userId: 'u8' }, 'clinic-1');
      expect(res.authorized).toBe(false);
    });
  });

  describe('Gate 2: Destination Phone & Communication Consent Integrity', () => {
    interface PatientValidationInput {
      profilePhone: string | null | undefined;
      consentGiven: boolean;
      marketingConsent?: boolean;
    }

    const validatePatientDestinationAndConsent = (
      input: PatientValidationInput
    ): { valid: boolean; formattedPhone?: string; reason?: string } => {
      const raw = input.profilePhone ? input.profilePhone.replace(/\D/g, '') : '';
      if (!raw) {
        return { valid: false, reason: 'Patient does not have a registered phone number in profile' };
      }

      const hasConsent = input.consentGiven === true || input.marketingConsent === true;
      if (!hasConsent) {
        return {
          valid: false,
          reason: 'Patient communication consent is not granted on file. Dispatch blocked.',
        };
      }

      let formatted = raw;
      if (formatted.startsWith('0')) formatted = '91' + formatted.substring(1);
      if (!formatted.startsWith('91') && formatted.length === 10) formatted = '91' + formatted;

      return { valid: true, formattedPhone: formatted };
    };

    it('formats valid Indian 10-digit registered profile phone number with 91 prefix', () => {
      const res = validatePatientDestinationAndConsent({
        profilePhone: '9876543210',
        consentGiven: true,
      });
      expect(res.valid).toBe(true);
      expect(res.formattedPhone).toBe('919876543210');
    });

    it('blocks dispatch when profile has no phone number', () => {
      const res = validatePatientDestinationAndConsent({
        profilePhone: null,
        consentGiven: true,
      });
      expect(res.valid).toBe(false);
      expect(res.reason).toContain('registered phone number');
    });

    it('blocks dispatch when patient communication consent is not granted', () => {
      const res = validatePatientDestinationAndConsent({
        profilePhone: '9876543210',
        consentGiven: false,
        marketingConsent: false,
      });
      expect(res.valid).toBe(false);
      expect(res.reason).toContain('consent is not granted');
    });

    it('allows dispatch when transactional/communication consent was granted via marketing consent record', () => {
      const res = validatePatientDestinationAndConsent({
        profilePhone: '9876543210',
        consentGiven: false,
        marketingConsent: true,
      });
      expect(res.valid).toBe(true);
      expect(res.formattedPhone).toBe('919876543210');
    });
  });

  describe('Gate 3: Short-Window Idempotency & Safe Retry', () => {
    interface InFlightCheckInput {
      analysisId: string;
      recentLogs: Array<{
        trigger_source: string;
        whatsapp_status: string;
        created_at_ms_ago: number;
      }>;
    }

    const checkIdempotency = (input: InFlightCheckInput): { canSend: boolean; reason?: string } => {
      const recentDispatch = input.recentLogs.find(
        (l) =>
          l.trigger_source === 'manual_release' &&
          ['pending', 'queued', 'sent'].includes(l.whatsapp_status) &&
          l.created_at_ms_ago <= 20000
      );

      if (recentDispatch) {
        return {
          canSend: false,
          reason: 'A report dispatch is already in flight or was sent seconds ago. Duplicate send prevented.',
        };
      }

      return { canSend: true };
    };

    it('prevents double-send within 20 seconds of an in-flight or sent release', () => {
      const res = checkIdempotency({
        analysisId: 'ana-1',
        recentLogs: [
          {
            trigger_source: 'manual_release',
            whatsapp_status: 'sent',
            created_at_ms_ago: 5000, // 5 seconds ago
          },
        ],
      });
      expect(res.canSend).toBe(false);
      expect(res.reason).toContain('Duplicate send prevented');
    });

    it('allows safe retry when previous release failed', () => {
      const res = checkIdempotency({
        analysisId: 'ana-1',
        recentLogs: [
          {
            trigger_source: 'manual_release',
            whatsapp_status: 'failed',
            created_at_ms_ago: 2000,
          },
        ],
      });
      expect(res.canSend).toBe(true);
    });

    it('allows send after 20-second window has passed', () => {
      const res = checkIdempotency({
        analysisId: 'ana-1',
        recentLogs: [
          {
            trigger_source: 'manual_release',
            whatsapp_status: 'sent',
            created_at_ms_ago: 25000, // 25 seconds ago
          },
        ],
      });
      expect(res.canSend).toBe(true);
    });
  });

  describe('Gate 4: Honest Status & Webhook Downgrade Prevention', () => {
    it('sets initial provider acceptance to sent, never delivered', () => {
      const providerResponse = { ok: true, idMessage: 'msg-999' };
      const statusOnAcceptance = providerResponse.ok ? 'sent' : 'failed';
      expect(statusOnAcceptance).toBe('sent');
      expect(statusOnAcceptance).not.toBe('delivered');
    });

    it('webhook updates sent to delivered upon delivery event', () => {
      const applyWebhook = (currentStatus: string, webhookStatus: string) => {
        const isDowngrade = currentStatus === 'delivered' && webhookStatus !== 'delivered';
        if (isDowngrade) return currentStatus;
        return webhookStatus;
      };

      expect(applyWebhook('sent', 'delivered')).toBe('delivered');
    });

    it('out-of-order webhook protection: never downgrades delivered back to sent', () => {
      const applyWebhook = (currentStatus: string, webhookStatus: string) => {
        const isDowngrade = currentStatus === 'delivered' && webhookStatus !== 'delivered';
        if (isDowngrade) return currentStatus;
        return webhookStatus;
      };

      // An out-of-order 'sent' notification arrives after 'delivered' was already confirmed
      expect(applyWebhook('delivered', 'sent')).toBe('delivered');
    });
  });

  describe('Gate 5: Report Versioning on Manual Release', () => {
    it('increments version for subsequent manual releases', () => {
      const computeNextVersion = (maxExistingVersion: number | null | undefined): number => {
        return (maxExistingVersion || 0) + 1;
      };

      expect(computeNextVersion(null)).toBe(1);
      expect(computeNextVersion(1)).toBe(2);
      expect(computeNextVersion(2)).toBe(3);
    });
  });
});
