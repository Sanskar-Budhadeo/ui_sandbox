import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { HairAnalysis, ScalpZoneMap, TreatmentTimelineEvent, IngredientExplanation, LifestyleRecommendation } from "@/types/hair-analysis";
import { Json } from "@/integrations/supabase/types";

// Function to transform database response to HairAnalysis type
const transformDatabaseResponse = (data: any): HairAnalysis | null => {
  if (!data) return null;
  
  try {
    // Parse JSON fields or use defaults if parsing fails
    const parsedHairDiameter = typeof data.hair_diameter === 'string' 
      ? JSON.parse(data.hair_diameter as string) 
      : data.hair_diameter || { average: 0, variation: 0 };
      
    const parsedRegionalDensity = typeof data.regional_density === 'string'
      ? JSON.parse(data.regional_density as string)
      : data.regional_density || { crown: 'Medium', sides: 'Medium', back: 'Medium' };
      
    const parsedGrowthPhaseDistribution = typeof data.growth_phase_distribution === 'string'
      ? JSON.parse(data.growth_phase_distribution as string)
      : data.growth_phase_distribution || { anagen: '0%', catagen: '0%', telogen: '0%' };
      
    const parsedSurfaceAnalysis = typeof data.surface_analysis === 'string'
      ? JSON.parse(data.surface_analysis as string)
      : data.surface_analysis || { cuticle_health: 'Normal', texture: 'Normal', shine: 'Normal' };
    
    // Parse new chart data fields
    const parsedGrowthCycleData = typeof data.growth_cycle_data === 'string'
      ? JSON.parse(data.growth_cycle_data as string)
      : data.growth_cycle_data || [];
    
    const parsedCurlPatternDistribution = typeof data.curl_pattern_distribution === 'string'
      ? JSON.parse(data.curl_pattern_distribution as string)
      : data.curl_pattern_distribution || [];
    
    const parsedScalpHealthMetrics = typeof data.scalp_health_metrics === 'string'
      ? JSON.parse(data.scalp_health_metrics as string)
      : data.scalp_health_metrics || [];
    
    const parsedChemicalComposition = typeof data.chemical_composition === 'string'
      ? JSON.parse(data.chemical_composition as string)
      : data.chemical_composition || [];
    
    const parsedEnvironmentalImpact = typeof data.environmental_impact_assessment === 'string'
      ? JSON.parse(data.environmental_impact_assessment as string)
      : data.environmental_impact_assessment || [];
      
    // Parse new structured data fields
    const parsedScalpZoneMap = typeof data.scalp_zone_map === 'string'
      ? JSON.parse(data.scalp_zone_map as string)
      : data.scalp_zone_map || null;

    const parsedTreatmentTimeline = typeof data.treatment_timeline === 'string'
      ? JSON.parse(data.treatment_timeline as string)
      : data.treatment_timeline || [];

    const parsedIngredientExplanations = typeof data.ingredient_explanations === 'string'
      ? JSON.parse(data.ingredient_explanations as string)
      : data.ingredient_explanations || [];
      
    const parsedLifestyleRecommendations = typeof data.lifestyle_recommendations === 'string'
      ? JSON.parse(data.lifestyle_recommendations as string)
      : data.lifestyle_recommendations || [];

    // Ensure surface_quality is handled consistently - could be either number or string
    const surfaceQuality = data.surface_quality !== null && data.surface_quality !== undefined 
      ? data.surface_quality 
      : 0;
    
    // Extract hair diameter values for root and tip if available
    let hairDiameterRoot = '';
    let hairDiameterTip = '';
    
    if (data.hair_diameter_root) {
      hairDiameterRoot = data.hair_diameter_root;
    } else if (typeof data.hair_diameter === 'string' && data.hair_diameter.includes('Root')) {
      // Try to extract from a string like "Root: 0.09mm, Tip: 0.06mm"
      const match = data.hair_diameter.match(/Root:\s*([0-9.]+)/i);
      if (match) hairDiameterRoot = match[1];
    }
    
    if (data.hair_diameter_tip) {
      hairDiameterTip = data.hair_diameter_tip;
    } else if (typeof data.hair_diameter === 'string' && data.hair_diameter.includes('Tip')) {
      // Try to extract from a string like "Root: 0.09mm, Tip: 0.06mm"
      const match = data.hair_diameter.match(/Tip:\s*([0-9.]+)/i);
      if (match) hairDiameterTip = match[1];
    }

    // Handle follicle density display value
    const follicle_density_value = data.follicle_density_value || data.follicle_density || null;
    
    // Handle growth phase percentage
    let growth_phase_percentage = data.growth_phase_percentage;
    if (!growth_phase_percentage && data.growth_phase && data.growth_phase.includes('(')) {
      // Try to extract percentage from string like "Anagen (85%)"
      const match = data.growth_phase.match(/\(([0-9]+)%\)/);
      if (match) growth_phase_percentage = match[1];
    }

    console.log('Parsed new hair analysis data:', {
      scalp_zone_map: parsedScalpZoneMap,
      treatment_timeline: parsedTreatmentTimeline,
      ingredient_explanations: parsedIngredientExplanations,
      lifestyle_recommendations: parsedLifestyleRecommendations,
    });

    return {
      ...data,
      hair_diameter: parsedHairDiameter as { average: number; variation: number },
      regional_density: parsedRegionalDensity as { crown: string; sides: string; back: string },
      growth_phase_distribution: parsedGrowthPhaseDistribution as { anagen: string; catagen: string; telogen: string },
      surface_analysis: parsedSurfaceAnalysis as { cuticle_health: string; texture: string; shine: string },
      surface_quality: surfaceQuality,
      created_at: data.created_at || new Date().toISOString(),
      updated_at: data.updated_at || new Date().toISOString(),
      // Add the parsed chart data
      growth_cycle_data: parsedGrowthCycleData,
      curl_pattern_distribution: parsedCurlPatternDistribution,
      scalp_health_metrics: parsedScalpHealthMetrics,
      chemical_composition: parsedChemicalComposition,
      environmental_impact_assessment: parsedEnvironmentalImpact,
      // Add the new parameter fields
      hair_diameter_root: hairDiameterRoot || undefined,
      hair_diameter_tip: hairDiameterTip || undefined,
      follicle_density_value: follicle_density_value || undefined,
      growth_phase_percentage: growth_phase_percentage || undefined,
      // Add new structured data
      scalp_zone_map: parsedScalpZoneMap as ScalpZoneMap | undefined,
      treatment_timeline: parsedTreatmentTimeline as TreatmentTimelineEvent[] | undefined,
      ingredient_explanations: parsedIngredientExplanations as IngredientExplanation[] | undefined,
      lifestyle_recommendations: parsedLifestyleRecommendations as LifestyleRecommendation[] | undefined,
      salon_procedures: data.salon_procedures || [],
      // Add explanation fields
      score_explanations: data.score_explanations || undefined,
      section_rationales: data.section_rationales || undefined,
      actionable_insights: data.actionable_insights || undefined
    };
  } catch (error) {
    console.error('Error transforming hair analysis data:', error);
    // Return original data with default values for the complex fields
    return {
      ...data,
      hair_diameter: { average: 0, variation: 0 },
      regional_density: { crown: 'Medium', sides: 'Medium', back: 'Medium' },
      growth_phase_distribution: { anagen: '0%', catagen: '0%', telogen: '0%' },
      surface_analysis: { cuticle_health: 'Normal', texture: 'Normal', shine: 'Normal' },
      surface_quality: data.surface_quality || 0,
      created_at: data.created_at || new Date().toISOString(),
      updated_at: data.updated_at || new Date().toISOString(),
      // Default chart data if parsing fails
      growth_cycle_data: [],
      curl_pattern_distribution: [],
      scalp_health_metrics: [],
      chemical_composition: [],
      environmental_impact_assessment: [],
      // Default new structured data if parsing fails
      scalp_zone_map: undefined,
      treatment_timeline: [],
      ingredient_explanations: [],
      lifestyle_recommendations: [],
      salon_procedures: [],
      // Default explanations
      score_explanations: undefined,
      section_rationales: undefined,
      actionable_insights: undefined
    };
  }
};

