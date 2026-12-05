import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Embedding coverage for one master table.
 *
 * Uses the `get_embedding_coverage` RPC (one round trip, counts computed in the
 * database) instead of two unfiltered `count: 'exact'` requests per table, which
 * had to walk the full RLS policy stack twice for every card on the page.
 */
export function useEmbeddingStatus(tableName: string) {
  const [totalCount, setTotalCount] = useState(0);
  const [nullCount, setNullCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchStatus = useCallback(async () => {
    try {
      const { data, error } = await (supabase as any).rpc('get_embedding_coverage');
      if (error) throw error;

      const row = (Array.isArray(data) ? data : []).find(
        (r: any) => r.table_name === tableName
      );

      setTotalCount(Number(row?.total_rows) || 0);
      setNullCount(Number(row?.missing_rows) || 0);
    } catch (err) {
      console.error('Error fetching embedding status:', err);
    } finally {
      setLoading(false);
    }
  }, [tableName]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  return {
    totalCount,
    nullCount,
    readyCount: totalCount - nullCount,
    allReady: nullCount === 0 && totalCount > 0,
    loading,
    refetch: fetchStatus,
  };
}
