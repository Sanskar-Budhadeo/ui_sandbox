import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface CommunicationLog {
  id: string;
  channel: string;
  message_type: string;
  recipient_phone: string | null;
  recipient_name: string | null;
  status: string;
  error_message: string | null;
  sent_at: string;
  delivered_at: string | null;
  template_name: string | null;
  message_content: string | null;
  sent_by: string | null;
  metadata: Record<string, any> | null;
}

export interface LogFilters {
  channel?: string;
  status?: string;
  messageType?: string;
  dateFrom?: string;
  dateTo?: string;
}

export const useCommunicationLogs = (clinicId: string | null) => {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [filters, setFilters] = useState<LogFilters>({});

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['communication-logs', clinicId, page, pageSize, filters],
    queryFn: async () => {
      if (!clinicId) return { logs: [], total: 0 };

      let query = supabase
        .from('communication_logs')
        .select('*', { count: 'exact' })
        .eq('clinic_id', clinicId)
        .order('sent_at', { ascending: false });

      if (filters.channel) query = query.eq('channel', filters.channel);
      if (filters.status) query = query.eq('status', filters.status);
      if (filters.messageType) query = query.eq('message_type', filters.messageType);
      if (filters.dateFrom) query = query.gte('sent_at', filters.dateFrom);
      if (filters.dateTo) query = query.lte('sent_at', filters.dateTo + 'T23:59:59');

      const from = (page - 1) * pageSize;
      query = query.range(from, from + pageSize - 1);

      const { data: logs, count, error } = await query;
      if (error) throw error;

      return { logs: (logs || []) as CommunicationLog[], total: count || 0 };
    },
    enabled: !!clinicId,
  });

  const { data: stats } = useQuery({
    queryKey: ['communication-stats', clinicId],
    queryFn: async () => {
      if (!clinicId) return { total: 0, delivered: 0, failed: 0 };

      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: logs } = await supabase
        .from('communication_logs')
        .select('status')
        .eq('clinic_id', clinicId)
        .gte('sent_at', thirtyDaysAgo.toISOString());

      const total = logs?.length || 0;
      const delivered = logs?.filter(l => l.status === 'delivered' || l.status === 'sent').length || 0;
      const failed = logs?.filter(l => l.status === 'failed').length || 0;

      return { total, delivered, failed };
    },
    enabled: !!clinicId,
  });

  return {
    logs: data?.logs || [],
    total: data?.total || 0,
    stats: stats || { total: 0, delivered: 0, failed: 0 },
    page,
    pageSize,
    setPage,
    setPageSize,
    filters,
    setFilters,
    isLoading,
    refetch,
  };
};
