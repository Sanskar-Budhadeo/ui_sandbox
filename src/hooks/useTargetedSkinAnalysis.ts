
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { invokeWithRetry } from '@/lib/invokeWithRetry';
import { extractFunctionError } from '@/lib/supabaseFunctionError';

interface TargetedAnalysisRequest {
  imageUrl: string;
  region: string;
  patientId: string;
  doctorId: string;
  clinicId?: string;
  sessionId?: string;
  scanId?: string;
  patientHistory?: any;
  enhancedMode?: boolean;
  /** Taxonomy keys that select the ORGAN / SCAN prompt layers + region-specific report schema. */
  regionKey?: string;
  subcategoryKey?: string;
  diseaseKey?: string;
}


interface TargetedAnalysisResult {
  success: boolean;
  analysisId?: string;
  analysis?: any;
  error?: string;
  imageQualityScore?: number;
  recommendedRetake?: boolean;
}

import { preprocessScanImage } from '@/lib/scans/imagePreprocessor';

export const useTargetedSkinAnalysis = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();

  const analyzeTargetedSkin = async (request: TargetedAnalysisRequest): Promise<TargetedAnalysisResult> => {
    setIsAnalyzing(true);
    
    try {
      let effectiveImageUrl = request.imageUrl;
      if (effectiveImageUrl && effectiveImageUrl.startsWith('data:image')) {
        try {
          const preprocessed = await preprocessScanImage(effectiveImageUrl, {
            maxWidth: 1920,
            maxHeight: 1080,
            quality: 0.85,
            mimeType: 'image/jpeg',
          });
          effectiveImageUrl = preprocessed.dataUrl;
        } catch (prepErr) {
          console.warn('[useTargetedSkinAnalysis] Preprocessing error, using raw image:', prepErr);
        }
      }

      console.log('Sending enhanced targeted skin analysis request:', {
        region: request.region,
        regionKey: request.regionKey,
        subcategoryKey: request.subcategoryKey,
        patientId: request.patientId,
        doctorId: request.doctorId,
        sessionId: request.sessionId,
        scanId: request.scanId,
        enhancedMode: request.enhancedMode || true,
        imageSize: effectiveImageUrl.length
      });

      
      const { data, error } = await invokeWithRetry<any>(
        'analyze-targeted-skin',
        {
          ...request,
          imageUrl: effectiveImageUrl,
          enhancedMode: true, // Always use enhanced mode for comprehensive analysis
          analysisVersion: '3.0'
        },
        {
          timeoutMs: 150_000,
          onRetry: () => {
            toast({
              title: 'Retrying analysis',
              description: 'The AI service was slow to respond. Trying once more…',
            });
          },
        }
      );

      console.log('Enhanced targeted skin analysis response:', { data, error });

      if (error) {
        console.error('Supabase function error:', error);
        throw new Error(await extractFunctionError(error));
      }

      if (!data || !data.success) {
        console.error('Analysis failed:', data);
        throw new Error(data?.error || 'Analysis failed');
      }

      // Check image quality and provide feedback
      const imageQuality = data.analysis?.analysis_data?.image_quality_assessment || data.analysis?.image_quality_assessment;
      let qualityMessage = `Targeted ${request.region} analysis completed successfully`;

      // Derive a numeric score if not provided
      const qualityText = imageQuality?.overall_quality as string | undefined;
      const derivedScore = typeof imageQuality?.overall_score === 'number' ? imageQuality.overall_score :
        qualityText === 'excellent' ? 95 :
        qualityText === 'good' ? 80 :
        qualityText === 'fair' ? 60 :
        qualityText === 'poor' ? 40 : undefined;

      if (imageQuality) {
        const score = typeof imageQuality.overall_score === 'number' ? imageQuality.overall_score : derivedScore;
        if (typeof score === 'number') {
          if (score < 60) {
            qualityMessage += ` (Note: Image quality could be improved - ${score}% quality score)`;
          } else if (score >= 80) {
            qualityMessage += ` with excellent image quality (${score}%)`;
          }
        }
      }

      // Check for critical findings
      const criticalFindings = (data.analysis?.analysis_data?.red_flags_detected?.length > 0) ||
                               (data.analysis?.red_flags_detected?.length > 0);
      const risk = data.analysis?.analysis_data?.risk_stratification || data.analysis?.risk_stratification;
      const highRisk = risk?.malignancy_risk === 'high' ||
                       risk?.malignancy_risk === 'very_high' ||
                       risk?.biopsy_recommended === true;

      // Mark session as completed AFTER successful analysis (centralized: also links appointment)
      if (request.sessionId) {
        try {
          const { completeScanSession } = await import('@/lib/scan-session');
          await completeScanSession(request.sessionId, {
            analysisId: (data as any)?.analysisId ?? (data as any)?.analysis?.id ?? null,
            completionPercentage: 100,
          });
          console.log('✅ Session marked as completed:', request.sessionId);
        } catch (sessionUpdateError) {
          console.error('Error updating session status:', sessionUpdateError);
        }
      }

      if (criticalFindings || highRisk) {
        toast({
          title: "⚠️ Critical Findings Detected",
          description: "Analysis shows concerning features requiring immediate medical attention",
          variant: "destructive",
        });
      } else {
        toast({
          title: "✅ Analysis Complete",
          description: qualityMessage,
        });
      }

      const finalScore = typeof imageQuality?.overall_score === 'number' ? imageQuality.overall_score : derivedScore;
      return {
        success: true,
        analysisId: data.analysisId,
        analysis: data.analysis,
        imageQualityScore: finalScore,
        recommendedRetake: typeof finalScore === 'number' ? finalScore < 60 : false
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Analysis failed';
      console.error('Enhanced targeted skin analysis error:', error);
      
      toast({
        title: "❌ Analysis Failed",
        description: errorMessage,
        variant: "destructive",
      });

      return {
        success: false,
        error: errorMessage
      };
    } finally {
      setIsAnalyzing(false);
    }
  };

  const retakeImageForBetterQuality = async (originalRequest: TargetedAnalysisRequest, newImageUrl: string): Promise<TargetedAnalysisResult> => {
    console.log('Retaking image for better quality analysis');
    
    return await analyzeTargetedSkin({
      ...originalRequest,
      imageUrl: newImageUrl,
      enhancedMode: true
    });
  };

  const compareFollowUpAnalysis = async (
    currentAnalysisId: string,
    previousAnalysisId: string,
    patientId: string,
    doctorId: string
  ) => {
    try {
      const { data, error } = await supabase.functions.invoke('compare-skin-analysis', {
        body: {
          currentAnalysisId,
          previousAnalysisId,
          patientId,
          doctorId,
          analysisType: 'targeted_skin'
        }
      });

      if (error) throw new Error(await extractFunctionError(error));
      if (!data?.success || !data.comparison) throw new Error(data?.error || 'Comparison failed');

      toast({
        title: "✅ Follow-up Comparison Complete",
        description: "Analysis comparison shows treatment progress and recommendations",
      });

      return {
        success: true,
        comparison: data.comparison
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Comparison failed';
      console.error('Comparison error:', error);
      
      toast({
        title: "❌ Comparison Failed",
        description: errorMessage,
        variant: "destructive",
      });

      return {
        success: false,
        error: errorMessage
      };
    }
  };

  return {
    analyzeTargetedSkin,
    retakeImageForBetterQuality,
    compareFollowUpAnalysis,
    isAnalyzing
  };
};
