import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';

interface PdfStatus {
  id: string;
  analysis_id: string;
  analysis_type: string;
  pdf_status: 'generating' | 'ready' | 'failed';
  pdf_url: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  generated_at: string | null;
}

export const usePdfStatus = (analysisId: string | null, analysisType: string) => {
  const [hasShownToast, setHasShownToast] = useState(false);

  const { data: pdfStatus, refetch } = useQuery({
    queryKey: ['pdf-status', analysisId],
    queryFn: async () => {
      if (!analysisId) return null;
      
      const { data, error } = await supabase
        .from('analysis_pdf_status')
        .select('*')
        .eq('analysis_id', analysisId)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error fetching PDF status:', error);
        return null;
      }

      return data as PdfStatus | null;
    },
    enabled: !!analysisId,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data || data.pdf_status === 'generating') {
        return 2000;
      }
      return false;
    },
  });

  useEffect(() => {
    if (pdfStatus?.pdf_status === 'ready' && pdfStatus.pdf_url && !hasShownToast) {
      setHasShownToast(true);
      
      toast({
        title: "📄 Report Ready",
        description: "Your detailed PDF report is ready to download",
      });
    }

    if (pdfStatus?.pdf_status === 'failed' && !hasShownToast) {
      setHasShownToast(true);
      
      toast({
        title: "❌ Report Generation Failed",
        description: pdfStatus.error_message || "Unable to generate PDF report",
        variant: "destructive",
        duration: 8000,
      });
    }
  }, [pdfStatus, hasShownToast]);

  useEffect(() => {
    setHasShownToast(false);
  }, [analysisId]);

  return {
    pdfStatus,
    isGenerating: pdfStatus?.pdf_status === 'generating',
    isReady: pdfStatus?.pdf_status === 'ready',
    isFailed: pdfStatus?.pdf_status === 'failed',
    pdfUrl: pdfStatus?.pdf_url,
    refetch,
  };
};
