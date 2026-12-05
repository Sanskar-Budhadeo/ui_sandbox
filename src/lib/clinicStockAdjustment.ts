import { supabase } from '@/integrations/supabase/client';

interface StockAdjustmentRow {
  item_id: string;
  new_quantity: number;
  expected_quantity: number;
  notes?: string;
}

/** One server transaction owns ledger insertion, stock changes and completion. */
export async function applyClinicStockAdjustment(args: {
  clinicId?: string | null;
  branchId?: string | null;
  rows: StockAdjustmentRow[];
  fileName?: string;
  auditId?: string;
}): Promise<number> {
  if (!args.clinicId) throw new Error('Select a clinic');
  const { data, error } = await supabase.rpc('apply_clinic_stock_adjustments', {
    p_clinic_id: args.clinicId,
    p_branch_id: args.branchId ?? null,
    p_rows: args.rows.map(row => ({ ...row })),
    p_file_name: args.fileName ?? 'inline_adjustment',
    p_audit_id: args.auditId ?? null,
  });
  if (error) throw error;
  return data;
}