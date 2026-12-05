import { describe, it, expect } from 'vitest';
import { resolveReportAutoSendStatus } from '@/hooks/useClinicReportAutoSend';
import { resolveSettingsLocation } from '@/clinic-admin/lib/settingsNavigation';

describe('Auto-Send Reports Configuration', () => {
  describe('resolveReportAutoSendStatus logic', () => {
    it('preserves existing clinic behavior: defaults to true when settings are unconfigured or null', () => {
      expect(resolveReportAutoSendStatus(null)).toBe(true);
      expect(resolveReportAutoSendStatus(undefined)).toBe(true);
      expect(resolveReportAutoSendStatus({})).toBe(true);
      expect(resolveReportAutoSendStatus({ other_setting: 'val' })).toBe(true);
    });

    it('returns true when clinic auto_send_reports is explicitly true', () => {
      expect(resolveReportAutoSendStatus({ auto_send_reports: true })).toBe(true);
    });

    it('returns false when clinic auto_send_reports is explicitly false (held in EMR)', () => {
      expect(resolveReportAutoSendStatus({ auto_send_reports: false })).toBe(false);
    });

    it('prioritizes branch override when set on branch settings', () => {
      // Clinic default is true, branch overrides to false
      expect(
        resolveReportAutoSendStatus(
          { auto_send_reports: true },
          { auto_send_reports: false }
        )
      ).toBe(false);

      // Clinic default is false, branch overrides to true
      expect(
        resolveReportAutoSendStatus(
          { auto_send_reports: false },
          { auto_send_reports: true }
        )
      ).toBe(true);
    });

    it('falls back to clinic default when branch override is cleared or null', () => {
      // Branch has null/undefined override -> falls back to clinic false
      expect(
        resolveReportAutoSendStatus(
          { auto_send_reports: false },
          { auto_send_reports: null }
        )
      ).toBe(false);

      expect(
        resolveReportAutoSendStatus(
          { auto_send_reports: false },
          {}
        )
      ).toBe(false);

      // Branch has null/undefined override -> falls back to clinic true
      expect(
        resolveReportAutoSendStatus(
          { auto_send_reports: true },
          { auto_send_reports: null }
        )
      ).toBe(true);
    });
  });

  describe('Settings Hub navigation for Report Delivery', () => {
    it('resolves direct comms/reports subtab', () => {
      const params = new URLSearchParams('tab=comms&sub=reports');
      const location = resolveSettingsLocation(params);

      expect(location.group.id).toBe('comms');
      expect(location.section).toBe('reports');
    });

    it('resolves legacy alias "reports", "auto-send", and "auto-send-reports"', () => {
      const p1 = new URLSearchParams('tab=reports');
      expect(resolveSettingsLocation(p1)).toEqual({
        group: expect.objectContaining({ id: 'comms' }),
        section: 'reports',
      });

      const p2 = new URLSearchParams('tab=auto-send');
      expect(resolveSettingsLocation(p2)).toEqual({
        group: expect.objectContaining({ id: 'comms' }),
        section: 'reports',
      });

      const p3 = new URLSearchParams('tab=auto-send-reports');
      expect(resolveSettingsLocation(p3)).toEqual({
        group: expect.objectContaining({ id: 'comms' }),
        section: 'reports',
      });
    });
  });
});
