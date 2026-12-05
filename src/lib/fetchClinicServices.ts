import { filterProceduresForBranch } from '@/lib/branchServiceFilter';
import { supabase } from '@/integrations/supabase/client';

/**
 * Fetch bookable services (clinic_procedures) for a clinic or provider.
 *
 * Procedures are primarily owned by the clinic (`clinic_id`), not by a single doctor.
 * In a staff portal or multi-provider clinic, filtering strictly by `doctor_id`
 * or returning empty when no doctor is selected yet blocks staff from selecting
 * procedures.
 *
 * Strategy:
 * 1. If `clinicIdOverride` is provided, fetch clinic catalogue immediately.
 * 2. If `doctorId` is provided, resolve the doctor's clinic.
 * 3. Fallback: resolve clinic from the authenticated user (staff / admin / doctor).
 * 4. Return all active procedures for that clinic (or doctor-scoped fallback).
 */
export async function fetchClinicServices(
  doctorId?: string | null,
  columns = 'id, procedure_name, procedure_category, duration_minutes, procedure_description, base_price',
  clinicIdOverride?: string | null,
  branchId?: string | null,
  includeInactive = false,
): Promise<any[]> {
  const rows = await fetchClinicServicesRaw(doctorId, columns, clinicIdOverride, includeInactive);
  if (!branchId || branchId === 'all' || rows.length === 0) return rows;
  const filtered = await filterProceduresForBranch(rows, branchId);
  if (!columns.includes('base_price')) return filtered;
  const { data: ov } = await supabase.from('branch_price_overrides').select('procedure_id, override_price')
    .eq('branch_id', branchId).eq('is_active', true).in('procedure_id', filtered.map((r: any) => r.id));
  const map = new Map((ov || []).map((o: any) => [o.procedure_id, Number(o.override_price)]));
  return filtered.map((r: any) => (map.has(r.id) ? { ...r, base_price: map.get(r.id) } : r));
}

async function fetchClinicServicesRaw(
  doctorId?: string | null,
  columns = 'id',
  clinicIdOverride?: string | null,
  includeInactive = false,
): Promise<any[]> {
  let clinicId: string | null = clinicIdOverride ?? null;

  // Explicit context only: a shared provider may work in several clinics.
  if (!clinicId) return [];

  let base = supabase
    .from('clinic_procedures')
    .select(columns.includes('is_active') ? columns : `${columns}, is_active`)
    .order('procedure_name');

  if (!includeInactive) {
    base = base.eq('is_active', true);
  }

  const { data, error } = await base.eq('clinic_id', clinicId);
  if (error) throw error;
  return data || [];
}

/** An existing visit has one saved branch; "all branches" is never a booking context. */
export async function fetchAppointmentServices(clinicId: string, appointmentId: string): Promise<any[]> {
  if (!clinicId || !appointmentId) throw new Error('Clinic and appointment are required');
  const { data: appointment, error } = await supabase.from('appointments')
    .select('branch_id').eq('id', appointmentId).eq('clinic_id', clinicId).maybeSingle();
  if (error) throw error;
  if (!appointment) throw new Error('Appointment unavailable in selected clinic');
  const columns = 'id, procedure_name, procedure_category, duration_minutes, base_price, branch_availability_mode';
  const rows = await fetchClinicServices(null, columns, clinicId, appointment.branch_id);
  // A genuinely branchless visit may only use services offered everywhere.
  return appointment.branch_id ? rows : rows.filter(row => row.branch_availability_mode !== 'selected_branches');
}
