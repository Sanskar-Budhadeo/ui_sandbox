import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useMemo } from 'react';
import {
  computeDayAvailability,
  DoctorScheduleRow,
  RosterExceptionRow,
  AppointmentRow,
  DayAvailability,
  BranchBusinessHoursRow,
  BranchHolidayRow,
} from '@/consumer/utils/availability';
import { addDays, format } from 'date-fns';
import { permitsDoctorBranchOverlap } from '@/lib/supabase-shared/doctor-branch-overlap';

interface Params {
  doctorId?: string | null;
  branchId?: string | null;
  date: Date | null;
  slotMinutes?: number;
  excludeAppointmentId?: string;
}

export interface AvailabilityResult extends DayAvailability {
  hasError: boolean;
  isLoading: boolean;
  isFetching: boolean;
  refetch: () => void;
  updatedAt: number;
}

/**
 * Live doctor availability for a single date.
 * Consumes doctor_branch_schedules + roster_exceptions + same-day appointments.
 */
export const useDoctorAvailability = ({
  doctorId,
  branchId,
  date,
  slotMinutes = 30,
  excludeAppointmentId,
}: Params): AvailabilityResult => {
  const queryClient = useQueryClient();
  const enabled = !!doctorId && !!date;
  const dayKey = date ? format(date, 'yyyy-MM-dd') : null;
  const overlapQuery = useQuery({
    queryKey: ['branch-doctor-overlap', branchId],
    enabled: !!branchId && branchId !== 'all',
    queryFn: async () => {
      const { data: branch, error: branchError } = await supabase.from('clinic_branches')
        .select('clinic_id').eq('id', branchId).single();
      if (branchError) throw branchError;
      const { data: clinic, error } = await supabase.from('clinics')
        .select('allow_doctor_branch_overlap').eq('id', branch.clinic_id).single();
      if (error) throw error;
      return { clinicId: branch.clinic_id, enabled: clinic.allow_doctor_branch_overlap };
    },
  });

  const doctorProfileQuery = useQuery({
    queryKey: ['doctor-profile-id', doctorId],
    queryFn: async (): Promise<string | null> => {
      if (!doctorId) return null;
      const { data, error } = await supabase
        .from('doctor_profiles')
        .select('id')
        .eq('user_id', doctorId)
        .maybeSingle();
      if (error) throw error;
      if (data?.id) return data.id;

      // In case doctorId is already the doctor_profiles.id
      const { data: direct, error: directErr } = await supabase
        .from('doctor_profiles')
        .select('id')
        .eq('id', doctorId)
        .maybeSingle();
      if (directErr) throw directErr;
      return direct?.id ?? null;
    },
    enabled: !!doctorId,
    staleTime: 10 * 60_000,
  });

  const schedulesQuery = useQuery({
    queryKey: ['doctor-schedules', doctorId, branchId],
    queryFn: async (): Promise<DoctorScheduleRow[]> => {
      const profileId = doctorProfileQuery.data;
      if (!profileId) return [];
      const { data, error } = await supabase
        .from('doctor_branch_schedules')
        .select('day_of_week, start_time, end_time, is_active, effective_from, effective_until, branch_id')
        .eq('doctor_id', profileId);
      if (error) throw error;
      return (data || []) as DoctorScheduleRow[];
    },
    enabled: !!doctorProfileQuery.data,
    staleTime: 5 * 60_000,
  });

  // Fetch exceptions for the next 30 days (cheap, useful for the date strip too).
  const exceptionsQuery = useQuery({
    queryKey: ['roster-exceptions', doctorId],
    queryFn: async (): Promise<RosterExceptionRow[]> => {
      if (!doctorId) return [];
      const today = format(new Date(), 'yyyy-MM-dd');
      const horizon = format(addDays(new Date(), 60), 'yyyy-MM-dd');
      const { data, error } = await supabase
        .from('roster_exceptions')
        .select('exception_date, exception_type, override_start_time, override_end_time, reason')
        .eq('staff_id', doctorId)
        .gte('exception_date', today)
        .lte('exception_date', horizon);
      if (error) throw error;
      return (data || []) as RosterExceptionRow[];
    },
    enabled: !!doctorId,
    staleTime: 60_000,
  });

  const appointmentsQuery = useQuery({
    queryKey: ['doctor-day-appointments', doctorId, dayKey],
    queryFn: async (): Promise<Array<AppointmentRow & { clinic_id?: string | null; branch_id?: string | null }>> => {
      if (!date || !doctorId) return [];
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);
      const { data, error } = await supabase
        .from('appointments')
        .select('id, appointment_date, status, duration_minutes, clinic_id, branch_id')
        .eq('doctor_id', doctorId)
        .gte('appointment_date', dayStart.toISOString())
        .lte('appointment_date', dayEnd.toISOString())
        .is('deleted_at', null);
      if (error) throw error;
      return data || [];
    },
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });

  const businessHoursQuery = useQuery({
    queryKey: ['branch-business-hours', branchId],
    queryFn: async (): Promise<BranchBusinessHoursRow[]> => {
      if (!branchId || branchId === 'all') return [];
      let q = supabase
        .from('branch_business_hours')
        .select('weekday, open_time, close_time, is_closed, operating_mode, shift2_open_time, shift2_close_time');
      if (branchId && branchId !== 'all') {
        q = q.eq('branch_id', branchId);
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as BranchBusinessHoursRow[];
    },
    enabled: !!branchId && branchId !== 'all',
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
    refetchInterval: 30_000,
  });

  const holidaysQuery = useQuery({
    queryKey: ['branch-holidays', branchId],
    queryFn: async (): Promise<BranchHolidayRow[]> => {
      let q = supabase
        .from('branch_holidays')
        .select('holiday_date, label');
      if (branchId && branchId !== 'all') {
        q = q.eq('branch_id', branchId);
      }
      const { data, error } = await q;
      if (error) throw error;
      return (data || []) as BranchHolidayRow[];
    },
    staleTime: 60_000,
  });

  const result = useMemo<DayAvailability>(() => {
    if (!enabled || !date) {
      return { dayOff: false, window: null, slots: [] };
    }
    return computeDayAvailability({
      schedules: schedulesQuery.data || [],
      exceptions: exceptionsQuery.data || [],
      appointments: (appointmentsQuery.data || []).filter(appointment => !permitsDoctorBranchOverlap(
        overlapQuery.data?.enabled === true, overlapQuery.data?.clinicId, branchId, appointment)),
      businessHours: businessHoursQuery.data || [],
      holidays: holidaysQuery.data || [],
      date,
      branchId,
      slotMinutes,
      excludeAppointmentId,
    });
  }, [
    enabled,
    date,
    branchId,
    slotMinutes,
    excludeAppointmentId,
    schedulesQuery.data,
    exceptionsQuery.data,
    appointmentsQuery.data,
    businessHoursQuery.data,
    holidaysQuery.data,
    overlapQuery.data,
  ]);

  return {
    ...result,
    hasError: overlapQuery.isError || doctorProfileQuery.isError || schedulesQuery.isError || exceptionsQuery.isError || appointmentsQuery.isError || businessHoursQuery.isError || holidaysQuery.isError,
    isLoading:
      overlapQuery.isLoading || doctorProfileQuery.isLoading || schedulesQuery.isLoading || exceptionsQuery.isLoading || appointmentsQuery.isLoading || businessHoursQuery.isLoading || holidaysQuery.isLoading,
    isFetching:
      doctorProfileQuery.isFetching || schedulesQuery.isFetching || exceptionsQuery.isFetching || appointmentsQuery.isFetching || businessHoursQuery.isFetching || holidaysQuery.isFetching,
    updatedAt: appointmentsQuery.dataUpdatedAt,
    refetch: () => {
      queryClient.invalidateQueries({ queryKey: ['doctor-day-appointments', doctorId, dayKey] });
      queryClient.invalidateQueries({ queryKey: ['roster-exceptions', doctorId] });
      queryClient.invalidateQueries({ queryKey: ['branch-business-hours', branchId] });
      queryClient.invalidateQueries({ queryKey: ['branch-holidays', branchId] });
    },
  };
};

