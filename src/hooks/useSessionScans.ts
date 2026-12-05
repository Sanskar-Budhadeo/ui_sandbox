
import { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface SessionScan {
  sessionId: string;
  hasScans: boolean;
  scanCount: number;
  hasAnalysis: boolean;
  analysisType?: 'facial' | 'hair' | 'skin' | null;
  analysisId?: string;
  imageCount: number;
  displayText: string;
}

export const useSessionScans = (sessionIds: string[], filterType?: 'facial' | 'hair' | 'targeted' | null) => {
  const [sessionScans, setSessionScans] = useState<SessionScan[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Memoize sessionIds and filterType to prevent unnecessary re-fetches
  const memoizedSessionIds = useMemo(() => sessionIds, [sessionIds.join(',')]);
  const memoizedFilterType = useMemo(() => filterType, [filterType]);

  // Optimized session data processor with better error handling
  const processSessionData = useCallback((
    scans: any[], 
    facialAnalyses: any[], 
    hairAnalyses: any[], 
    skinAnalyses: any[],
    sessionIds: string[]
  ) => {
    const scansBySession = scans?.reduce((acc, scan) => {
      if (scan.session_id) {
        acc[scan.session_id] = (acc[scan.session_id] || 0) + 1;
      }
      return acc;
    }, {} as Record<string, number>) || {};

    // Create maps for analysis types and image counts
    const facialAnalysisMap = new Map<string, any>();
    const hairAnalysisMap = new Map<string, any>();
    const skinAnalysisMap = new Map<string, any>();

    facialAnalyses?.forEach(analysis => {
      if (analysis.session_id) {
        facialAnalysisMap.set(analysis.session_id, analysis);
      }
    });

    hairAnalyses?.forEach(analysis => {
      if (analysis.session_id) {
        hairAnalysisMap.set(analysis.session_id, analysis);
      }
    });

    skinAnalyses?.forEach(analysis => {
      if (analysis.session_id) {
        skinAnalysisMap.set(analysis.session_id, analysis);
      }
    });

    const analysisBySession = new Set([
      ...(facialAnalyses?.map(a => a.session_id) || []),
      ...(hairAnalyses?.map(a => a.session_id) || []),
      ...(skinAnalyses?.map(a => a.session_id) || [])
    ]);

    return sessionIds.map(sessionId => {
      const hasScans = !!scansBySession[sessionId];
      const scanCount = scansBySession[sessionId] || 0;
      const hasAnalysis = analysisBySession.has(sessionId);
      
      // Determine analysis type and count images
      let analysisType: 'facial' | 'hair' | 'skin' | null = null;
      let analysisId: string | undefined = undefined;
      let imageCount = scanCount; // Default to scan count
      let displayText = `${scanCount} Scans`;

      if (facialAnalysisMap.has(sessionId)) {
        analysisType = 'facial';
        const facial = facialAnalysisMap.get(sessionId);
        analysisId = facial.id;
        // Use generic count since we don't fetch image URLs anymore
        imageCount = 6; // Facial typically has 6 regions
        displayText = 'Facial Analysis';
      } else if (hairAnalysisMap.has(sessionId)) {
        analysisType = 'hair';
        const hair = hairAnalysisMap.get(sessionId);
        analysisId = hair.id;
        // Use generic count since we don't fetch image URLs anymore
        imageCount = 6; // Hair typically has 6 views
        displayText = 'Hair Analysis';
      } else if (skinAnalysisMap.has(sessionId)) {
        analysisType = 'skin';
        const skin = skinAnalysisMap.get(sessionId);
        analysisId = skin.id;
        displayText = scanCount > 0 ? `${scanCount} Scans` : 'Analysis';
      } else if (scanCount > 0) {
        displayText = `${scanCount} Scans`;
      } else {
        displayText = '0 Scans';
      }
      
      return {
        sessionId,
        hasScans,
        scanCount,
        hasAnalysis,
        analysisType,
        analysisId,
        imageCount,
        displayText
      };
    });
  }, []);

  const fetchSessionScans = useCallback(async () => {
    if (memoizedSessionIds.length === 0) {
      setSessionScans([]);
      setLoading(false);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      // Immediate fallback data for faster perceived performance
      const fallbackData = memoizedSessionIds.map(sessionId => ({
        sessionId,
        hasScans: false,
        scanCount: 0,
        hasAnalysis: false,
        analysisType: null as 'facial' | 'hair' | 'skin' | null,
        analysisId: undefined,
        imageCount: 0,
        displayText: 'Loading...'
      }));
      setSessionScans(fallbackData);

      // Dedupe session IDs to prevent duplicate queries
      const uniqueSessionIds = [...new Set(memoizedSessionIds)];
      
      // Optimized batch processing - larger batch size for better performance
      const BATCH_SIZE = 20;
      const sessionBatches = [];
      for (let i = 0; i < uniqueSessionIds.length; i += BATCH_SIZE) {
        sessionBatches.push(uniqueSessionIds.slice(i, i + BATCH_SIZE));
      }

      let allSessionData: SessionScan[] = [];

      // Process batches in parallel - no artificial delays
      const batchPromises = sessionBatches.map(async (batch) => {
        try {
          // Build queries based on filter type - only fetch lightweight data
          const TIMEOUT = 8000;
          
          // Always fetch scans
          const scansPromise = supabase
            .from('scans')
            .select('session_id')
            .in('session_id', batch)
            .not('session_id', 'is', null)
            .abortSignal(AbortSignal.timeout(TIMEOUT));

          // Only fetch lightweight metadata - NO IMAGE DATA
          const facialPromise = (!memoizedFilterType || memoizedFilterType === 'facial')
            ? supabase
                .from('comprehensive_facial_analysis')
                .select('id, session_id, created_at')
                .in('session_id', batch)
                .not('session_id', 'is', null)
                .abortSignal(AbortSignal.timeout(TIMEOUT))
            : Promise.resolve({ data: [], error: null });

          const hairPromise = (!memoizedFilterType || memoizedFilterType === 'hair')
            ? supabase
                .from('comprehensive_hair_analysis')
                .select('id, session_id, created_at')
                .in('session_id', batch)
                .not('session_id', 'is', null)
                .abortSignal(AbortSignal.timeout(TIMEOUT))
            : Promise.resolve({ data: [], error: null });

          const skinPromise = (!memoizedFilterType || memoizedFilterType === 'targeted')
            ? supabase
                .from('targeted_skin_analysis')
                .select('id, session_id')
                .in('session_id', batch)
                .not('session_id', 'is', null)
                .abortSignal(AbortSignal.timeout(TIMEOUT))
            : Promise.resolve({ data: [], error: null });

          const [scansResult, facialResult, hairResult, skinResult] = await Promise.allSettled([
            scansPromise,
            facialPromise,
            hairPromise,
            skinPromise
          ]);

          // Extract data with error handling
          const scans = scansResult.status === 'fulfilled' ? scansResult.value.data || [] : [];
          const facialAnalyses = facialResult.status === 'fulfilled' ? facialResult.value.data || [] : [];
          const hairAnalyses = hairResult.status === 'fulfilled' ? hairResult.value.data || [] : [];
          const skinAnalyses = skinResult.status === 'fulfilled' ? skinResult.value.data || [] : [];

          // Process this batch's data
          const batchSessionData = processSessionData(
            scans, 
            facialAnalyses, 
            hairAnalyses, 
            skinAnalyses,
            batch
          );

          return batchSessionData;
        } catch (error) {
          console.warn(`Batch fetch failed:`, error);
          // Return fallback data for failed batch
          return batch.map(sessionId => ({
            sessionId,
            hasScans: false,
            scanCount: 0,
            hasAnalysis: false,
            analysisType: null as 'facial' | 'hair' | 'skin' | null,
            analysisId: undefined,
            imageCount: 0,
            displayText: 'Load failed'
          }));
        }
      });

      // Wait for all batches to complete
      const batchResults = await Promise.allSettled(batchPromises);
      
      // Combine all batch results
      batchResults.forEach(result => {
        if (result.status === 'fulfilled') {
          allSessionData = [...allSessionData, ...result.value];
        }
      });

      // Sort by original session order and update state
      const orderedSessionData = memoizedSessionIds.map(sessionId => 
        allSessionData.find(data => data.sessionId === sessionId) || {
          sessionId,
          hasScans: false,
          scanCount: 0,
          hasAnalysis: false,
          analysisType: null as 'facial' | 'hair' | 'skin' | null,
          analysisId: undefined,
          imageCount: 0,
          displayText: 'No data'
        }
      );

      setSessionScans(orderedSessionData);

    } catch (error) {
      console.error('Critical error in fetchSessionScans:', error);
      setError(error.message || 'Failed to load session data');
      
      // Keep fallback data on critical error
      const errorFallback = memoizedSessionIds.map(sessionId => ({
        sessionId,
        hasScans: false,
        scanCount: 0,
        hasAnalysis: false,
        analysisType: null as 'facial' | 'hair' | 'skin' | null,
        analysisId: undefined,
        imageCount: 0,
        displayText: 'Error'
      }));
      setSessionScans(errorFallback);
    } finally {
      setLoading(false);
    }
  }, [memoizedSessionIds, memoizedFilterType, processSessionData]);

  useEffect(() => {
    fetchSessionScans();
  }, [fetchSessionScans]);

  // Optimized realtime subscription with debouncing - only subscribe to relevant tables
  useEffect(() => {
    if (memoizedSessionIds.length === 0) return;

    let refreshTimeout: NodeJS.Timeout;
    
    const debouncedRefresh = () => {
      clearTimeout(refreshTimeout);
      refreshTimeout = setTimeout(() => {
        fetchSessionScans();
      }, 300); // Debounce refreshes by 300ms
    };

    // Only subscribe to the relevant table(s) based on filter type
    let channel = supabase.channel('session-analysis-updates');

    // If no filter or facial filter, subscribe to facial analysis
    if (!memoizedFilterType || memoizedFilterType === 'facial') {
      channel = channel.on('postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'comprehensive_facial_analysis'
        }, 
        (payload) => {
          if (memoizedSessionIds.includes(payload.new.session_id)) {
            debouncedRefresh();
          }
        }
      );
    }

    // If no filter or hair filter, subscribe to hair analysis
    if (!memoizedFilterType || memoizedFilterType === 'hair') {
      channel = channel.on('postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'comprehensive_hair_analysis'
        }, 
        (payload) => {
          if (memoizedSessionIds.includes(payload.new.session_id)) {
            debouncedRefresh();
          }
        }
      );
    }

    // If no filter or targeted filter, subscribe to skin analysis
    if (!memoizedFilterType || memoizedFilterType === 'targeted') {
      channel = channel.on('postgres_changes', 
        { 
          event: 'INSERT', 
          schema: 'public', 
          table: 'targeted_skin_analysis'
        }, 
        (payload) => {
          if (memoizedSessionIds.includes(payload.new.session_id)) {
            debouncedRefresh();
          }
        }
      );
    }

    channel.subscribe();

    return () => {
      clearTimeout(refreshTimeout);
      channel.unsubscribe();
    };
  }, [memoizedSessionIds, memoizedFilterType, fetchSessionScans]);

  return { sessionScans, loading, error, refreshSessionScans: fetchSessionScans };
};
