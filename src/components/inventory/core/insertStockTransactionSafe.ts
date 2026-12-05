/**
 * Safe wrapper around inserting into `stock_transactions`.
 *
 * The DB trigger `update_stock_on_transaction` mutates
 * `inventory_items.current_stock` whenever a row is inserted into
 * `stock_transactions`. Callers must NOT also manually update
 * `inventory_items.current_stock` or the change will be applied twice.
 *
 * This wrapper enforces that contract at runtime by:
 *   1. Snapshotting current_stock before the insert
 *   2. Inserting the transaction row
 *   3. Re-reading current_stock after the insert
 *   4. Asserting that (after - before) === inserted quantity
 *
 * On mismatch it logs loudly to the console and shows a toast so any
 * future double-write regression is caught immediately.
 *
 * Limitations:
 *   - Two extra SELECT round-trips per write (~50-100ms). Use only on
 *     low-frequency mutating paths (adjustments, refunds, sales).
 *   - Not transactional. Concurrent writes to the same item between
 *     snapshots can pollute the comparison. We detect this by checking
 *     that the most recent stock_transactions row for the item is ours;
 *     if not, we skip the assertion rather than false-alarm.
 *   - `toleranceForCappedStock` accepts a smaller-magnitude actual delta
 *     when stock_after === 0 (the trigger floors stock at 0 for sales).
 */
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface InsertStockTxnInput {
  inventoryItemId: string;
  quantity: number; // signed: positive = add, negative = subtract
  transactionType: string; // 'adjustment' | 'sale' | 'refund_restore' | etc.
  clinicId: string;
  branchId?: string | null;
  referenceId?: string | null;
  referenceType?: string | null;
  invoiceId?: string | null;
  unitPrice?: number | null;
  notes?: string | null;
  performedBy?: string | null;
  adjustmentReasonId?: string | null;
  adjustmentNotes?: string | null;
}

export interface MismatchInfo {
  inventoryItemId: string;
  expected: number;
  actual: number;
  stock_before: number;
  stock_after: number;
  transactionType: string;
  referenceId?: string | null;
}

export interface InsertStockTxnResult {
  ok: boolean;
  stock_before: number | null;
  stock_after: number | null;
  expected?: number;
  actual?: number;
  transactionId?: string | null;
  error?: string;
  mismatch?: MismatchInfo;
}

export interface InsertStockTxnOptions {
  /** Called when the post-insert delta does not match the inserted quantity. */
  onMismatch?: (info: MismatchInfo) => void;
  /**
   * Accept smaller-magnitude actual delta when stock_after === 0.
   * Use for `sale` / dispense paths where the trigger may floor stock at 0.
   */
  toleranceForCappedStock?: boolean;
  /** Suppress the default toast on mismatch (still logs + calls onMismatch). */
  silent?: boolean;
}

const defaultOnMismatch = (info: MismatchInfo) => {
  toast.error('Stock integrity warning', {
    description: `Expected delta ${info.expected} but stock changed by ${info.actual}. Please refresh and verify.`,
  });
};

export async function insertStockTransactionSafe(
  input: InsertStockTxnInput,
  opts: InsertStockTxnOptions = {},
): Promise<InsertStockTxnResult> {
  const {
    inventoryItemId,
    quantity,
    transactionType,
    clinicId,
    branchId,
    referenceId,
    referenceType,
    invoiceId,
    unitPrice,
    notes,
    performedBy,
    adjustmentReasonId,
    adjustmentNotes,
  } = input;

  // 1. Snapshot before
  const { data: beforeRow, error: beforeErr } = await supabase
    .from('inventory_items')
    .select('current_stock')
    .eq('id', inventoryItemId)
    .single();

  if (beforeErr) {
    return { ok: false, stock_before: null, stock_after: null, error: beforeErr.message };
  }
  const stock_before = Number(beforeRow?.current_stock ?? 0);

  // 2. Insert transaction
  const insertPayload: Record<string, any> = {
    clinic_id: clinicId,
    inventory_item_id: inventoryItemId,
    transaction_type: transactionType,
    quantity,
  };
  if (branchId !== undefined) insertPayload.branch_id = branchId;
  if (referenceId !== undefined) insertPayload.reference_id = referenceId;
  if (referenceType !== undefined) insertPayload.reference_type = referenceType;
  if (invoiceId !== undefined) insertPayload.invoice_id = invoiceId;
  if (unitPrice !== undefined && unitPrice !== null) insertPayload.unit_price = unitPrice;
  if (notes !== undefined) insertPayload.notes = notes;
  if (performedBy !== undefined) insertPayload.performed_by = performedBy;
  if (adjustmentReasonId !== undefined) insertPayload.adjustment_reason_id = adjustmentReasonId;
  if (adjustmentNotes !== undefined) insertPayload.adjustment_notes = adjustmentNotes;

  const { data: txnRow, error: insertErr } = await supabase
    .from('stock_transactions')
    .insert(insertPayload as any)
    .select('id')
    .single();

  if (insertErr) {
    return { ok: false, stock_before, stock_after: null, error: insertErr.message };
  }
  const transactionId = txnRow?.id ?? null;

  // 3. Snapshot after
  const { data: afterRow, error: afterErr } = await supabase
    .from('inventory_items')
    .select('current_stock')
    .eq('id', inventoryItemId)
    .single();

  if (afterErr) {
    // Insert succeeded; just couldn't verify
    console.warn('[StockGuard] post-insert read failed:', afterErr.message);
    return { ok: true, stock_before, stock_after: null, transactionId };
  }
  const stock_after = Number(afterRow?.current_stock ?? 0);
  const actualDelta = stock_after - stock_before;

  // 4. Concurrency check — confirm our txn is the latest for this item.
  const { data: latestTxn } = await supabase
    .from('stock_transactions')
    .select('id')
    .eq('inventory_item_id', inventoryItemId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (latestTxn && transactionId && latestTxn.id !== transactionId) {
    console.warn(
      '[StockGuard] concurrent write detected; skipping integrity assertion',
      { inventoryItemId, ourTxn: transactionId, latestTxn: latestTxn.id },
    );
    return { ok: true, stock_before, stock_after, transactionId };
  }

  // 5. Assert delta matches
  let isMatch = actualDelta === quantity;

  if (!isMatch && opts.toleranceForCappedStock && stock_after === 0) {
    // Trigger floored stock at 0; accept smaller-magnitude deduction.
    // e.g. quantity = -5 against stock_before = 3 → actualDelta = -3, stock_after = 0
    if (quantity < 0 && actualDelta < 0 && Math.abs(actualDelta) <= Math.abs(quantity)) {
      isMatch = true;
    }
  }

  if (!isMatch) {
    const mismatch: MismatchInfo = {
      inventoryItemId,
      expected: quantity,
      actual: actualDelta,
      stock_before,
      stock_after,
      transactionType,
      referenceId,
    };
    console.error('[StockGuard] Delta mismatch', mismatch);
    if (opts.onMismatch) {
      opts.onMismatch(mismatch);
    } else if (!opts.silent) {
      defaultOnMismatch(mismatch);
    }
    return {
      ok: false,
      stock_before,
      stock_after,
      expected: quantity,
      actual: actualDelta,
      transactionId,
      mismatch,
    };
  }

  return { ok: true, stock_before, stock_after, transactionId };
}
