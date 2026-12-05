import { describe, expect, it } from 'vitest';
import { botPatientLinks, resolvePatientLinks, validPatientUrl } from '../../supabase/functions/_shared/clinic-patient-links';

describe('clinic and branch patient links', () => {
  const clinic = { google_maps_url: 'https://maps.example.com/clinic', settings: { patient_links: {
    website: 'https://clinic.example.com/', instagram: 'https://instagram.com/clinic',
    facebook: 'https://facebook.com/clinic', google_review: 'https://g.page/clinic',
  } } };
  it('resolves all five saved patient links', () => {
    expect(resolvePatientLinks(null, clinic)).toEqual({ google_map: 'https://maps.example.com/clinic',
      website: 'https://clinic.example.com/', instagram: 'https://instagram.com/clinic',
      facebook: 'https://facebook.com/clinic', google_review: 'https://g.page/clinic' });
  });
  it('uses the booked branch map and inherits other clinic links', () => {
    expect(resolvePatientLinks({ google_maps_url: 'https://maps.example.com/branch', settings: {
      patient_links: { website: 'https://branch.example.com/' },
    } }, clinic)).toEqual({ ...resolvePatientLinks(null, clinic), google_map: 'https://maps.example.com/branch', website: 'https://branch.example.com/' });
  });
  it('retains legacy bot links when the profile has none', () => {
    expect(resolvePatientLinks(null, null, { instagram: 'https://instagram.com/legacy' })).toEqual({ instagram: 'https://instagram.com/legacy' });
  });
  it('recognizes both existing bot settings formats', () => {
    expect(botPatientLinks({ receptionist: { links: { instagram_url: 'https://instagram.com/legacy' } },
      receptionist_config: { links: { website: 'https://clinic.example.com/' } } })).toEqual({
        instagram: 'https://instagram.com/legacy', website: 'https://clinic.example.com/',
      });
  });
  it('rejects non-web links and embedded credentials', () => {
    expect(validPatientUrl('javascript:alert(1)')).toBe('');
    expect(validPatientUrl('https://user:password@example.com')).toBe('');
    expect(resolvePatientLinks({ google_maps_url: 'invalid' }, clinic).google_map).toBe('https://maps.example.com/clinic');
  });
});