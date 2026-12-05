import { getReportLanguage } from '@/lib/reportLanguage';
import { useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { enhancedAnomalyDetectors } from '@/utils/enhancedAnomalyDetectors';

interface ReportData {
  id: string;
  category: string;
  name: string;
  score: number;
  ingredients?: string[];
  warnings?: string[];
  createdAt: string;
  // Enhanced data fields
  recommended_ingredients?: string[];
  skin_concerns?: string[];
  care_recommendations?: string[];
  hair_type?: string;
  scalp_condition?: string;
  recommended_treatments?: string[];
  care_tips?: string[];
  usage_guidelines?: string;
  storage_requirements?: string;
  drug_interactions?: string[];
  food_restrictions?: string[];
}

interface AnalysisResult {
  explanation: string;
  reportId: string;
  timestamp: string;
  isExisting?: boolean;
}

interface ExistingAnalysis {
  id: string;
  explanation_text: string;
  created_at: string;
}

interface UseReportAnalyzerResult {
  isAnalyzing: boolean;
  analysisResult: AnalysisResult | null;
  existingAnalysis: ExistingAnalysis | null;
  analyzeReport: (reportData: ReportData) => Promise<void>;
  clearResult: () => void;
  checkExistingAnalysis: (reportId: string, reportType: string) => Promise<ExistingAnalysis | null>;
}

export const useReportAnalyzer = (): UseReportAnalyzerResult => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [existingAnalysis, setExistingAnalysis] = useState<ExistingAnalysis | null>(null);

  const fetchEnhancedReportData = async (reportId: string, reportType: string): Promise<ReportData | null> => {
    try {
      console.log(`Fetching enhanced data for ${reportType} report:`, reportId);
      
      if (reportType === 'skin') {
        const { data: skinData, error } = await supabase
          .from('skin_analysis')
          .select('*')
          .eq('id', reportId)
          .single();
          
        if (error) {
          console.error('Error fetching skin analysis:', error);
          return null;
        }
        
        return {
          id: reportId,
          category: reportType,
          name: 'Skin Analysis',
          score: skinData.overall_health_score || 0,
          createdAt: skinData.created_at,
          recommended_ingredients: skinData.recommended_ingredients || [],
          skin_concerns: skinData.skin_concerns || [],
          care_recommendations: skinData.care_recommendations || [],
          ingredients: skinData.recommended_ingredients || []
        };
      }
      
      if (reportType === 'hair') {
        const { data: hairData, error } = await supabase
          .from('hair_analysis')
          .select('*')
          .eq('id', reportId)
          .single();
          
        if (error) {
          console.error('Error fetching hair analysis:', error);
          return null;
        }
        
        return {
          id: reportId,
          category: reportType,
          name: 'Hair Analysis',
          score: Math.round(hairData.overall_health_score || 0),
          createdAt: hairData.created_at,
          hair_type: hairData.hair_type,
          scalp_condition: hairData.scalp_condition,
          recommended_treatments: hairData.recommended_treatments || [],
          care_tips: hairData.care_tips || [],
          ingredients: hairData.care_tips || []
        };
      }
      
      if (reportType === 'medicine' || reportType === 'cosmetic') {
        // Fetch from reports table and join with scan data
        const { data: reportData, error: reportError } = await supabase
          .from('reports')
          .select(`
            *,
            scans!inner(
              id,
              product_name,
              product_category,
              image_url
            )
          `)
          .eq('id', reportId)
          .single();

        if (reportError) {
          console.error('Error fetching report data:', reportError);
          return null;
        }

        let enhancedData: any = {
          id: reportId,
          category: reportType,
          name: reportData.scans.product_name,
          score: reportData.safety_score || reportData.authenticity_score || 0,
          createdAt: reportData.created_at,
          ingredients: reportData.ingredients || [],
          warnings: reportData.warnings || [],
          usage_guidelines: reportData.usage_guidelines,
          storage_requirements: reportData.storage_requirements
        };

        // Fetch category-specific analysis data
        if (reportType === 'medicine') {
          const { data: medicineData } = await supabase
            .from('medicine_analysis_results')
            .select('*')
            .eq('scan_id', reportData.scan_id)
            .single();
            
          if (medicineData) {
            enhancedData.drug_interactions = medicineData.drug_interactions || [];
            enhancedData.food_restrictions = medicineData.food_restrictions || [];
          }
        }
        
        if (reportType === 'cosmetic') {
          const { data: cosmeticData } = await supabase
            .from('cosmetic_analysis_results')
            .select('*')
            .eq('scan_id', reportData.scan_id)
            .single();
            
          if (cosmeticData) {
            enhancedData.ingredients = cosmeticData.ingredients || enhancedData.ingredients;
            enhancedData.warnings = cosmeticData.warnings || enhancedData.warnings;
          }
        }

        return enhancedData;
      }
      
      return null;
    } catch (error) {
      console.error('Error fetching enhanced report data:', error);
      return null;
    }
  };

  const checkExistingAnalysis = useCallback(async (reportId: string, reportType: string): Promise<ExistingAnalysis | null> => {
    try {
      const { data, error } = await supabase
        .from('report_analyses')
        .select('*')
        .eq('report_id', reportId)
        .eq('report_type', reportType)
        .single();

      if (error && error.code !== 'PGRST116') {
        console.error('Error checking existing analysis:', error);
        return null;
      }

      const existing = data ? {
        id: data.id,
        explanation_text: data.explanation_text,
        created_at: data.created_at
      } : null;

      setExistingAnalysis(existing);
      return existing;
    } catch (error) {
      console.error('Error checking existing analysis:', error);
      return null;
    }
  }, []);

  const analyzeReport = useCallback(async (basicReportData: ReportData) => {
    setIsAnalyzing(true);
    
    try {
      console.log('Starting enhanced report analysis for:', basicReportData.name);
      
      // Fetch enhanced data from the appropriate table
      const enhancedData = await fetchEnhancedReportData(basicReportData.id, basicReportData.category);
      const reportDataToSend = enhancedData || basicReportData;
      
      console.log('Enhanced report data:', reportDataToSend);
      
      // For targeted skin analysis, also run enhanced anomaly detection
      if (basicReportData.category === 'targeted_skin') {
        console.log('Running enhanced targeted skin anomaly detection');
        
        // Fetch the full analysis data
        const { data: analysisData, error: fetchError } = await supabase
          .from('targeted_skin_analysis')
          .select('*')
          .eq('id', basicReportData.id)
          .single();
          
        if (!fetchError && analysisData) {
          // Run enhanced anomaly detection
          const detectedAnomalies = enhancedAnomalyDetectors.targetedSkin(analysisData);
          console.log(`Enhanced anomaly detection found ${detectedAnomalies.length} anomalies`);
          
          // Update the analysis with detected anomalies
          const existingData = typeof analysisData.analysis_data === 'object' && analysisData.analysis_data !== null 
            ? analysisData.analysis_data as Record<string, any>
            : {};
          
          const updatedAnalysisData = {
            ...existingData,
            detected_anomalies: detectedAnomalies,
            anomaly_count: detectedAnomalies.length,
            critical_findings: detectedAnomalies.filter(a => a.severity === 'critical').length,
            high_priority_findings: detectedAnomalies.filter(a => a.severity === 'high').length
          };
          
          // Update the database with enhanced anomaly data
          await supabase
            .from('targeted_skin_analysis')
            .update({ 
              analysis_data: updatedAnalysisData as any,
              updated_at: new Date().toISOString()
            })
            .eq('id', basicReportData.id);
            
          console.log('Updated analysis with enhanced anomaly detection');
        }
      }
      
      const { data, error } = await supabase.functions.invoke('analyze-report-explanation', {
        body: { reportData: reportDataToSend, language: getReportLanguage() }
      });

      if (error) {
        console.error('Supabase function error:', error);
        throw new Error(error.message || 'Failed to analyze report');
      }

      if (!data || !data.explanation) {
        throw new Error('No analysis data received');
      }

      console.log('Analysis completed successfully');
      const result: AnalysisResult = {
        explanation: data.explanation,
        reportId: data.reportId,
        timestamp: data.timestamp,
        isExisting: data.isExisting
      };
      
      setAnalysisResult(result);
      
      if (data.isExisting) {
        setExistingAnalysis({
          id: basicReportData.id,
          explanation_text: data.explanation,
          created_at: data.timestamp
        });
      }

      // Enhanced success messaging based on findings
      if (basicReportData.category === 'targeted_skin') {
        const { data: analysisCheck } = await supabase
          .from('targeted_skin_analysis')
          .select('analysis_data')
          .eq('id', basicReportData.id)
          .single();
          
        const analysisData = analysisCheck?.analysis_data as Record<string, any> | null;
        const criticalFindings = analysisData?.critical_findings || 0;
        const highPriorityFindings = analysisData?.high_priority_findings || 0;
        
        if (criticalFindings > 0) {
          toast.error(`⚠️ CRITICAL FINDINGS: ${criticalFindings} urgent issues detected requiring immediate attention!`);
        } else if (highPriorityFindings > 0) {
          toast.warning(`⚠️ ${highPriorityFindings} high priority findings detected - medical evaluation recommended`);
        } else {
          toast.success('✅ Enhanced analysis completed - no critical concerns identified');
        }
      } else {
        if (data.isExisting) {
          toast.success('Existing analysis loaded!');
        } else {
          toast.success('Report analysis completed!');
        }
      }
      
    } catch (error) {
      console.error('Error analyzing report:', error);
      toast.error(`Failed to analyze report: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    } finally {
      setIsAnalyzing(false);
    }
  }, []);

  const clearResult = useCallback(() => {
    setAnalysisResult(null);
    setExistingAnalysis(null);
  }, []);

  return {
    isAnalyzing,
    analysisResult,
    existingAnalysis,
    analyzeReport,
    clearResult,
    checkExistingAnalysis
  };
};
