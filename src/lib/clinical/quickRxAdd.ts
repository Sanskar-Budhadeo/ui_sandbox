import type { PrescriptionData } from '@/doctor/hooks/useVoicePrescription';
export function addQuickRxItem(data: PrescriptionData, kind: 'product' | 'lab', item: { id?: string; name: string; price?: number; gst?: number; hsn?: string | null }, doctorId?: string): PrescriptionData {
  if (kind === 'lab') return { ...data, lab_tests: [...(data.lab_tests || []), { name: item.name, test_id: item.id || null, book_in_lab: false }] };
  return { ...data, products: [...(data.products || []), { name: item.name, inventory_item_id: item.id || '', quantity: 1, unit_price: item.price || 0, gst_percent: item.gst || 0, hsn_code: item.hsn || null, sold_by: doctorId || null }] };
}