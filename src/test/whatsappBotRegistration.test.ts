import { describe, it, expect } from 'vitest';

describe('WhatsApp bot patient registration and identification logic', () => {
  it('identifies exact patient name matches from clinic matches', () => {
    const matches = [
      { patient_id: 'pid-1', full_name: 'Alex Morgan' },
      { patient_id: 'pid-2', full_name: 'Rahul Verma' },
    ];
    const targetName = '  alex morgan ';
    const found = matches.find(
      (m) => m.full_name.trim().toLowerCase() === targetName.trim().toLowerCase()
    );
    expect(found).toBeDefined();
    expect(found?.patient_id).toBe('pid-1');
  });

  it('detects service_role JWT vs secret token', () => {
    function isServiceRole(rawToken: string, svcKey: string): boolean {
      if (!rawToken) return false;
      const cleanSvc = (svcKey || '').trim();
      if (cleanSvc && rawToken === cleanSvc) return true;
      try {
        const parts = rawToken.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          if (payload?.role === 'service_role') {
            return true;
          }
        }
      } catch {}
      return false;
    }

    const secretKey = 'sb_secret_test_key_12345';
    // Base64 of {"role":"service_role","iss":"supabase"}
    const jwtPayload = btoa(JSON.stringify({ role: 'service_role', iss: 'supabase' }));
    const fakeJwt = `header.${jwtPayload}.signature`;
    const anonPayload = btoa(JSON.stringify({ role: 'anon', iss: 'supabase' }));
    const anonJwt = `header.${anonPayload}.signature`;

    expect(isServiceRole(secretKey, secretKey)).toBe(true);
    expect(isServiceRole(fakeJwt, secretKey)).toBe(true);
    expect(isServiceRole(anonJwt, secretKey)).toBe(false);
    expect(isServiceRole('invalid-token', secretKey)).toBe(false);
  });

  it('reuses existing patient from duplicateFound when full name matches exactly', () => {
    const duplicateMatches = [
      { id: 'pat-123', full_name: 'Alex Morgan', phone: '+91 90000 00000' }
    ];
    const requestedName = 'Alex Morgan';
    const exact = duplicateMatches.find(
      (m) => (m.full_name || '').trim().toLowerCase() === requestedName.trim().toLowerCase()
    );
    expect(exact).toBeDefined();
    expect(exact?.id).toBe('pat-123');
  });

  it('normalizes markdown and asterisks for proper WhatsApp display', () => {
    function formatWhatsAppText(text: string): string {
      if (!text) return '';
      return text
        .replace(/\*\*(.*?)\*\*/g, '*$1*')
        .replace(/__(.*?)__/g, '*$1*')
        .replace(/\*\*\*(.*?)\*\*\*/g, '_*$1*_')
        .replace(/^(\s*)\*\s+/gm, '$1• ')
        .replace(/^#{1,6}\s+(.+)$/gm, '*$1*')
        .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_match, label, url) => {
          const l = label.trim();
          return l.toLowerCase() === 'link' || l.toLowerCase() === 'here' || l === url ? url : `${l}: ${url}`;
        })
        .replace(/\*([^*\n:]+):\*/g, '*$1*:')
        .replace(/\*\*+/g, '*')
        .trim();
    }

    // 1. Double asterisks converted to single asterisk bold
    expect(formatWhatsAppText('Register **Alex Smith**, gender **male** at age **32**.'))
      .toBe('Register *Alex Smith*, gender *male* at age *32*.');

    // 2. Colons inside asterisks moved outside so WhatsApp parses bold correctly
    expect(formatWhatsAppText('📅 *Date:* 17 Nov\n⏰ *Time:* 10:00 AM\n📍 *Location on map:* https://maps.google.com'))
      .toBe('📅 *Date*: 17 Nov\n⏰ *Time*: 10:00 AM\n📍 *Location on map*: https://maps.google.com');

    // 3. Asterisk bullet lists converted to unicode bullet points
    expect(formatWhatsAppText('* First item\n* Second item'))
      .toBe('• First item\n• Second item');

    // 4. Markdown links converted to readable plain text
    expect(formatWhatsAppText('Click [Google Maps](https://maps.google.com/?q=Aurangabad) to navigate'))
      .toBe('Click Google Maps: https://maps.google.com/?q=Aurangabad to navigate');
  });
});
