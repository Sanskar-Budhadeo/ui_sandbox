import { describe, it, expect } from 'vitest';
import { findIntegrityMatches } from './patientIntegrityMatches';

const today = new Date('2026-10-22');
const p = (id: string, full_name: string, phone: string, code: string, birth_date?: string, age?: number) =>
  ({ id, full_name, phone, code, birth_date, age });

describe('data integrity follows import duplicate rules', () => {
  it('same name, phone and DOB is a duplicate person', () => {
    const g = findIntegrityMatches([p('1', 'Aarav Sharma', '9876543210', 'A1', '1992-05-14'), p('2', 'Aarav Sharma', '+91 98765 43210', 'A2', '1992-05-14')], today);
    expect(g.map((x) => x.kind)).toEqual(['duplicate_person']);
  });
  it('same phone with different name goes to family review', () => {
    const g = findIntegrityMatches([p('1', 'Aarav Sharma', '9876543210', 'A1', '1992-05-14'), p('2', 'Riya Sharma', '9876543210', 'A2', '2018-01-01')], today);
    expect(g.map((x) => x.kind)).toEqual(['family_review']);
  });
  it('same name and phone but different DOB is family review, not duplicate', () => {
    const g = findIntegrityMatches([p('1', 'Aarav Sharma', '9876543210', 'A1', '1992-05-14'), p('2', 'Aarav Sharma', '9876543210', 'A2', '2015-05-14')], today);
    expect(g.map((x) => x.kind)).toEqual(['family_review']);
  });
  it('same clinic ID on two patients is flagged', () => {
    const g = findIntegrityMatches([p('1', 'A', '1111111111', 'X9'), p('2', 'B', '2222222222', 'x9')], today);
    expect(g.map((x) => x.kind)).toEqual(['duplicate_id']);
  });
});
