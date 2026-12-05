/**
 * Audit trail for clinic settings, branding (logo / letterhead), document
 * templates and onboarding checklist changes. Every write goes to
 * `clinic_settings_audit` so an admin can always answer "who changed what and
 * when" for a clinic during and after onboarding.
 */
import { supabase } from '@/integrations/supabase/client';

export type ClinicAuditArea =
  | 'clinic_settings'
  | 'branding'
  | 'document_template'
  | 'checklist'
  | 'master_data'
  | 'credentials'
  | 'role_access';

export interface ClinicAuditEntryInput {
  clinicId: string | null | undefined;
  branchId?: string | null;
  area: ClinicAuditArea;
  /** Onboarding checklist item id, when the change came from the checklist. */
  itemId?: string | null;
  /** created | updated | deleted | uploaded | approved | activated | imported */
  action: string;
  targetTable?: string | null;
  targetId?: string | null;
  summary?: string | null;
  before?: unknown;
  after?: unknown;
}

export interface ClinicAuditEntry {
  id: string;
  clinic_id: string;
  branch_id: string | null;
  area: string;
  item_id: string | null;
  action: string;
  target_table: string | null;
  target_id: string | null;
  summary: string | null;
  before_data: any;
  after_data: any;
  changed_by: string | null;
  changed_by_role: string | null;
  created_at: string;
}

/** Strip huge/binary-ish values so the audit row stays small and readable. */
const compact = (value: unknown): any => {
  if (value == null) return null;
  if (typeof value !== 'object') return value;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(value as Record<string, any>)) {
    if (v == null) continue;
    if (typeof v === 'string' && v.length > 500) out[k] = `${v.slice(0, 500)}…`;
    else if (typeof v === 'object') out[k] = JSON.stringify(v).slice(0, 500);
    else out[k] = v;
  }
  return out;
};

/**
 * Best-effort audit write — never throws, so a logging failure can never block
 * the settings save the user just made.
 */
export async function logClinicSettingsChange(entry: ClinicAuditEntryInput): Promise<void> {
  try {
    if (!entry.clinicId) return;
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData?.user?.id ?? null;
    if (!userId) return;

    let role: string | null = null;
    const { data: platform } = await supabase
      .from('admin_users')
      .select('role')
      .eq('user_id', userId)
      .maybeSingle();
    if (platform?.role) role = `platform:${platform.role}`;
    if (!role) {
      const { data: clinicAdmin } = await supabase
        .from('clinic_admins')
        .select('admin_role')
        .eq('user_id', userId)
        .eq('clinic_id', entry.clinicId)
        .maybeSingle();
      if (clinicAdmin?.admin_role) role = `clinic:${clinicAdmin.admin_role}`;
    }

    await supabase.from('clinic_settings_audit').insert({
      clinic_id: entry.clinicId,
      branch_id: entry.branchId ?? null,
      area: entry.area,
      item_id: entry.itemId ?? null,
      action: entry.action,
      target_table: entry.targetTable ?? null,
      target_id: entry.targetId ?? null,
      summary: entry.summary ?? null,
      before_data: compact(entry.before),
      after_data: compact(entry.after),
      changed_by: userId,
      changed_by_role: role,
    });
  } catch (err) {
    console.warn('[clinicSettingsAudit] could not record change', err);
  }
}

/** Recent audit entries for a clinic, optionally narrowed to one checklist item. */
export async function fetchClinicSettingsAudit(
  clinicId: string,
  options?: { itemId?: string | null; area?: ClinicAuditArea; limit?: number },
): Promise<ClinicAuditEntry[]> {
  let query = supabase
    .from('clinic_settings_audit')
    .select('*')
    .eq('clinic_id', clinicId)
    .order('created_at', { ascending: false })
    .limit(options?.limit ?? 50);

  if (options?.itemId) query = query.eq('item_id', options.itemId);
  if (options?.area) query = query.eq('area', options.area);

  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as ClinicAuditEntry[];
}
