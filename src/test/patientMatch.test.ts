import { describe, it, expect } from 'vitest';
import { classifyMatch, namesSimilar } from '@/lib/patientMatch';

const today = new Date('2026-10-14');

describe('patient matching (shared family phone)', () => {
  it('same name + same DOB is the same person', () => {
    expect(classifyMatch({ name: 'Aarav Sharma', birthDate: '1992-05-14' }, { full_name: 'Aarav Sharma', birth_date: '1992-05-14' }, today)).toBe('same_person');
  });
  it('same phone but different name is a family member', () => {
    expect(classifyMatch({ name: 'Riya Sharma', birthDate: '2018-01-01' }, { full_name: 'Aarav Sharma', birth_date: '1992-05-14' }, today)).toBe('family_member');
  });
  it('same name but different DOB is a family member', () => {
    expect(classifyMatch({ name: 'Aarav Sharma', birthDate: '2015-05-14' }, { full_name: 'Aarav Sharma', birth_date: '1992-05-14' }, today)).toBe('family_member');
  });
  it('age within 1 year counts as same person', () => {
    expect(classifyMatch({ name: 'Aarav Sharma', age: 35 }, { full_name: 'Aarav Sharma', birth_date: '1992-05-14' }, today)).toBe('same_person');
  });
  it('age off by more than 1 year is a family member', () => {
    expect(classifyMatch({ name: 'Aarav Sharma', age: 10 }, { full_name: 'Aarav Sharma', birth_date: '1992-05-14' }, today)).toBe('family_member');
  });
  it('name only, no DOB or age, is probably same', () => {
    expect(classifyMatch({ name: 'Aarav Sharma' }, { full_name: 'Aarav Sharma' }, today)).toBe('probably_same');
  });
  it('tolerates spelling and initials', () => {
    expect(namesSimilar('Arav Sharma', 'Aarav Sharma')).toBe(true);
    expect(namesSimilar('A. Sharma', 'Aarav Sharma')).toBe(true);
    expect(namesSimilar('Pooja Sharma', 'Aarav Sharma')).toBe(false);
  });
});
