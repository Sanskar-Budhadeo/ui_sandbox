import React, { useMemo, useState, useEffect } from 'react';
import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { Input } from './input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { cn } from '@/lib/utils';

// Preferred primary country for shared calling codes
const PREFERRED_PRIMARY_COUNTRIES: Record<string, CountryCode> = {
  '1': 'US',
  '7': 'RU',
  '44': 'GB',
  '61': 'AU',
  '91': 'IN',
  '971': 'AE',
  '966': 'SA',
  '65': 'SG',
  '60': 'MY',
  '49': 'DE',
  '33': 'FR',
  '39': 'IT',
  '34': 'ES',
  '81': 'JP',
  '82': 'KR',
  '86': 'CN',
  '92': 'PK',
  '880': 'BD',
  '94': 'LK',
  '977': 'NP',
};

const callingCodeToCountry: Record<string, CountryCode> = {};
getCountries().forEach((c) => {
  const code = getCountryCallingCode(c);
  if (!callingCodeToCountry[code]) {
    callingCodeToCountry[code] = c;
  }
});
Object.assign(callingCodeToCountry, PREFERRED_PRIMARY_COUNTRIES);

// Sorted longest first (length 3, then 2, then 1) so 971 matches before 97, 44 matches before 4, etc.
const sortedCallingCodes = Object.keys(callingCodeToCountry).sort(
  (a, b) => b.length - a.length || a.localeCompare(b)
);

export function parsePhoneWithAutoCountry(
  rawInput?: string | null,
  currentCountry: CountryCode = 'IN'
): { country: CountryCode; national: string; incompletePrefix?: string } {
  if (!rawInput) return { country: currentCountry, national: '' };

  let val = String(rawInput).trim();
  const startsWithPlus = val.startsWith('+');
  const startsWith00 = val.startsWith('00');
  if (startsWith00) {
    val = '+' + val.slice(2).trim();
  }
  const hasIntlPrefix = startsWithPlus || startsWith00;
  const digits = val.replace(/\D/g, '');

  if (hasIntlPrefix) {
    if (!digits) {
      return { country: currentCountry, national: '', incompletePrefix: '+' };
    }
    for (const code of sortedCallingCodes) {
      if (digits.startsWith(code)) {
        const country = PREFERRED_PRIMARY_COUNTRIES[code] || callingCodeToCountry[code] || currentCountry;
        const national = digits.slice(code.length);
        return { country, national };
      }
    }
    // Typed + and 1-2 digits that don't yet match a complete calling code (e.g. '+4' or '+9')
    return { country: currentCountry, national: '', incompletePrefix: '+' + digits };
  }

  // 10-digit Indian mobile number
  if (/^[6-9]\d{9}$/.test(digits)) {
    return { country: 'IN', national: digits };
  }
  // 12-digit Indian number starting with 91
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return { country: 'IN', national: digits.slice(2) };
  }
  // Full international number pasted without + (e.g. 447911123456, 12025550123, 971501234567)
  if (digits.length >= 10) {
    for (const code of sortedCallingCodes) {
      if (code !== '91' && digits.startsWith(code)) {
        const candidate = '+' + digits;
        const parsed = parsePhoneNumberFromString(candidate);
        if (parsed && (parsed.isPossible() || parsed.isValid())) {
          const country = PREFERRED_PRIMARY_COUNTRIES[code] || parsed.country || callingCodeToCountry[code] || currentCountry;
          return { country, national: parsed.nationalNumber };
        }
      }
    }
  }

  return { country: currentCountry, national: digits };
}

type PhoneInputProps = Omit<React.ComponentProps<typeof Input>, 'value' | 'onChange'> & {
  value: string;
  onChange: (value: string) => void;
};

export const PhoneInput = React.forwardRef<HTMLInputElement, PhoneInputProps>(
  ({ value, onChange, className, disabled, ...props }, ref) => {
    const [selectedCountry, setSelectedCountry] = useState<CountryCode>('IN');
    const [incompletePrefix, setIncompletePrefix] = useState<string | null>(null);

    const countries = useMemo(() => {
      const names = new Intl.DisplayNames(['en'], { type: 'region' });
      return getCountries()
        .map((code) => ({ code, name: names.of(code) || code }))
        .sort((a, b) => a.name.localeCompare(b.name));
    }, []);

    // Derive active country and national value from external prop `value`
    const parsed = useMemo(() => {
      return parsePhoneWithAutoCountry(value, selectedCountry);
    }, [value, selectedCountry]);

    const activeCountry = parsed.country;
    const callingCode = getCountryCallingCode(activeCountry);

    // Sync selectedCountry if value detected a different country
    useEffect(() => {
      if (parsed.country && parsed.country !== selectedCountry) {
        setSelectedCountry(parsed.country);
      }
    }, [parsed.country, selectedCountry]);

    const displayValue = incompletePrefix !== null ? incompletePrefix : parsed.national;

    const handleCountryChange = (next: CountryCode) => {
      setSelectedCountry(next);
      setIncompletePrefix(null);
      const digits = parsed.national.replace(/\D/g, '');
      onChange(digits ? `+${getCountryCallingCode(next)}${digits}` : '');
    };

    const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      const raw = event.target.value;

      // Check if user is typing an international number (+ or 00 or raw international digits)
      const res = parsePhoneWithAutoCountry(raw, selectedCountry);

      if (res.incompletePrefix) {
        setIncompletePrefix(res.incompletePrefix);
        return;
      }

      setIncompletePrefix(null);

      if (res.country !== selectedCountry) {
        setSelectedCountry(res.country);
      }

      const nextCallingCode = getCountryCallingCode(res.country);
      const digits = res.national.replace(/\D/g, '');

      if (!digits) {
        onChange('');
      } else {
        onChange(`+${nextCallingCode}${digits}`);
      }
    };

    const isCompact = Boolean(className && /\bh-8\b/.test(className));

    return (
      <div className="flex min-w-0 items-center gap-2">
        <Select value={activeCountry} disabled={disabled} onValueChange={handleCountryChange}>
          <SelectTrigger
            className={cn(isCompact ? 'h-8 w-20 text-xs px-2 shrink-0' : 'h-10 w-24 shrink-0')}
            aria-label="Country code"
          >
            <SelectValue>+{callingCode}</SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-64">
            {countries.map(({ code, name }) => (
              <SelectItem key={code} value={code}>
                {name} (+{getCountryCallingCode(code)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          {...props}
          ref={ref}
          className={cn('min-w-0 flex-1', className)}
          disabled={disabled}
          type="tel"
          inputMode="tel"
          placeholder="Phone number"
          value={displayValue}
          onChange={handleInputChange}
        />
      </div>
    );
  }
);
PhoneInput.displayName = 'PhoneInput';
