import { describe, expect, it } from 'vitest';

describe('Fast-Track Calendar Booking UUID safety', () => {
  const isUuid = (val: unknown): boolean =>
    typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

  const cleanUuid = (val: unknown): string | null =>
    isUuid(val) && val !== 'none' ? (val as string) : null;

  it('filters out "none" string from therapist_id and resource_id so PostgreSQL UUIDs do not fail', () => {
    const selectedTherapist = 'none';
    const selectedRoom = 'none';

    expect(cleanUuid(selectedTherapist)).toBeNull();
    expect(cleanUuid(selectedRoom)).toBeNull();
  });

  it('accepts valid UUIDs and rejects non-UUID strings', () => {
    const validDoctor = '348c41f7-1111-4444-8888-123456789abc';
    const invalidId = 'none';
    const emptyId = '';

    expect(cleanUuid(validDoctor)).toBe(validDoctor);
    expect(cleanUuid(invalidId)).toBeNull();
    expect(cleanUuid(emptyId)).toBeNull();
  });

  it('resolves doctor_id fallback when provider is set to "none" (Fast Track)', () => {
    const preselectedDoctor = '55555555-4444-4444-8888-123456789abc';
    const selectedProvider = 'none';

    const candidate = cleanUuid(selectedProvider);
    const resolvedDoctor = candidate || cleanUuid(preselectedDoctor);

    expect(resolvedDoctor).toBe(preselectedDoctor);
    expect(resolvedDoctor).not.toBe('none');
  });

  it('ensures double booking filters never contain ".eq.none"', () => {
    const a = {
      doctor_id: '55555555-4444-4444-8888-123456789abc',
      therapist_id: cleanUuid('none'), // was set to 'none' in Fast-Track
      resource_id: cleanUuid('none'),  // was set to 'none' in Fast-Track
    };

    const people = [cleanUuid(a.doctor_id), cleanUuid(a.therapist_id)].filter(Boolean) as string[];
    const ors = [
      ...people.map((id: string) => `doctor_id.eq.${id}`),
      ...people.map((id: string) => `therapist_id.eq.${id}`),
      ...(cleanUuid(a.resource_id) ? [`resource_id.eq.${cleanUuid(a.resource_id)}`] : []),
    ];

    expect(ors).toEqual([
      'doctor_id.eq.55555555-4444-4444-8888-123456789abc',
      'therapist_id.eq.55555555-4444-4444-8888-123456789abc',
    ]);
    expect(ors.some((clause) => clause.includes('.eq.none'))).toBe(false);
  });
});
