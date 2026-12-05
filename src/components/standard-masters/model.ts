export const MASTER_KINDS = ['procedure', 'pre', 'post', 'consent', 'intake', 'product', 'lab'] as const;
export type MasterKind = typeof MASTER_KINDS[number];
export const MASTER_LABELS: Record<MasterKind, string> = { procedure: 'Procedures', pre: 'Pre-care', post: 'Post-care', consent: 'Consent forms', intake: 'Questionnaires', product: 'Products', lab: 'Lab tests' };
export type FormField = { id: string; label: string; type: string; required: boolean; options?: string[] };
export type Section = { id: string; title: string; content?: string; requiresAcknowledgment?: boolean; fields?: FormField[] };
export type ConsumableRequirement = { name: string; default_quantity: number; is_required: boolean };
export type MasterContent = {
  description?: string;
  duration_minutes?: number;
  base_price?: number;
  hsn_sac_code?: string;
  gst_percent?: number;
  standard_room?: string;
  consumables?: ConsumableRequirement[];
  offset_days?: number;
  message?: string;
  sections?: Section[];
  generic_name?: string;
  instructions?: string;
  sample_type?: string;
};
export type StandardMaster = { id: string; kind: MasterKind; name: string; category: string; procedure_id: string | null; content: MasterContent; is_published: boolean; revision: number };
export function validateMaster(row: Pick<StandardMaster, 'name' | 'kind' | 'procedure_id' | 'content'>): string | null {
  if (!row.name.trim()) return 'Enter a name';
  if (['pre', 'post', 'consent', 'intake'].includes(row.kind) && !row.procedure_id) return 'Select a procedure';
  if (row.kind === 'procedure' && (!Number.isInteger(row.content.duration_minutes) || (row.content.duration_minutes ?? 0) < 5 || (row.content.duration_minutes ?? 0) > 480)) return 'Duration must be 5 to 480 minutes';
  if (row.kind === 'procedure' && row.content.base_price !== undefined && (isNaN(row.content.base_price) || row.content.base_price < 0)) return 'Base price must be a non-negative number';
  if (['pre', 'post'].includes(row.kind) && (!row.content.message?.trim() || !Number.isInteger(row.content.offset_days) || (row.content.offset_days ?? -1) < 0 || (row.content.offset_days ?? 366) > 365)) return 'Enter a message and a day from 0 to 365';
  if (['consent', 'intake'].includes(row.kind) && (!row.content.sections?.length || row.content.sections.some(s => !s.title.trim() || (row.kind === 'consent' ? !s.content?.trim() : !s.fields?.length || s.fields.some(f => !f.label.trim()))))) return 'Complete the form sections';
  return null;
}
export function importSelection(rows: StandardMaster[], selected: string[]): string[] {
  return rows.filter(r => r.is_published && (selected.includes(r.id) || (r.procedure_id && selected.includes(r.procedure_id)))).map(r => r.id);
}
