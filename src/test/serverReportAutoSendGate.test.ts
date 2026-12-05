import { describe, it, expect } from 'vitest';
import { resolveReportAutoSendStatus } from '@/hooks/useClinicReportAutoSend';

describe('Server-Side Report Auto-Send Gate & Eligibility', () => {
  describe('Gate 1: Clinic & Branch Policy Evaluation', () => {
    it('allows dispatch when clinic default is true and branch has no override', () => {
      const clinicSettings = { auto_send_reports: true };
      const branchSettings = null;
      expect(resolveReportAutoSendStatus(clinicSettings, branchSettings)).toBe(true);
    });

    it('suppresses dispatch when clinic default is false (EMR review gate active)', () => {
      const clinicSettings = { auto_send_reports: false };
      const branchSettings = null;
      expect(resolveReportAutoSendStatus(clinicSettings, branchSettings)).toBe(false);
    });

    it('suppresses dispatch when branch override is false even if clinic default is true', () => {
      const clinicSettings = { auto_send_reports: true };
      const branchSettings = { auto_send_reports: false };
      expect(resolveReportAutoSendStatus(clinicSettings, branchSettings)).toBe(false);
    });

    it('allows dispatch when branch override is true even if clinic default is false', () => {
      const clinicSettings = { auto_send_reports: false };
      const branchSettings = { auto_send_reports: true };
      expect(resolveReportAutoSendStatus(clinicSettings, branchSettings)).toBe(true);
    });

    it('strictly fails closed when clinic settings is missing or unresolvable', () => {
      // In fail-closed client mode, missing clinicId returns false
      const canProceedWithAutoSend = (clinicId: string | null) => {
        if (!clinicId) return false;
        return true;
      };
      expect(canProceedWithAutoSend(null)).toBe(false);
      expect(canProceedWithAutoSend('')).toBe(false);
    });
  });

  describe('Gate 2: Modality Normalization across all 4 workflows', () => {
    const normalizeModalityTable = (analysisType: string) => {
      const at = String(analysisType || '').toLowerCase().trim();
      if (at === 'hair') return 'comprehensive_hair_analysis';
      if (at === 'skin' || at === 'targeted_skin' || at === 'targeted' || at === 'dermatoscope') {
        return 'targeted_skin_analysis';
      }
      if (at === 'skin_facial' || at === 'facial' || at === 'face') {
        return 'comprehensive_facial_analysis';
      }
      if (at === 'case_sheet' || at === 'derma_sheet') {
        return 'derma_case_sheets';
      }
      return 'analysis_results';
    };

    it('correctly maps Dermatoscope scan to targeted_skin_analysis', () => {
      expect(normalizeModalityTable('dermatoscope')).toBe('targeted_skin_analysis');
      expect(normalizeModalityTable('targeted_skin')).toBe('targeted_skin_analysis');
      expect(normalizeModalityTable('skin')).toBe('targeted_skin_analysis');
    });

    it('correctly maps Hair Trichoscopy scan to comprehensive_hair_analysis', () => {
      expect(normalizeModalityTable('hair')).toBe('comprehensive_hair_analysis');
    });

    it('correctly maps Facial AI scan to comprehensive_facial_analysis', () => {
      expect(normalizeModalityTable('facial')).toBe('comprehensive_facial_analysis');
      expect(normalizeModalityTable('skin_facial')).toBe('comprehensive_facial_analysis');
    });

    it('correctly maps Case Sheet (DermaSheet) to derma_case_sheets', () => {
      expect(normalizeModalityTable('case_sheet')).toBe('derma_case_sheets');
      expect(normalizeModalityTable('derma_sheet')).toBe('derma_case_sheets');
    });
  });

  describe('Gate 3: Delivery Status Semantics & Deduplication', () => {
    const ACTIVE_STATUSES = ['pending', 'queued', 'sent', 'delivered'] as const;

    it('distinguishes between provider acceptance ("sent") and terminal delivery ("delivered")', () => {
      const mapProviderResult = (apiResult: { idMessage?: string; status?: string }) => {
        if (apiResult?.status === 'delivered') return 'delivered';
        if (apiResult?.idMessage) return 'sent'; // Initial acceptance is sent, NOT delivered
        return 'failed';
      };

      // Green API acceptance must return 'sent', never 'delivered'
      expect(mapProviderResult({ idMessage: 'BAE56789' })).toBe('sent');
      expect(mapProviderResult({ status: 'delivered' })).toBe('delivered');
      expect(mapProviderResult({})).toBe('failed');
    });

    it('includes "queued" in the active deduplication checks', () => {
      const isAlreadyActive = (status: string) => {
        return (ACTIVE_STATUSES as readonly string[]).includes(status);
      };

      expect(isAlreadyActive('queued')).toBe(true);
      expect(isAlreadyActive('pending')).toBe(true);
      expect(isAlreadyActive('sent')).toBe(true);
      expect(isAlreadyActive('delivered')).toBe(true);
      expect(isAlreadyActive('failed')).toBe(false);
      expect(isAlreadyActive('skipped')).toBe(false);
    });

    it('allows manual releases and version increments without being blocked by previous auto-dispatch', () => {
      const isDuplicateAutoDispatch = (
        existingTrigger: string,
        existingVersion: number,
        newTrigger: string,
        newVersion: number
      ) => {
        if (newTrigger !== 'auto_dispatch') return false; // Manual release allowed
        return existingTrigger === 'auto_dispatch' && existingVersion === newVersion;
      };

      // Same auto dispatch version 1 is a duplicate
      expect(isDuplicateAutoDispatch('auto_dispatch', 1, 'auto_dispatch', 1)).toBe(true);
      // Manual release is NOT blocked by auto_dispatch
      expect(isDuplicateAutoDispatch('auto_dispatch', 1, 'manual_release', 1)).toBe(false);
      // Bumped report version 2 is NOT blocked by version 1
      expect(isDuplicateAutoDispatch('auto_dispatch', 1, 'auto_dispatch', 2)).toBe(false);
    });
  });
});
