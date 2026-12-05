import { describe, it, expect } from 'vitest';
import { resolveSettingsLocation } from '@/clinic-admin/lib/settingsNavigation';

describe('resolveSettingsLocation', () => {
  it('opens Branches when ?tab=branches is requested', () => {
    const res = resolveSettingsLocation(new URLSearchParams('tab=branches'));
    expect(res.group.id).toBe('clinic');
    expect(res.section).toBe('branches');
  });

  it('resolves other direct section names passed as ?tab=<section>', () => {
    const res = resolveSettingsLocation(new URLSearchParams('tab=doctors'));
    expect(res.group.id).toBe('clinic');
    expect(res.section).toBe('doctors');
  });

  it('defaults to clinic -> profile when no tab is given', () => {
    const res = resolveSettingsLocation(new URLSearchParams(''));
    expect(res.group.id).toBe('clinic');
    expect(res.section).toBe('profile');
  });

  it('preserves legacy ?tab=general&section=facilities mapping', () => {
    const res = resolveSettingsLocation(new URLSearchParams('tab=general&section=facilities'));
    expect(res.group.id).toBe('clinic');
    expect(res.section).toBe('branches');
  });
});
