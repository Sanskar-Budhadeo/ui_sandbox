import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';

export async function loadInventory(clinicId: string, branchId?: string | null) {
  let items = supabase.from('inventory_items').select('*').eq('clinic_id', clinicId).order('item_name').order('id');
  // Join through inventory_items instead of putting the entire clinic's IDs in the URL.
  let batches = supabase.from('stock_batches').select('*, inventory_items!inner(clinic_id, branch_id)')
    .eq('inventory_items.clinic_id', clinicId).order('expiry_date').order('id');
  if (branchId) {
    items = items.eq('branch_id', branchId);
    batches = batches.eq('inventory_items.branch_id', branchId).eq('branch_id', branchId);
  }
  const results = await Promise.all([
    fetchAllRows(items), fetchAllRows(batches),
    fetchAllRows(supabase.from('vendors').select('*').eq('clinic_id', clinicId).order('vendor_name').order('id')),
  ]);
  for (const result of results) if (result.error) throw result.error;
  return { items: results[0].data || [], batches: results[1].data || [], vendors: results[2].data || [] };
}