import { describe, expect, it } from 'vitest';
import { importSelection, validateMaster, type StandardMaster } from '@/components/standard-masters/model';
import { operationalFacts, businessHoursFacts } from '../../supabase/functions/_shared/bot-clinic-facts';
const procedure: StandardMaster = { id: 'p', kind: 'procedure', name: 'Peel', category: 'Facial', procedure_id: null, content: { duration_minutes: 30 }, is_published: true, revision: 1 };
describe('standard clinic library', () => {
  it('includes published linked care but never unpublished drafts', () => {
    const pre = { ...procedure, id: 'pre', kind: 'pre' as const, procedure_id: 'p' };
    expect(importSelection([procedure, pre, { ...pre, id: 'draft', is_published: false }], ['p'])).toEqual(['p', 'pre']);
  });
  it('supports same-day and multiple pre/post timings up to 365 days', () => {
    for (const day of [0, 1, 3, 7, 365]) expect(validateMaster({ ...procedure, kind: 'pre', procedure_id: 'p', content: { offset_days: day, message: 'Contact your clinic' } })).toBeNull();
    expect(validateMaster({ ...procedure, kind: 'post', procedure_id: 'p', content: { offset_days: -1, message: 'Care' } })).not.toBeNull();
  });
  it('requires a procedure link for consent', () => {
    expect(validateMaster({ ...procedure, kind: 'consent', content: { sections: [{ id: '1', title: 'Consent', content: 'Reviewed' }] } })).toBe('Select a procedure');
  });
  it('validates benchmark pricing and rooms for turnkey starter procedures', () => {
    expect(validateMaster({
      ...procedure,
      content: {
        duration_minutes: 30,
        base_price: 2000,
        hsn_sac_code: '999722',
        gst_percent: 18,
        standard_room: 'Procedure Room 1 (Treatment)',
        consumables: [{ name: 'Neutralizing spray', default_quantity: 1, is_required: true }],
      },
    })).toBeNull();

    expect(validateMaster({
      ...procedure,
      content: {
        duration_minutes: 30,
        base_price: -50,
      },
    })).toBe('Base price must be a non-negative number');
  });
});
describe('clinic facts passed to WhatsApp AI', () => {
  it('passes saved parking, languages, and payment modes without private settings', () => {
    expect(operationalFacts({ parking: 'Dedicated parking', languages_spoken: ['Hindi', 'Marathi'], payment_modes: ['UPI', 'Cash'], api_token: 'private' })).toEqual({ opening_hours: null, parking: 'Dedicated parking', languages: ['Hindi', 'Marathi'], payment_modes: ['UPI', 'Cash'], landmark: null });
  });
  it('never invents missing parking or payment modes', () => { expect(operationalFacts(null).parking).toBeNull(); expect(operationalFacts({}).payment_modes).toBeNull(); });
  it('keeps branch identity and closed weekdays in business hours', () => {
    expect(businessHoursFacts([{ branch_id: 'b', weekday: 0, is_closed: true, open_time: '09:00', close_time: '18:00' }])).toEqual([{ branch_id: 'b', day: 'Sunday', closed: true, sessions: [] }]);
  });
  it('passes both saved shifts instead of dropping evening opening hours', () => {
    expect(businessHoursFacts([{ branch_id: 'b', weekday: 1, operating_mode: 'shifts', open_time: '09:00', close_time: '13:00', shift2_open_time: '17:00', shift2_close_time: '21:00' }])[0]?.sessions).toEqual(['09:00–13:00', '17:00–21:00']);
  });
});
