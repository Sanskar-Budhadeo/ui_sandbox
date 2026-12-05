import { supabase } from '@/integrations/supabase/client';
import { updateClinicPatientCode } from './updateClinicPatientCode';

export const FAMILY_RELATIONS = ['spouse', 'parent', 'child', 'sibling', 'guardian', 'other'] as const;
export type FamilyRelation = typeof FAMILY_RELATIONS[number];

/**
 * Links two existing clinic patients as family (same tables the import uses, benefits sharing off).
 * Optionally gives the member a fresh clinic-format ID (written to both ID fields).
 * Returns the new ID when one was assigned.
 */
export async function linkFamilyMember(opts: {
  clinicId: string;
  branchId?: string | null;
  primaryPatientId: string;
  memberPatientId: string;
  memberRelationshipId: string;
  relation: FamilyRelation;
  assignNewId: boolean;
}): Promise<string | null> {
  const { clinicId, primaryPatientId, memberPatientId, relation } = opts;
  if (primaryPatientId === memberPatientId) throw new Error('Choose two different patients');
  const { data: u } = await supabase.auth.getUser();

  const { data: existing } = await supabase.from('patient_family_members' as any)
    .select('id').eq('primary_patient_id', primaryPatientId).eq('related_patient_id', memberPatientId).limit(1);
  if (!existing?.length) {
    const { error: relErr } = await supabase.from('patient_family_relations' as any).insert({
      patient_id: memberPatientId, related_patient_id: primaryPatientId, relation_type: relation, created_by: u.user?.id,
    } as any);
    if (relErr) throw relErr;
    const { error: memErr } = await supabase.from('patient_family_members' as any).insert({
      primary_patient_id: primaryPatientId, related_patient_id: memberPatientId,
      relationship: relation.charAt(0).toUpperCase() + relation.slice(1), clinic_id: clinicId,
      share_membership: false, share_package: false, share_voucher: false, share_wallet: false,
    } as any);
    if (memErr) throw memErr;
  }

  let newId: string | null = null;
  if (opts.assignNewId) {
    const { data, error } = await (supabase.rpc as any)('next_clinic_patient_code', { _clinic_id: clinicId, _branch_id: opts.branchId ?? null });
    if (error) throw error;
    newId = String(data);
    await updateClinicPatientCode(clinicId, opts.memberRelationshipId, newId);
  }

  await supabase.from('audit_logs').insert({
    clinic_id: clinicId, user_id: u.user?.id, entity_type: 'patient', entity_id: memberPatientId,
    action_type: 'patient_family_linked',
    new_values: { primary_patient_id: primaryPatientId, relation, new_patient_id: newId },
    metadata: { source: 'data_integrity_tab' },
  } as any);
  return newId;
}
