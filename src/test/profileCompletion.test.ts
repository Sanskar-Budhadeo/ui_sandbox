import { describe, it, expect } from 'vitest';
import { fillBlankProfileFields } from '../../supabase/functions/_shared/profile-completion';

describe('patient self profile completion', () => {
  it('never overwrites details staff already entered', () => {
    expect(fillBlankProfileFields({ gender: 'female', city: '' }, { gender: 'male', city: 'Pune' })).toEqual({ city: 'Pune' });
  });
  it('drops invalid email, future birth date and bad PIN code', () => {
    expect(fillBlankProfileFields({}, { email: 'bad', birth_date: '2999-01-01', postal_code: '12' })).toEqual({});
  });
});
