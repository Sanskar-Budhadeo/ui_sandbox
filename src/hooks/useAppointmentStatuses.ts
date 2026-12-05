import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useContext } from 'react';
import { CalendarClinicContext } from '@/components/calendar/CalendarClinicContext';
import { useClinic } from '@/hooks/useClinic';
import { mergeCalendarStatuses, readStatusOverrides } from '@/lib/appointmentStatusSettings';

export interface AppointmentStatus {
  id: string;
  status_code: string;
  status_name: string;
  description: string | null;
  color_bg: string;
  color_text: string | null;
  color_border: string | null;
  display_order: number;
  is_terminal: boolean;
  is_active: boolean;
}

export interface StatusColors {
  bg: string;
  text: string;
  border: string;
}

export const useAppointmentStatuses = (explicitClinicId?: string) => {
  const inheritedClinicId = useContext(CalendarClinicContext);
  const { clinic } = useClinic();
  const clinicId = explicitClinicId ?? inheritedClinicId ?? clinic?.id;
  const { data: baseStatuses = [], isLoading, error } = useQuery({
    queryKey: ['appointment-statuses'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('appointment_statuses')
        .select('*')
        .order('display_order');

      if (error) throw error;
      return data as AppointmentStatus[];
    },
  });

  const clinicQuery = useQuery({
    queryKey: ['calendar-status-settings', clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return {};
      const { data, error } = await supabase.from('clinics').select('settings').eq('id', clinicId).single();
      if (error) throw error;
      return readStatusOverrides(data.settings);
    },
  });
  const allStatuses = mergeCalendarStatuses(baseStatuses, clinicQuery.data ?? {});
  const statuses = allStatuses.filter(s => s.is_active);

  // Get color classes for a status
  const getStatusColors = (statusCode: string): StatusColors => {
    const status = allStatuses.find(s => s.status_code === statusCode);
    return {
      bg: status?.color_bg ?? 'bg-muted',
      text: status?.color_text ?? 'text-muted-foreground',
      border: status?.color_border ?? 'border-border',
    };
  };

  // Get status label
  const getStatusLabel = (statusCode: string): string => {
    const status = allStatuses.find(s => s.status_code === statusCode);
    return status?.status_name ?? statusCode;
  };

  // Check if status is terminal (completed, cancelled, no_show)
  const isTerminalStatus = (statusCode: string): boolean => {
    const status = allStatuses.find(s => s.status_code === statusCode);
    return status?.is_terminal ?? false;
  };

  // Get legend items for StatusLegendBar
  const legendItems = statuses.map(s => ({
    label: s.status_name,
    color: s.color_bg,
  }));

  return {
    statuses,
    allStatuses,
    baseStatuses,
    legendItems,
    getStatusColors,
    getStatusLabel,
    isTerminalStatus,
    isLoading: isLoading || clinicQuery.isLoading,
    error: error ?? clinicQuery.error,
  };
};
