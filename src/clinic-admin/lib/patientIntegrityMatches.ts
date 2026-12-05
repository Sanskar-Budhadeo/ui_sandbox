/**
 * Data Integrity duplicate/family review — uses the SAME rules as patient import:
 * same phone + same name + same DOB (or age within 1 year) = same person (duplicate);
 * same phone otherwise = family/shared contact for review. Same clinic ID twice = ID clash.
 * Review only: nothing is ever merged or linked automatically.
 */
import { classifyMatch } from '@/lib/patientMatch';
import { normalizePhone, normalizeId } from './patientImportDeduplicator';

export interface IntegrityPatient {
  id: string;
  full_name: string | null;
  phone: string | null;
  code: string;
  birth_date?: string | null;
  age?: number | null;
}

export type IntegrityMatchKind = 'duplicate_person' | 'family_review' | 'duplicate_id';

export interface IntegrityMatchGroup {
  kind: IntegrityMatchKind;
  key: string;
  patients: IntegrityPatient[];
}

export function findIntegrityMatches(rows: IntegrityPatient[], today = new Date()): IntegrityMatchGroup[] {
  const groups: IntegrityMatchGroup[] = [];

  const byId = new Map<string, IntegrityPatient[]>();
  for (const r of rows) {
    const k = normalizeId(r.code);
    if (k) byId.set(k, [...(byId.get(k) || []), r]);
  }
  byId.forEach((list, k) => { if (list.length > 1) groups.push({ kind: 'duplicate_id', key: k, patients: list }); });

  const byPhone = new Map<string, IntegrityPatient[]>();
  for (const r of rows) {
    const p = normalizePhone(r.phone);
    if (p.length === 10) byPhone.set(p, [...(byPhone.get(p) || []), r]);
  }
  byPhone.forEach((list, phone) => {
    if (list.length < 2) return;
    const used = new Set<string>();
    for (let i = 0; i < list.length; i++) {
      if (used.has(list[i].id)) continue;
      const same = [list[i]];
      for (let j = i + 1; j < list.length; j++) {
        if (used.has(list[j].id)) continue;
        const a = list[i], b = list[j];
        const m = classifyMatch(
          { name: a.full_name || '', birthDate: a.birth_date || undefined, age: a.age ?? null } as any,
          { full_name: b.full_name || '', birth_date: b.birth_date || undefined } as any,
          today,
        );
        if (m === 'same_person') { same.push(b); used.add(b.id); }
      }
      if (same.length > 1) {
        used.add(list[i].id);
        groups.push({ kind: 'duplicate_person', key: `${phone}:${list[i].id}`, patients: same });
      }
    }
    const rest = list.filter((r) => !used.has(r.id));
    if (rest.length > 1) groups.push({ kind: 'family_review', key: phone, patients: rest });
  });

  return groups;
}
