import { describe, expect, it } from 'vitest';
import { selectIntakeForm, type RoutedIntakeForm } from '../../supabase/functions/_shared/intake-routing';
const general: RoutedIntakeForm = { id: 'general', form_name: 'General', sections: [{}], is_active: true, use_for_whatsapp: true };
const acne: RoutedIntakeForm = { id: 'acne', form_name: 'Acne', sections: [{}], is_active: true, use_for_whatsapp: false, complaint_names: ['Acne'] };
describe('appointment complaint routing', () => {
  it('maps multiple complaints to the same intake questionnaire', () => {
    const form = { ...acne, complaint_names: ['Acne', 'Pigmentation', 'Scars'] };
    expect(['Acne', 'Pigmentation', 'Scars'].map(c => selectIntakeForm([general, form], c)?.id)).toEqual(['acne', 'acne', 'acne']);
  });
  it('uses the complaint-specific form', () => expect(selectIntakeForm([general, acne], ' Acne ')?.id).toBe('acne'));
  it('uses general for no complaint', () => expect(selectIntakeForm([general, acne], null)?.id).toBe('general'));
  it('uses general for an unmapped complaint', () => expect(selectIntakeForm([general, acne], 'Other')?.id).toBe('general'));
  it('uses built-in when no configured general exists', () => expect(selectIntakeForm([acne], '')).toBeNull());
  it('does not select inactive mapped forms', () => expect(selectIntakeForm([general, { ...acne, is_active: false }], 'Acne')?.id).toBe('general'));
});