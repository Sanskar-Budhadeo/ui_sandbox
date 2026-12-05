import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/**
 * Aggregate metric hooks backed by the pre-computed `analytics` materialized
 * views (refreshed every 5 minutes by pg_cron) and read through gated
 * security-definer RPCs. These replace per-page exact-count waterfalls, which
 * measured 200ms-1.4s each because every count re-evaluated RLS row by row.
 *
 * Anything that must be to-the-second (today's queue, invoice balances, stock
 * on hand) should keep reading base tables directly.
 */

export interface ClinicMetrics {
  clinicId: string;
  branchId: string | null;
  patients: number;
  appointmentsToday: number;
  appointments30d: number;
  openInvoices: number;
  outstandingAmount: number;
  revenue30d: number;
  activeBranches: number;
  activeStaff: number;
  lowStockItems: number;
  expiringBatches: number;
  refreshedAt: string;
  pending?: boolean;
}

export interface DoctorMetrics {
  doctorId: string;
  clinicId: string | null;
  activePatients: number;
  sessions30d: number;
  activeSessions: number;
  appointmentsToday: number;
  appointments30d: number;
  pendingApprovals: number;
  revenue30d: number;
  refreshedAt: string;
  pending?: boolean;
}

export function useClinicMetrics(clinicId?: string | null, branchId?: string | null) {
  return useQuery({
    queryKey: ['clinic-metrics', clinicId, branchId ?? 'all'],
    enabled: !!clinicId,
    staleTime: 2 * 60_000,
    queryFn: async (): Promise<ClinicMetrics> => {
      const { data, error } = await supabase.rpc('get_clinic_metrics', {
        p_clinic_id: clinicId!,
        p_branch_id: branchId ?? null,
      });
      if (error) throw error;
      return data as unknown as ClinicMetrics;
    },
  });
}

export function useDoctorMetrics(doctorId?: string | null) {
  return useQuery({
    queryKey: ['doctor-metrics', doctorId],
    enabled: !!doctorId,
    staleTime: 2 * 60_000,
    queryFn: async (): Promise<DoctorMetrics> => {
      const { data, error } = await supabase.rpc('get_doctor_metrics', {
        p_doctor_id: doctorId!,
      });
      if (error) throw error;
      return data as unknown as DoctorMetrics;
    },
  });
}

export interface AnalyticsRefreshRow {
  view: string;
  status: string;
  durationMs: number | null;
  rows: number | null;
  startedAt?: string;
  finishedAt: string | null;
  error: string | null;
}

export function useAnalyticsRefreshStatus(enabled = true) {
  return useQuery({
    queryKey: ['analytics-refresh-status'],
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<AnalyticsRefreshRow[]> => {
      const { data, error } = await supabase.rpc('get_analytics_refresh_status');
      if (error) throw error;
      return (data as unknown as AnalyticsRefreshRow[]) ?? [];
    },
  });
}

export async function refreshAnalyticsViews(): Promise<AnalyticsRefreshRow[]> {
  const { data, error } = await supabase.rpc('refresh_analytics_views');
  if (error) throw error;
  return (data as unknown as AnalyticsRefreshRow[]) ?? [];
}
