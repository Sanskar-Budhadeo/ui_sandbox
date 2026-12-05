import { describe, it, expect } from 'vitest';
import { stripPrices, personaPrompt } from '../../supabase/functions/_shared/bot-knowledge';

describe('virtual receptionist pricing policies & prompt generation', () => {
  it('strips all prices under policy="none"', () => {
    const text = 'The consultation is ₹900 and the chemical peel is ₹2500.';
    const res = stripPrices(text, { policy: 'none' });
    expect(res.removed).toBe(true);
    expect(res.text).not.toContain('₹900');
    expect(res.text).not.toContain('₹2500');
    expect(res.text).toContain('[shared at clinic]');
  });

  it('preserves consultation fee but scrubs procedure quotes under policy="consultation_only"', () => {
    const text = 'Dr. Demo consultation fee is ₹900. The laser hair reduction package is ₹15,000.';
    const res = stripPrices(text, {
      policy: 'consultation_only',
      consultation_fee: 900,
      pricing_disclaimer: 'Final treatment plan and pricing are determined during consultation.',
    });
    expect(res.text).toContain('₹900');
    expect(res.text).not.toContain('₹15,000');
    expect(res.text).toContain('[determined during consultation]');
    expect(res.text).toContain('Final treatment plan and pricing are determined during consultation');
  });

  it('allows approved starting prices and scrubs custom quotes under policy="starting_prices"', () => {
    const text = 'HydraFacial starts at ₹3,500. A custom 6-session combo is ₹45000.';
    const res = stripPrices(text, {
      policy: 'starting_prices',
      approved_starting_prices: { hydrafacial: 3500 },
      pricing_disclaimer: 'Starting prices indicative only.',
    });
    expect(res.text).toContain('₹3,500');
    expect(res.text).not.toContain('₹45000');
    expect(res.text).toContain('[shared at clinic]');
    expect(res.text).toContain('Starting prices indicative only');
  });

  it('configures persona prompt with short length, emoji rules, and consultation pricing', () => {
    const prompt = personaPrompt(
      {
        bot_name: 'Aria',
        reply_length: 'short',
        show_emojis: true,
        pricing_policy: 'consultation_only',
        consultation_fee: 900,
        pricing_disclaimer: 'Final pricing determined during consultation after in-person assessment.',
      },
      'Aurora Clinic'
    );
    expect(prompt).toContain('You are Aria, the customer-support assistant of Aurora Clinic');
    expect(prompt).toContain('REPLY LENGTH: Keep all responses very short (1 to 3 concise lines only)');
    expect(prompt).toContain('PRICES: You are AUTHORIZED to state our doctor consultation fee of ₹900');
    expect(prompt).toContain('Final pricing determined during consultation after in-person assessment');
  });
});