export const useHairAnalysis = (userId: string, activeOnly: boolean = true, analysisId?: string) => {
  return useQuery({
    queryKey: ["hairAnalysis", userId, activeOnly, analysisId],
    queryFn: async () => {
      if (!userId) {
        console.log('No user ID provided to useHairAnalysis');
        return null;
      }

      console.log('Fetching hair analysis for user:', userId, analysisId ? `with analysisId: ${analysisId}` : '');
      
      let finalAnalysisId = analysisId;
      
      // First try to look up the analysis ID from the bridge table if analysisId might be a scan ID
      if (analysisId) {
        try {
          // Check if the analysisId is actually a scan ID that needs to be looked up
          const { data: bridgeData, error: bridgeError } = await supabase
            .from('analysis_scans')
            .select('analysis_id')
            .eq('scan_id', analysisId)
            .eq('analysis_type', 'hair')
            .maybeSingle();
          
          if (!bridgeError && bridgeData?.analysis_id) {
            console.log(`Found analysis_id ${bridgeData.analysis_id} for scan_id ${analysisId}`);
            finalAnalysisId = bridgeData.analysis_id;
          }
        } catch (err) {
          console.error("Error looking up analysis ID from scan ID:", err);
        }
      }

      let query = supabase
        .from('hair_analysis')
        .select("*")
        .eq("user_id", userId);

      if (finalAnalysisId) {
        // If we have a specific analysis ID, use that instead of activeOnly
        query = query.eq("id", finalAnalysisId);
      } else if (activeOnly) {
        // Only apply active filter if we don't have an analysis ID
        query = query.eq('is_active', true);
      }

      try {
        const { data, error } = await query
          .order("created_at", { ascending: false })
          .limit(finalAnalysisId || activeOnly ? 1 : undefined)
          .maybeSingle();

        if (error) {
          console.error('Error fetching hair analysis:', error);
          throw error;
        }

        console.log('Raw hair analysis data:', data);
        return transformDatabaseResponse(data);
      } catch (error) {
        console.error('Error in hair analysis query:', error);
        throw error;
      }
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 5 // 5 minutes cache
  });
};

export const useHairAnalysisHistory = (userId: string) => {
  return useQuery({
    queryKey: ["hairAnalysisHistory", userId],
    queryFn: async () => {
      if (!userId) return [];
      
      const { data, error } = await supabase
        .from('hair_analysis')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      return data?.map(analysis => transformDatabaseResponse(analysis)) || [];
    },
    enabled: !!userId
  });
};
