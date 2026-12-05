import { expect, it, vi } from 'vitest';
const { inserts, update } = vi.hoisted(() => ({ inserts: [] as any[], update: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => {
  const q: any = {};
  Object.assign(q, {
    select: () => q, eq: () => q, neq: () => q, or: () => q,
    limit: async () => ({ data: [], error: null }),
    single: async () => ({ data: { id: 'rel-2' }, error: null }),
    insert: async (row: any) => { inserts.push(row); return { error: null }; },
    update: (v: any) => { update(v); return q; },
  });
  return { supabase: { from: () => q, rpc: async () => ({ data: 'P2610-0042', error: null }), auth: { getUser: async () => ({ data: { user: { id: 'admin' } } }) } } };
});
import { linkFamilyMember } from '@/lib/patients/linkFamilyMember';

it('links family without sharing benefits and gives the member a new ID in both ID fields', async () => {
  const id = await linkFamilyMember({ clinicId: 'c', primaryPatientId: 'p1', memberPatientId: 'p2', memberRelationshipId: 'rel-2', relation: 'child', assignNewId: true });
  expect(id).toBe('P2610-0042');
  expect(inserts.find((r) => r.primary_patient_id)).toMatchObject({ share_wallet: false, share_package: false, share_voucher: false, share_membership: false, relationship: 'Child' });
  expect(update).toHaveBeenCalledWith({ patient_code: 'P2610-0042', clinic_patient_id: 'P2610-0042' });
});
