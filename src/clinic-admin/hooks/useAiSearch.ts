import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

type MatchFunction =
  | 'match_clinic_procedures'
  | 'match_drug_master'
  | 'match_drug_brands'
  | 'match_medications'
  | 'match_lab_test_catalog'
  | 'match_prescription_templates'
  | 'match_inventory_items';

const TABLE_TO_RPC: Record<string, MatchFunction> = {
  clinic_procedures: 'match_clinic_procedures',
  drug_master: 'match_drug_master',
  drug_brands: 'match_drug_brands',
  medications: 'match_medications',
  lab_test_catalog: 'match_lab_test_catalog',
  prescription_templates: 'match_prescription_templates',
  inventory_items: 'match_inventory_items',
};

interface AiSearchResult {
  id: string;
  similarity: number;
}

export function useAiSearch(tableName: string) {
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<AiSearchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const search = useCallback(async (query: string) => {
    if (!query.trim()) {
      setResults(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Step 1: Get query embedding from edge function
      const { data: embData, error: embError } = await supabase.functions.invoke('generate-embeddings', {
        body: { query_text: query },
      });
      if (embError) throw embError;
      if (!embData?.embedding) throw new Error(embData?.unavailable ? 'AI search is temporarily unavailable (AI credits exhausted). Use normal search.' : 'No embedding returned');

      // Step 2: Call match RPC
      const rpcName = TABLE_TO_RPC[tableName];
      if (!rpcName) throw new Error(`No match function for table: ${tableName}`);

      const { data: matchData, error: matchError } = await supabase.rpc(rpcName as any, {
        query_embedding: JSON.stringify(embData.embedding),
        match_threshold: 0.3,
        match_count: 20,
      });

      if (matchError) throw matchError;
      setResults((matchData as any[]) || []);
    } catch (err: any) {
      console.error('AI search error:', err);
      setError(err.message);
      setResults(null);
    } finally {
      setLoading(false);
    }
  }, [tableName]);

  const clearResults = useCallback(() => {
    setResults(null);
    setError(null);
  }, []);

  return { search, results, loading, error, clearResults };
}
