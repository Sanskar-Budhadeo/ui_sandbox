import { describe, it, expect } from 'vitest';
import { parsePhoneWithAutoCountry } from '@/components/ui/phone-input';

describe('PhoneInput auto country code allotment', () => {
  it('automatically detects country code for numbers with + prefix', () => {
    expect(parsePhoneWithAutoCountry('+12025550123')).toEqual({ country: 'US', national: '2025550123' });
    expect(parsePhoneWithAutoCountry('+44 7911 123456')).toEqual({ country: 'GB', national: '7911123456' });
    expect(parsePhoneWithAutoCountry('+971 50 123 4567')).toEqual({ country: 'AE', national: '501234567' });
    expect(parsePhoneWithAutoCountry('+61 412 345 678')).toEqual({ country: 'AU', national: '412345678' });
  });

  it('automatically detects country code for numbers starting with 00 exit prefix', () => {
    expect(parsePhoneWithAutoCountry('0044 7911 123456')).toEqual({ country: 'GB', national: '7911123456' });
    expect(parsePhoneWithAutoCountry('001 202 555 0123')).toEqual({ country: 'US', national: '2025550123' });
    expect(parsePhoneWithAutoCountry('00971 50 123 4567')).toEqual({ country: 'AE', national: '501234567' });
  });

  it('automatically detects country code when overseas number is pasted without + or 00', () => {
    expect(parsePhoneWithAutoCountry('447911123456')).toEqual({ country: 'GB', national: '7911123456' });
    expect(parsePhoneWithAutoCountry('12025550123')).toEqual({ country: 'US', national: '2025550123' });
    expect(parsePhoneWithAutoCountry('971501234567')).toEqual({ country: 'AE', national: '501234567' });
  });

  it('recognizes Indian numbers and retains +91 / IN', () => {
    expect(parsePhoneWithAutoCountry('9876543210')).toEqual({ country: 'IN', national: '9876543210' });
    expect(parsePhoneWithAutoCountry('919876543210')).toEqual({ country: 'IN', national: '9876543210' });
    expect(parsePhoneWithAutoCountry('+919876543210')).toEqual({ country: 'IN', national: '9876543210' });
  });

  it('handles partial progressive typing with + prefix', () => {
    expect(parsePhoneWithAutoCountry('+')).toEqual({ country: 'IN', national: '', incompletePrefix: '+' });
    expect(parsePhoneWithAutoCountry('+4')).toEqual({ country: 'IN', national: '', incompletePrefix: '+4' });
    expect(parsePhoneWithAutoCountry('+44')).toEqual({ country: 'GB', national: '' });
    expect(parsePhoneWithAutoCountry('+1')).toEqual({ country: 'US', national: '' });
    expect(parsePhoneWithAutoCountry('+971')).toEqual({ country: 'AE', national: '' });
  });
});

