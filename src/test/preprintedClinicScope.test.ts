import { beforeEach, describe, expect, it } from 'vitest';
import { cachePreprintedSetting, getPreprintedSetting, loadPreprintedSetting } from '../lib/print/preprintedStationery';
describe('Clinic stationery isolation', () => {
  beforeEach(() => localStorage.clear());
  it('does not reuse clinic A paper settings for clinic B', () => {
    cachePreprintedSetting({ enabled: true, topMm: 35 }, 'clinic-a');
    expect(getPreprintedSetting('clinic-a')).toEqual({ enabled: true, topMm: 35 });
    expect(getPreprintedSetting('clinic-b')).toEqual({ enabled: false, topMm: 45 });
  });
  it('does not apply old unscoped settings when clinic is unknown', async () => {
    cachePreprintedSetting({ enabled: true, topMm: 35 });
    expect(await loadPreprintedSetting(null)).toEqual({ enabled: false, topMm: 45 });
  });
});