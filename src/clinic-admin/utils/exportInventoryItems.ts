import * as XLSX from 'xlsx';
import { format } from 'date-fns';

export interface InventoryItemExportRow {
  item_code?: string | null;
  item_name: string;
  item_category?: string | null;
  product_type?: string | null;
  unit_of_measure?: string | null;
  current_stock?: number | null;
  minimum_stock?: number | null;
  reorder_level?: number | null;
  mrp?: number | null;
  purchase_price?: number | null;
  selling_price?: number | null;
  hsn_code?: string | null;
  manufacturer?: string | null;
  is_active?: boolean | null;
}

const headers: { key: keyof InventoryItemExportRow; label: string }[] = [
  { key: 'item_code', label: 'Code' },
  { key: 'item_name', label: 'Name' },
  { key: 'item_category', label: 'Category' },
  { key: 'product_type', label: 'Type' },
  { key: 'unit_of_measure', label: 'UoM' },
  { key: 'current_stock', label: 'Current Stock' },
  { key: 'minimum_stock', label: 'Min Stock' },
  { key: 'reorder_level', label: 'Reorder Level' },
  { key: 'purchase_price', label: 'Purchase Price' },
  { key: 'selling_price', label: 'Selling Price' },
  { key: 'mrp', label: 'MRP' },
  { key: 'hsn_code', label: 'HSN' },
  { key: 'manufacturer', label: 'Manufacturer' },
  { key: 'is_active', label: 'Active' },
];

function shape(rows: InventoryItemExportRow[]) {
  return rows.map((r) => {
    const out: Record<string, unknown> = {};
    headers.forEach((h) => { out[h.label] = r[h.key] ?? ''; });
    return out;
  });
}

export function exportInventoryItemsToXlsx(rows: InventoryItemExportRow[], filenamePrefix = 'inventory') {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(shape(rows));
  XLSX.utils.book_append_sheet(wb, ws, 'Inventory');
  XLSX.writeFile(wb, `${filenamePrefix}_${format(new Date(), 'yyyyMMdd_HHmm')}.xlsx`);
}

export function exportInventoryItemsToCsv(rows: InventoryItemExportRow[], filenamePrefix = 'inventory') {
  const ws = XLSX.utils.json_to_sheet(shape(rows));
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}_${format(new Date(), 'yyyyMMdd_HHmm')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
