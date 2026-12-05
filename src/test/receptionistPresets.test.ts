import { describe, it, expect } from 'vitest';
import { DEFAULT_CONFIG } from '../clinic-admin/components/receptionist/ReceptionistSettingsPanel';

describe('virtual receptionist presets & defaults', () => {
  it('provides boutique clinic preset defaults matching specifications', () => {
    expect(DEFAULT_CONFIG.assistant_name).toBe('Rana');
    expect(DEFAULT_CONFIG.reply_length).toBe('short');
    expect(DEFAULT_CONFIG.show_emojis).toBe(true);
    expect(DEFAULT_CONFIG.show_welcome_menu).toBe(false);
    expect(DEFAULT_CONFIG.slot_mode).toBe('ask_preferred_time');
    expect(DEFAULT_CONFIG.pricing_policy).toBe('consultation_only');
    expect(DEFAULT_CONFIG.consultation_fee).toBe(900);
    expect(DEFAULT_CONFIG.staff_takeover_keyword).toBe('STAFF');
    expect(DEFAULT_CONFIG.reminder_tiers_hours).toEqual([24, 6]);
    expect(DEFAULT_CONFIG.quiet_hours).toEqual({ start: '22:00', end: '08:00' });
    expect(DEFAULT_CONFIG.noshow_followup_enabled).toBe(true);
    expect(DEFAULT_CONFIG.noshow_followup_time).toBe('19:30');
  });

  it('verifies verified social and review link presence in defaults', () => {
    expect(DEFAULT_CONFIG.links.google_maps).toBe(true);
    expect(DEFAULT_CONFIG.links.google_reviews).toBe(true);
    expect(DEFAULT_CONFIG.links.instagram).toBe(true);
    expect(DEFAULT_CONFIG.links.website).toBe(true);
    expect(DEFAULT_CONFIG.links.instagram_url).toContain('demoaesthetics');
    expect(DEFAULT_CONFIG.links.website_url).toContain('example.com');
  });
});