/**
 * For the date strip — which of the upcoming days are off (leave/holiday or no roster)?
 * Cheap because it reuses the cached schedules + exceptions queries.
 */
export const useDoctorDayOffMap = (
  doctorId?: string | null,
  branchId?: string | null,
  days = 14,
): { offDates: Set<string>; reasonByDate: Record<string, string> } => {
  const schedulesQuery = useQuery({
    queryKey: ['doctor-schedules', doctorId, branchId],
    queryFn: async () => [] as DoctorScheduleRow[],
    enabled: false, // populated by useDoctorAvailability above
  });
  const exceptionsQuery = useQuery({
    queryKey: ['roster-exceptions', doctorId],
    queryFn: async () => [] as RosterExceptionRow[],
    enabled: false,
  });
  const businessHoursQuery = useQuery({
    queryKey: ['branch-business-hours', branchId],
    queryFn: async () => [] as BranchBusinessHoursRow[],
    enabled: false,
  });
  const holidaysQuery = useQuery({
    queryKey: ['branch-holidays', branchId],
    queryFn: async () => [] as BranchHolidayRow[],
    enabled: false,
  });

  return useMemo(() => {
    const off = new Set<string>();
    const reasonByDate: Record<string, string> = {};
    if (!doctorId) return { offDates: off, reasonByDate };
    const schedules = schedulesQuery.data || [];
    const exceptions = exceptionsQuery.data || [];
    for (let i = 0; i < days; i++) {
      const d = addDays(new Date(), i);
      const { dayOff, reason } = computeDayAvailability({
        schedules,
        exceptions,
        appointments: [],
        businessHours: businessHoursQuery.data || [],
        holidays: holidaysQuery.data || [],
        date: d,
        branchId,
      });
      if (dayOff) {
        const key = format(d, 'yyyy-MM-dd');
        off.add(key);
        if (reason) reasonByDate[key] = reason;
      }
    }
    return { offDates: off, reasonByDate };
  }, [doctorId, branchId, days, schedulesQuery.data, exceptionsQuery.data, businessHoursQuery.data, holidaysQuery.data]);
};
