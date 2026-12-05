import { supabase } from '@/integrations/supabase/client';
import type { DrillFilters, DrillKind, DrillResult, DrillRow } from './drillDownTypes';
import { NO_SHOW_STATUSES, noShowDateRange } from '@/lib/reports/noShowReport';

const MAX_ROWS = 200;
const sb: any = supabase;

const fmtMoney = (n: number) => `₹${(n ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

type ProfileLookup = Record<string, { full_name?: string | null; phone?: string | null; email?: string | null }>;

async function fetchProfilesByIds(ids: Array<string | null | undefined>): Promise<ProfileLookup> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean))) as string[];
  if (!uniqueIds.length) return {};

  const { data, error } = await sb
    .from('profiles')
    .select('id, full_name, phone, email')
    .in('id', uniqueIds);

  if (error) return {};
  return Object.fromEntries((data ?? []).map((p: any) => [p.id, p]));
}

async function fetchDoctorNamesByIds(ids: Array<string | null | undefined>): Promise<Record<string, string>> {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean))) as string[];
  if (!uniqueIds.length) return {};
  const { data } = await sb
    .from('profiles')
    .select('id, full_name')
    .in('id', uniqueIds);
  return Object.fromEntries((data ?? []).map((p: any) => [p.id, p.full_name ?? '—']));
}

function timeOfDay(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function applyDateRange(query: any, column: string, f: DrillFilters) {
  if (f.date) {
    // Full-day window so timestamp columns match any time on that date
    const next = new Date(f.date);
    next.setDate(next.getDate() + 1);
    const nextStr = next.toISOString().slice(0, 10);
    query = query.gte(column, f.date).lt(column, nextStr);
  } else {
    if (f.dateFrom) query = query.gte(column, f.dateFrom);
    if (f.dateTo) query = query.lte(column, `${f.dateTo}T23:59:59.999`);
  }
  return query;
}

async function fetchInvoices(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('invoices')
    .select('id, invoice_number, invoice_date, total_amount, payment_status, status, doctor_id, patient_id, branch_id')
    .eq('clinic_id', f.clinicId)
    .order('invoice_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'invoice_date', f);
  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.doctorId) q = q.eq('doctor_id', f.doctorId);
  if (f.patientId) q = q.eq('patient_id', f.patientId);
  if (f.paymentStatus) q = q.eq('payment_status', f.paymentStatus);
  if (f.status) q = q.eq('status', f.status);

  const { data, error } = await q;
  if (error) throw error;

  const [profiles, doctors] = await Promise.all([
    fetchProfilesByIds((data ?? []).map((r: any) => r.patient_id)),
    fetchDoctorNamesByIds((data ?? []).map((r: any) => r.doctor_id)),
  ]);

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.invoice_number ?? 'Invoice',
    secondary: profiles[r.patient_id]?.full_name || undefined,
    date: r.invoice_date,
    amount: Number(r.total_amount ?? 0),
    status: r.payment_status ?? r.status,
    href: `/clinic-admin/billing?invoice=${r.id}`,
    meta: [
      { label: 'Patient', value: profiles[r.patient_id]?.full_name ?? '—' },
      { label: 'Doctor', value: doctors[r.doctor_id] ?? '—' },
    ],
    raw: r,
  }));

  const totalAmount = rows.reduce((s, r) => s + (r.amount ?? 0), 0);
  return { rows, total: rows.length, totalAmount, truncated: rows.length >= MAX_ROWS };
}

async function fetchAppointments(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('appointments')
    .select('id, appointment_date, appointment_type, status, doctor_id, patient_id, branch_id, notes, duration_minutes')
    .eq('clinic_id', f.clinicId)
    .order('appointment_date', { ascending: false })
    .limit(MAX_ROWS);

  const from = f.date || f.dateFrom;
  const to = f.date || f.dateTo;
  if (from && to) {
    const range = noShowDateRange(from, to);
    q = q.gte('appointment_date', range.from).lt('appointment_date', range.until);
  } else q = applyDateRange(q, 'appointment_date', f);
  q = q.is('deleted_at', null);
  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.doctorId) q = q.eq('doctor_id', f.doctorId);
  if (f.patientId) q = q.eq('patient_id', f.patientId);
  if (f.status === 'no_show') {
    q = q.in('status', NO_SHOW_STATUSES);
  } else if (f.status) q = q.eq('status', f.status);

  const { data, error } = await q;
  if (error) throw error;

  const [profiles, doctors, branchResult] = await Promise.all([
    fetchProfilesByIds((data ?? []).map((r: any) => r.patient_id)),
    fetchDoctorNamesByIds((data ?? []).map((r: any) => r.doctor_id)),
    sb.from('clinic_branches').select('id,branch_name').eq('clinic_id', f.clinicId),
  ]);
  if (branchResult.error) throw branchResult.error;
  const branchNames = new Map((branchResult.data ?? []).map((b: any) => [b.id, b.branch_name]));

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: profiles[r.patient_id]?.full_name?.trim() || 'Patient',
    secondary: profiles[r.patient_id]?.phone || undefined,
    date: r.appointment_date,
    status: r.status,
    href: `/clinic-admin/appointments?id=${r.id}`,
    meta: [
      { label: 'Time', value: timeOfDay(r.appointment_date) || '—' },
      { label: 'Branch', value: String(branchNames.get(r.branch_id) ?? '—') },
      { label: 'Type', value: r.appointment_type ?? '—' },
      { label: 'Doctor', value: doctors[r.doctor_id] ?? '—' },
      { label: 'Duration', value: r.duration_minutes ? `${r.duration_minutes}m` : '—' },
    ],
    raw: r,
  }));

  return { rows, total: rows.length, truncated: rows.length >= MAX_ROWS };
}

async function fetchProcedureBookings(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('procedure_bookings')
    .select('id, start_date, booking_status, doctor_id, patient_id, procedure_id, branch_id, total_sessions, completed_sessions, clinic_procedures(procedure_name, base_price)')
    .order('start_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'start_date', f);
  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.doctorId) q = q.eq('doctor_id', f.doctorId);
  if (f.patientId) q = q.eq('patient_id', f.patientId);
  if (f.procedureId) q = q.eq('procedure_id', f.procedureId);
  if (f.status) q = q.eq('booking_status', f.status);

  const { data, error } = await q;
  if (error) throw error;

  const profiles = await fetchProfilesByIds((data ?? []).map((r: any) => r.patient_id));

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.clinic_procedures?.procedure_name ?? 'Procedure',
    secondary: profiles[r.patient_id]?.full_name || undefined,
    date: r.start_date,
    amount: Number(r.clinic_procedures?.base_price ?? 0),
    status: r.booking_status,
    meta: [
      { label: 'Patient', value: profiles[r.patient_id]?.full_name ?? '—' },
      { label: 'Sessions', value: `${r.completed_sessions ?? 0}/${r.total_sessions ?? 0}` },
    ],
    raw: r,
  }));

  return { rows, total: rows.length, totalAmount: rows.reduce((s, r) => s + (r.amount ?? 0), 0), truncated: rows.length >= MAX_ROWS };
}

async function fetchSessions(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('procedure_sessions')
    .select('id, scheduled_date, status, session_number, booking_id, procedure_bookings!inner(doctor_id, patient_id, procedure_id, branch_id, clinic_id, clinic_procedures(procedure_name))')
    .order('scheduled_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'scheduled_date', f);
  if (f.status) q = q.eq('status', f.status);
  if (f.clinicId) q = q.eq('procedure_bookings.clinic_id', f.clinicId);
  if (f.branchId) q = q.eq('procedure_bookings.branch_id', f.branchId);
  if (f.doctorId) q = q.eq('procedure_bookings.doctor_id', f.doctorId);
  if (f.patientId) q = q.eq('procedure_bookings.patient_id', f.patientId);
  if (f.procedureId) q = q.eq('procedure_bookings.procedure_id', f.procedureId);

  const { data, error } = await q;
  if (error) throw error;

  const profiles = await fetchProfilesByIds((data ?? []).map((r: any) => r.procedure_bookings?.patient_id));

  let rows: DrillRow[] = (data ?? []).map((r: any) => {
    const b = r.procedure_bookings;
    return {
      id: r.id,
      primary: b?.clinic_procedures?.procedure_name ?? 'Session',
      secondary: profiles[b?.patient_id]?.full_name || undefined,
      date: r.scheduled_date,
      status: r.status,
      meta: [
        { label: 'Patient', value: profiles[b?.patient_id]?.full_name ?? '—' },
        { label: 'Session #', value: r.session_number ?? '—' },
      ],
      raw: r,
    };
  });

  if (f.extra?.procedure_name) {
    const target = String(f.extra.procedure_name).toLowerCase();
    rows = rows.filter((r) => (r.primary ?? '').toLowerCase() === target);
  }

  return { rows, total: rows.length, truncated: rows.length >= MAX_ROWS };
}

async function fetchPatients(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('clinic_patient_relationships')
    .select('patient_id, created_at')
    .eq('clinic_id', f.clinicId)
    .order('created_at', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'created_at', f);
  if (f.extra?.ids?.length) q = q.in('patient_id', f.extra.ids.slice(0, MAX_ROWS));

  const { data, error } = await q;
  if (error) throw error;

  const profiles = await fetchProfilesByIds((data ?? []).map((r: any) => r.patient_id));

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.patient_id,
    primary: profiles[r.patient_id]?.full_name?.trim() || 'Patient',
    secondary: profiles[r.patient_id]?.phone ?? profiles[r.patient_id]?.email,
    date: r.created_at,
    href: `/clinic-admin/patient-profile/${r.patient_id}`,
    raw: r,
  }));

  return { rows, total: rows.length, truncated: rows.length >= MAX_ROWS };
}

async function fetchPayments(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('payments')
    .select('id, payment_number, payment_date, amount, payment_method, status, is_refund, invoice_id, invoices(invoice_number, branch_id, doctor_id, patient_id)')
    .eq('clinic_id', f.clinicId)
    .order('payment_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'payment_date', f);
  if (f.paymentMode) q = q.ilike('payment_method', f.paymentMode);
  if (f.extra?.invoice_id) q = q.eq('invoice_id', f.extra.invoice_id);
  if (f.extra?.is_refund != null) q = q.eq('is_refund', f.extra.is_refund);

  const { data, error } = await q;
  if (error) throw error;

  const profiles = await fetchProfilesByIds((data ?? []).map((r: any) => r.invoices?.patient_id));

  let rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.invoices?.invoice_number ?? r.payment_number ?? 'Payment',
    secondary: profiles[r.invoices?.patient_id]?.full_name || undefined,
    date: r.payment_date,
    amount: Number(r.amount ?? 0),
    status: r.is_refund ? 'refund' : r.status,
    meta: [
      { label: 'Method', value: r.payment_method ?? '—' },
      { label: 'Patient', value: profiles[r.invoices?.patient_id]?.full_name ?? '—' },
    ],
    raw: r,
  }));

  if (f.branchId) rows = rows.filter((r: any) => r.raw?.invoices?.branch_id === f.branchId);
  if (f.doctorId) rows = rows.filter((r: any) => r.raw?.invoices?.doctor_id === f.doctorId);

  return { rows, total: rows.length, totalAmount: rows.reduce((s, r) => s + (r.amount ?? 0), 0), truncated: rows.length >= MAX_ROWS };
}

async function fetchStockMovements(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('stock_movements')
    .select('id, movement_type, quantity, movement_date, product_id, reference_type, products(name)')
    .order('movement_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'movement_date', f);
  if (f.productId) q = q.eq('product_id', f.productId);
  if (f.extra?.movement_type) q = q.eq('movement_type', f.extra.movement_type);

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.products?.name ?? 'Product',
    secondary: `${r.movement_type} • qty ${r.quantity}`,
    date: r.movement_date,
    status: r.movement_type,
    raw: r,
  }));

  return { rows, total: rows.length, truncated: rows.length >= MAX_ROWS };
}

async function fetchLeads(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('patient_enquiries')
    .select('id, patient_name, phone, status, source, created_at, converted_at, branch_id')
    .eq('clinic_id', f.clinicId)
    .order('created_at', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'created_at', f);
  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.status) q = q.eq('status', f.status);
  if (f.extra?.source) q = q.eq('source', f.extra.source);
  if (f.extra?.converted_only) q = q.not('converted_at', 'is', null);

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.patient_name ?? 'Lead',
    secondary: r.phone ?? r.source,
    date: r.created_at,
    status: r.status,
    raw: r,
  }));

  return { rows, total: rows.length, truncated: rows.length >= MAX_ROWS };
}



async function fetchStockTransactions(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('stock_transactions')
    .select('id, transaction_type, transaction_date, quantity, unit_price, total_amount, inventory_item_id, batch_id, branch_id, reference_type, reference_id, inventory_items(item_name, item_code)')
    .eq('clinic_id', f.clinicId)
    .order('transaction_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'transaction_date', f);
  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.productId) q = q.eq('inventory_item_id', f.productId);
  if (f.extra?.inventory_item_id) q = q.eq('inventory_item_id', f.extra.inventory_item_id);
  if (f.extra?.batch_id) q = q.eq('batch_id', f.extra.batch_id);
  if (f.extra?.transaction_type) q = q.eq('transaction_type', f.extra.transaction_type);
  if (Array.isArray(f.extra?.transaction_types)) q = q.in('transaction_type', f.extra.transaction_types);

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.inventory_items?.item_name ?? 'Item',
    secondary: `${r.transaction_type} • qty ${r.quantity}${r.inventory_items?.item_code ? ` • ${r.inventory_items.item_code}` : ''}`,
    date: r.transaction_date,
    amount: Number(r.total_amount ?? (r.quantity * (r.unit_price ?? 0))),
    status: r.transaction_type,
    raw: r,
  }));

  return { rows, total: rows.length, totalAmount: rows.reduce((s, r) => s + (r.amount ?? 0), 0), truncated: rows.length >= MAX_ROWS };
}

async function fetchPurchaseOrders(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('purchase_orders')
    .select('id, po_number, po_date, total_amount, status, vendor_id, branch_id, vendors(vendor_name)')
    .eq('clinic_id', f.clinicId)
    .order('po_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'po_date', f);
  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.vendorId) q = q.eq('vendor_id', f.vendorId);
  if (f.status) q = q.eq('status', f.status);

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.po_number ?? 'Purchase order',
    secondary: r.vendors?.vendor_name,
    date: r.po_date,
    amount: Number(r.total_amount ?? 0),
    status: r.status,
    href: `/clinic-admin/purchase-orders?id=${r.id}`,
    raw: r,
  }));

  return { rows, total: rows.length, totalAmount: rows.reduce((s, r) => s + (r.amount ?? 0), 0), truncated: rows.length >= MAX_ROWS };
}

async function fetchInventoryWriteoffs(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('inventory_writeoffs')
    .select('id, writeoff_date, quantity, total_value, writeoff_type, reason, inventory_item_id, branch_id, inventory_items(item_name, item_code)')
    .eq('clinic_id', f.clinicId)
    .order('writeoff_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'writeoff_date', f);
  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.productId) q = q.eq('inventory_item_id', f.productId);
  if (f.extra?.inventory_item_id) q = q.eq('inventory_item_id', f.extra.inventory_item_id);
  if (f.extra?.writeoff_type) q = q.eq('writeoff_type', f.extra.writeoff_type);

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.inventory_items?.item_name ?? 'Item',
    secondary: [r.writeoff_type, r.reason].filter(Boolean).join(' • '),
    date: r.writeoff_date,
    amount: Number(r.total_value ?? 0),
    status: r.writeoff_type,
    raw: r,
  }));

  return { rows, total: rows.length, totalAmount: rows.reduce((s, r) => s + (r.amount ?? 0), 0), truncated: rows.length >= MAX_ROWS };
}

async function fetchStockBatches(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('stock_batches')
    .select('id, batch_number, expiry_date, quantity_available, purchase_price, inventory_item_id, branch_id, inventory_items(item_name, item_code, clinic_id)')
    .gt('quantity_available', 0)
    .order('expiry_date', { ascending: true })
    .limit(MAX_ROWS);

  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.productId) q = q.eq('inventory_item_id', f.productId);
  if (f.extra?.inventory_item_id) q = q.eq('inventory_item_id', f.extra.inventory_item_id);
  if (f.extra?.expiry_before) q = q.lte('expiry_date', f.extra.expiry_before);
  if (f.extra?.expiry_after) q = q.gte('expiry_date', f.extra.expiry_after);
  if (f.clinicId) q = q.eq('inventory_items.clinic_id', f.clinicId);

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.inventory_items?.item_name ?? 'Item',
    secondary: `Batch ${r.batch_number ?? '—'} • qty ${r.quantity_available}`,
    date: r.expiry_date,
    amount: Number((r.quantity_available ?? 0) * (r.purchase_price ?? 0)),
    status: r.expiry_date && new Date(r.expiry_date) < new Date() ? 'expired' : undefined,
    raw: r,
  }));

  return { rows, total: rows.length, totalAmount: rows.reduce((s, r) => s + (r.amount ?? 0), 0), truncated: rows.length >= MAX_ROWS };
}

async function fetchInventoryTransfers(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('inventory_transfers')
    .select('id, transfer_number, status, created_at, source_branch_id, destination_branch_id, source_branch:clinic_branches!inventory_transfers_source_branch_id_fkey(branch_name), destination_branch:clinic_branches!inventory_transfers_destination_branch_id_fkey(branch_name), inventory_transfer_items(quantity_sent, unit_cost)')
    .eq('clinic_id', f.clinicId)
    .order('created_at', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'created_at', f);
  if (f.status) q = q.eq('status', f.status);
  if (f.extra?.transfer_id) q = q.eq('id', f.extra.transfer_id);

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => {
    const items = r.inventory_transfer_items ?? [];
    const value = items.reduce((s: number, it: any) => s + Number(it.quantity_sent ?? 0) * Number(it.unit_cost ?? 0), 0);
    return {
      id: r.id,
      primary: r.transfer_number ?? 'Stock transfer',
      secondary: `${r.source_branch?.branch_name ?? '—'} → ${r.destination_branch?.branch_name ?? '—'} • ${items.length} items`,
      date: r.created_at,
      amount: value,
      status: r.status,
      raw: r,
    };
  });

  return { rows, total: rows.length, totalAmount: rows.reduce((s, r) => s + (r.amount ?? 0), 0), truncated: rows.length >= MAX_ROWS };
}

async function fetchInventoryItems(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('inventory_items')
    .select('id, item_name, item_code, item_category, current_stock, minimum_stock, purchase_price, mrp, branch_id')
    .eq('clinic_id', f.clinicId)
    .eq('is_active', true)
    .order('item_name', { ascending: true })
    .limit(MAX_ROWS);

  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.categoryId) q = q.eq('item_category', f.categoryId);
  if (f.extra?.category) q = q.eq('item_category', f.extra.category);
  if (f.extra?.low_stock) q = q.filter('current_stock', 'lte', 'minimum_stock');

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.item_name ?? 'Item',
    secondary: [r.item_code, r.item_category].filter(Boolean).join(' • '),
    amount: Number((r.current_stock ?? 0) * (r.purchase_price ?? 0)),
    status: (r.current_stock ?? 0) <= (r.minimum_stock ?? 0) ? 'low-stock' : undefined,
    raw: r,
  }));

  return { rows, total: rows.length, totalAmount: rows.reduce((s, r) => s + (r.amount ?? 0), 0), truncated: rows.length >= MAX_ROWS };
}

async function fetchCashRegisters(f: DrillFilters): Promise<DrillResult> {
  let q = sb
    .from('cash_registers')
    .select('id, register_date, status, opening_balance, expected_closing_balance, total_counted, cash_variance, variance_notes, branch_id')
    .eq('clinic_id', f.clinicId)
    .order('register_date', { ascending: false })
    .limit(MAX_ROWS);

  q = applyDateRange(q, 'register_date', f);
  if (f.branchId) q = q.eq('branch_id', f.branchId);
  if (f.status) q = q.eq('status', f.status);

  const { data, error } = await q;
  if (error) return { rows: [], total: 0 };

  const rows: DrillRow[] = (data ?? []).map((r: any) => ({
    id: r.id,
    primary: r.register_date,
    secondary: r.variance_notes ?? `Expected ₹${Number(r.expected_closing_balance ?? 0).toLocaleString()}`,
    date: r.register_date,
    amount: Number(r.cash_variance ?? 0),
    status: r.status,
    raw: r,
  }));

  return { rows, total: rows.length, truncated: rows.length >= MAX_ROWS };
}

export async function fetchDrillData(kind: DrillKind, filters: DrillFilters): Promise<DrillResult> {
  switch (kind) {
    case 'invoices': return fetchInvoices(filters);
    case 'appointments': return fetchAppointments(filters);
    case 'procedure_bookings': return fetchProcedureBookings(filters);
    case 'sessions': return fetchSessions(filters);
    case 'patients': return fetchPatients(filters);
    case 'payments': return fetchPayments(filters);
    case 'stock_movements':
    case 'stock_transactions': return fetchStockTransactions(filters);
    case 'leads': return fetchLeads(filters);
    case 'purchase_orders': return fetchPurchaseOrders(filters);
    case 'inventory_writeoffs': return fetchInventoryWriteoffs(filters);
    case 'stock_batches': return fetchStockBatches(filters);
    case 'inventory_transfers': return fetchInventoryTransfers(filters);
    case 'inventory_items': return fetchInventoryItems(filters);
    case 'cash_registers': return fetchCashRegisters(filters);
    default: return { rows: [], total: 0 };
  }
}

export { fmtMoney };
