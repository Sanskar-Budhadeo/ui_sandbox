import * as XLSX from 'xlsx';
import { format } from 'date-fns';

interface POLineExport {
  item_name: string;
  quantity_ordered: number;
  unit_price: number;
  tax_percent: number;
  total_amount: number;
}

interface PurchaseOrderExport {
  po_number: string;
  po_date: string;
  expected_delivery_date?: string | null;
  status: string;
  tax_type?: string | null;
  notes?: string | null;
  subtotal?: number | null;
  tax_amount?: number | null;
  total_amount?: number | null;
  vendor_name?: string | null;
  invoice_number?: string | null;
  invoice_date?: string | null;
}

export function exportPurchaseOrderToXlsx(po: PurchaseOrderExport, items: POLineExport[]) {
  const wb = XLSX.utils.book_new();

  const headerRows: (string | number | null)[][] = [
    ['Purchase Order', po.po_number],
    ['Supplier', po.vendor_name || '-'],
    ['Order Date', po.po_date ? format(new Date(po.po_date), 'dd MMM yyyy') : '-'],
    ['Expected Delivery', po.expected_delivery_date ? format(new Date(po.expected_delivery_date), 'dd MMM yyyy') : '-'],
    ['Status', po.status],
    ['Tax Type', po.tax_type || 'exclusive'],
    ['Invoice Number', po.invoice_number || '-'],
    ['Invoice Date', po.invoice_date ? format(new Date(po.invoice_date), 'dd MMM yyyy') : '-'],
    ['Notes', po.notes || '-'],
    [],
    ['Item', 'Quantity', 'Unit Price', 'Tax %', 'Line Total'],
    ...items.map(i => [i.item_name, i.quantity_ordered, i.unit_price, i.tax_percent, i.total_amount]),
    [],
    ['', '', '', 'Subtotal', po.subtotal ?? 0],
    ['', '', '', 'Tax', po.tax_amount ?? 0],
    ['', '', '', 'Total', po.total_amount ?? 0],
  ];

  const ws = XLSX.utils.aoa_to_sheet(headerRows);
  ws['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 14 }, { wch: 10 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Purchase Order');
  XLSX.writeFile(wb, `${po.po_number}.xlsx`);
}
