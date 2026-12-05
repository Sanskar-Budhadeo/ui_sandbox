import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface AnalysisData {
  id: string;
  session_id: string;
  analysis_type: 'facial' | 'hair' | 'skin';
  data?: any;
}

export const useAnalysisData = () => {
  const [cache, setCache] = useState<Record<string, AnalysisData>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});

  const getAnalysisForSession = useCallback(async (sessionId: string, type: 'facial' | 'hair' | 'skin'): Promise<AnalysisData | null> => {
    const cacheKey = `${sessionId}-${type}`;
    
    // Return cached data if available
    if (cache[cacheKey]) {
      return cache[cacheKey];
    }

    // Return null if already loading
    if (loading[cacheKey]) {
      return null;
    }

    setLoading(prev => ({ ...prev, [cacheKey]: true }));

    try {
      let query;
      let analysisType = type;

      switch (type) {
        case 'facial':
          query = supabase
            .from('comprehensive_facial_analysis')
            .select('id, session_id')
            .eq('session_id', sessionId)
            .eq('is_active', true)
            .single();
          break;
        case 'hair':
          query = supabase
            .from('comprehensive_hair_analysis')
            .select('id, session_id')
            .eq('session_id', sessionId)
            .eq('is_active', true)
            .single();
          break;
        case 'skin':
          // First try the new unified analysis_results table
          const unifiedQuery = supabase
            .from('analysis_results')
            .select('id, session_id')
            .eq('session_id', sessionId)
            .eq('analysis_type', 'skin_targeted')
            .eq('is_active', true)
            .maybeSingle();
          
          const { data: unifiedData } = await unifiedQuery;
          if (unifiedData) {
            const analysisData: AnalysisData = {
              id: unifiedData.id,
              session_id: unifiedData.session_id,
              analysis_type: type,
              data: unifiedData
            };
            setCache(prev => ({ ...prev, [cacheKey]: analysisData }));
            setLoading(prev => ({ ...prev, [cacheKey]: false }));
            return analysisData;
          }
          
          // Fallback to profile_skin_analyses for legacy data
          const { data, error } = await supabase
            .from('profile_skin_analyses')
            .select('id, user_id')
            .eq('user_id', sessionId)
            .eq('is_active', true)
            .single();
          
          if (error || !data) {
            setLoading(prev => ({ ...prev, [cacheKey]: false }));
            return null;
          }
          
          const analysisData: AnalysisData = {
            id: data.id,
            session_id: sessionId,
            analysis_type: type
          };
          
          setCache(prev => ({ ...prev, [cacheKey]: analysisData }));
          setLoading(prev => ({ ...prev, [cacheKey]: false }));
          return analysisData;
          break;
      }

      const { data, error } = await query;
      
      if (error || !data) {
        setLoading(prev => ({ ...prev, [cacheKey]: false }));
        return null;
      }

      const analysisData: AnalysisData = {
        id: data.id,
        session_id: data.session_id,
        analysis_type: analysisType,
        data
      };

      // Cache the result
      setCache(prev => ({ ...prev, [cacheKey]: analysisData }));
      setLoading(prev => ({ ...prev, [cacheKey]: false }));

      return analysisData;
    } catch (error) {
      console.error(`Error fetching ${type} analysis for session ${sessionId}:`, error);
      setLoading(prev => ({ ...prev, [cacheKey]: false }));
      return null;
    }
  }, [cache, loading]);

  const clearCache = useCallback(() => {
    setCache({});
    setLoading({});
  }, []);

  return {
    getAnalysisForSession,
    clearCache,
    isLoading: (sessionId: string, type: 'facial' | 'hair' | 'skin') => 
      loading[`${sessionId}-${type}`] || false
  };
};