import { supabase } from '@/integrations/supabase/client';
import type { BranchData, ClinicWizardData } from './types';
import { createEmptyBranch } from './types';

export interface SyncedBranch {
  id: string;
  branch_code: string;
  /** -1 = primary branch, otherwise the index inside additional_branches */
  index: number;
  created: boolean;
}

/** Readable code from a branch name, made unique against codes already in use. */
export function makeBranchCode(name: string, taken: Set<string>, fallbackIndex: number): string {
  const base =
    (name || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 8) || `BR${fallbackIndex}`;
  let code = base;
  let n = 2;
  while (taken.has(code)) {
    const suffix = String(n);
    code = `${base.slice(0, Math.max(2, 10 - suffix.length - 1))}-${suffix}`;
    n += 1;
  }
  taken.add(code);
  return code;
}

/**
 * Writes the wizard's branches (primary + additional) to `clinic_branches`.
 *
 * Uses look-up-then-insert/update rather than an upsert conflict target: the
 * clinic branch-code uniqueness rule is a partial index, which PostgREST cannot
 * infer, so the old upsert always failed and additional branches were silently
 * lost — leaving Staff/Kiosk/Schedule saying "no branches" and Review counting 1.
 */
export async function syncWizardBranches(
  clinicId: string,
  data: ClinicWizardData,
): Promise<SyncedBranch[]> {
  const { data: existing, error } = await supabase
    .from('clinic_branches')
    .select('id, branch_name, branch_code')
    .eq('clinic_id', clinicId);
  if (error) throw error;

  const rows = existing || [];
  const byCode = new Map(rows.map((b) => [String(b.branch_code).toUpperCase(), b]));
  const byName = new Map(rows.map((b) => [String(b.branch_name).trim().toLowerCase(), b]));
  const taken = new Set(rows.map((b) => String(b.branch_code).toUpperCase()));

  const specs: Array<{ index: number; branch: BranchData }> = [
    {
      index: -1,
      branch: {
        ...createEmptyBranch(),
        branch_name: data.branch_name || 'Main Branch',
        branch_code: data.branch_code || '',
        branch_address: data.branch_address || data.address || '',
        branch_phone: data.branch_phone || data.phone || '',
        branch_email: data.branch_email || data.email || '',
        branch_is_active: data.branch_is_active,
        doctor_id: data.branch_doctor_id,
        doctor_mode: data.branch_doctor_mode,
        new_doctor: data.branch_new_doctor,
        rooms: data.branch_rooms || [],
      },
    },
    ...(data.additional_branches || []).map((branch, i) => ({ index: i, branch })),
  ];

  const result: SyncedBranch[] = [];

  for (const { index, branch } of specs) {
    const name = (branch.branch_name || '').trim();
    if (!name) continue;

    const typedCode = (branch.branch_code || '').trim().toUpperCase();
    const match =
      (typedCode && byCode.get(typedCode)) || byName.get(name.toLowerCase()) || null;

    const payload = {
      clinic_id: clinicId,
      branch_name: name,
      address: branch.branch_address || data.address || null,
      phone: branch.branch_phone || data.phone || null,
      email: branch.branch_email || data.email || null,
      is_active: branch.branch_is_active,
      doctor_id: branch.doctor_mode === 'existing' && branch.doctor_id ? branch.doctor_id : null,
    };

    let branchId = '';
    let code = '';

    if (match) {
      code = typedCode || String(match.branch_code).toUpperCase();
      const { error: upErr } = await supabase
        .from('clinic_branches')
        .update({ ...payload, branch_code: code })
        .eq('id', match.id);
      if (upErr) throw upErr;
      branchId = match.id;
      result.push({ id: match.id, branch_code: code, index, created: false });
    } else {
      code = typedCode && !taken.has(typedCode)
        ? (taken.add(typedCode), typedCode)
        : makeBranchCode(name, taken, index + 2);

      const { data: created, error: insErr } = await supabase
        .from('clinic_branches')
        .insert({ ...payload, branch_code: code })
        .select('id, branch_code')
        .single();
      if (insErr) throw insErr;
      branchId = created.id;
      result.push({ id: created.id, branch_code: created.branch_code, index, created: true });
    }

    // Persist branch rooms to `clinic_resources` (resource_type: 'room')
    if (branchId) {
      // Always delete existing room resources for this branch (created by wizard)
      // then reinsert the current list. This is the only reliable approach since
      // the PostgREST upsert with onConflict requires a real unique constraint,
      // and a delete+insert correctly handles removals too.
      await (supabase as any)
        .from('clinic_resources')
        .delete()
        .eq('branch_id', branchId)
        .eq('resource_type', 'room');

      if (branch.rooms && branch.rooms.length > 0) {
        const roomRows = branch.rooms
          .map((roomName) => roomName.trim())
          .filter(Boolean)
          .map((roomName) => ({
            clinic_id: clinicId,
            branch_id: branchId,
            resource_name: roomName,
            resource_type: 'room',
            is_available: true,
          }));

        if (roomRows.length > 0) {
          const { error: insertErr } = await (supabase as any)
            .from('clinic_resources')
            .insert(roomRows);
          if (insertErr) {
            console.error('[syncBranches] Failed to insert rooms:', insertErr);
            throw new Error(`Failed to save branch rooms: ${insertErr.message}`);
          }
        }
      }
    }
  }

  return result;
}

/**
 * Reads saved branches back into wizard shape, so reopening a clinic shows every
 * branch that exists instead of only the primary one.
 */
export async function loadClinicBranches(clinicId: string): Promise<Partial<ClinicWizardData>> {
  const [{ data, error }, { data: roomsData }] = await Promise.all([
    supabase
      .from('clinic_branches')
      .select('id, branch_name, branch_code, address, phone, email, is_active, doctor_id, created_at')
      .eq('clinic_id', clinicId)
      .order('created_at', { ascending: true }),
    supabase
      .from('clinic_resources')
      .select('branch_id, resource_name')
      .eq('clinic_id', clinicId)
      .eq('resource_type', 'room'),
  ]);

  if (error || !data?.length) return {};

  const roomsByBranch = new Map<string, string[]>();
  (roomsData || []).forEach((r: any) => {
    if (!r.branch_id) return;
    const list = roomsByBranch.get(r.branch_id) || [];
    list.push(r.resource_name);
    roomsByBranch.set(r.branch_id, list);
  });

  const [primary, ...rest] = data;
  return {
    branch_name: primary.branch_name || 'Main Branch',
    branch_code: primary.branch_code || '',
    branch_address: primary.address || '',
    branch_phone: primary.phone || '',
    branch_email: primary.email || '',
    branch_is_active: primary.is_active ?? true,
    branch_doctor_id: primary.doctor_id || '',
    branch_doctor_mode: primary.doctor_id ? 'existing' : 'none',
    branch_rooms: roomsByBranch.get(primary.id) || [],
    additional_branches: rest.map((b) => ({
      ...createEmptyBranch(),
      branch_name: b.branch_name || '',
      branch_code: b.branch_code || '',
      branch_address: b.address || '',
      branch_phone: b.phone || '',
      branch_email: b.email || '',
      branch_is_active: b.is_active ?? true,
      doctor_id: b.doctor_id || '',
      doctor_mode: (b.doctor_id ? 'existing' : 'none') as BranchData['doctor_mode'],
      rooms: roomsByBranch.get(b.id) || [],
    })),
  };
}
