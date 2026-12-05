import { describe, it, expect } from 'vitest';

export function filterEligibleDoctors(
  doctorProfiles: Array<{ id: string; user_id: string }>,
  allowedDocIds: string[]
) {
  if (!allowedDocIds || allowedDocIds.length === 0) return doctorProfiles;
  return doctorProfiles.filter((dp) => allowedDocIds.includes(dp.user_id) || allowedDocIds.includes(dp.id));
}

describe('virtual receptionist doctor filtering', () => {
  const doctors = [
    { id: 'roster-doc1', user_id: 'user-doc1' },
    { id: 'roster-doc2', user_id: 'user-doc2' },
    { id: 'roster-doc3', user_id: 'user-doc3' },
  ];

  it('keeps all doctors when allowed_doctor_ids is empty', () => {
    const result = filterEligibleDoctors(doctors, []);
    expect(result).toHaveLength(3);
  });

  it('restricts to allowed doctors (e.g. Dr. One only, excluding Dr. Two)', () => {
    const result = filterEligibleDoctors(doctors, ['user-doc1']);
    expect(result).toHaveLength(1);
    expect(result[0].user_id).toBe('user-doc1');
    expect(result.some((d) => d.user_id === 'user-doc2')).toBe(false);
  });

  it('supports matching by either roster_id or user_id', () => {
    const result = filterEligibleDoctors(doctors, ['roster-doc2']);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('roster-doc2');
  });
});
