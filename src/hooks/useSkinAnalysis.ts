
import { useQuery } from "@tanstack/react-query";
import { 
  SkinAnalysis, 
  SkinConcern, 
  SunDamageSign,
  CareRecommendation,
  SkinTone,
  SkinTexture,
  PoreAnalysis,
  SkinMoisture,
  AntiAgingAnalysis,
  EnvironmentalImpact,
  IngredientExplanation,
  LifestyleRecommendations,
  FacialZoneMap,
  TreatmentTimeline
} from "@/types/skin-analysis";
import { supabase } from "@/integrations/supabase/client";

// Helper function to ensure proper typing for objects
function ensureProperObject<T>(value: unknown): T {
  if (!value) return {} as T;
  
  // If it's already a non-null object (but not an array), return it as is
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as T;
  }
  
  // If it's a string, attempt to parse it
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T;
    } catch (e) {
      console.error('Error parsing JSON string:', value, e);
      return {} as T;
    }
  }
  
  return value as T;
}

// Helper function to ensure proper array typing
function ensureProperArray<T>(value: unknown): T[] {
  if (!value) return [];
  
  // If it's already an array, return it as is
  if (Array.isArray(value)) {
    return value as T[];
  }
  
  // If it's a string, try to parse it as JSON
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as T[];
    } catch (e) {
      console.error('Error parsing JSON array string:', value, e);
      return [];
    }
  }
  
  return [] as T[];
}

// Function to transform raw database data into properly typed SkinAnalysis
// Export this function so it can be used elsewhere
export function transformSkinAnalysis(data: any): SkinAnalysis | null {
  if (!data) return null;
  
  try {
    // Transform the data into the correct types
    return {
      ...data,
      // Ensure object types
      skin_tone: ensureProperObject<SkinTone>(data.skin_tone),
      skin_texture: ensureProperObject<SkinTexture>(data.skin_texture),
      pore_analysis: ensureProperObject<PoreAnalysis>(data.pore_analysis),
      moisture_levels: ensureProperObject<SkinMoisture>(data.moisture_levels),
      
      // New object types
      anti_aging_analysis: ensureProperObject<AntiAgingAnalysis>(data.anti_aging_analysis),
      environmental_impact: ensureProperObject<EnvironmentalImpact>(data.environmental_impact),
      facial_zone_map: ensureProperObject<FacialZoneMap>(data.facial_zone_map),
      treatment_timeline: ensureProperObject<TreatmentTimeline>(data.treatment_timeline),
      lifestyle_recommendations: ensureProperObject<LifestyleRecommendations>(data.lifestyle_recommendations),
      
      // Ensure array types
      skin_concerns: ensureProperArray<SkinConcern>(data.skin_concerns),
      sun_damage_signs: ensureProperArray<SunDamageSign>(data.sun_damage_signs),
      care_recommendations: ensureProperArray<CareRecommendation>(data.care_recommendations),
      ingredient_explanations: ensureProperArray<IngredientExplanation>(data.ingredient_explanations),
      recommended_ingredients: Array.isArray(data.recommended_ingredients) ? 
        data.recommended_ingredients : 
        (typeof data.recommended_ingredients === 'string' ? 
          JSON.parse(data.recommended_ingredients) : [])
    };
  } catch (error) {
    console.error("Error transforming skin analysis data:", error);
    return null;
  }
}

export const useSkinAnalysis = (userId: string, activeOnly: boolean = true, analysisId?: string) => {
  return useQuery({
    queryKey: ["skinAnalysis", userId, activeOnly, analysisId],
    queryFn: async () => {
      if (!userId && !analysisId) {
        console.log('No user ID or analysis ID provided to useSkinAnalysis');
        return null;
      }

      console.log('Fetching skin analysis:', analysisId ? `with ID: ${analysisId}` : `for user: ${userId}`);
      
      // If we have an analysis ID, try to fetch it directly first
      if (analysisId) {
        try {
          console.log(`Looking up skin analysis with ID: ${analysisId}`);
          
          // First try to fetch directly from skin_analysis table
          const { data: directAnalysis, error: directError } = await supabase
            .from('skin_analysis')
            .select('*')
            .eq('id', analysisId)
            .maybeSingle();
            
          if (directAnalysis) {
            console.log('Found direct match in skin_analysis table for ID:', analysisId);
            return transformSkinAnalysis(directAnalysis);
          }
          
          if (directError) {
            console.log('Error in direct lookup:', directError);
          } else {
            console.log('No direct match found, checking if it might be a scan ID');
          }
          
          // Check if it's a scan ID in the bridge table
          const { data: bridgeData, error: bridgeError } = await supabase
            .from('analysis_scans')
            .select('analysis_id')
            .eq('scan_id', analysisId)
            .eq('analysis_type', 'skin')
            .maybeSingle();
          
          if (bridgeData?.analysis_id) {
            console.log(`Found analysis_id ${bridgeData.analysis_id} for scan_id ${analysisId}`);
            
            // Now fetch the actual analysis
            const { data: linkedAnalysis, error: linkedError } = await supabase
              .from('skin_analysis')
              .select('*')
              .eq('id', bridgeData.analysis_id)
              .maybeSingle();
              
            if (linkedAnalysis) {
              console.log('Successfully fetched linked analysis');
              return transformSkinAnalysis(linkedAnalysis);
            } else {
              console.log('No linked analysis found', linkedError);
            }
          } else {
            console.log('No bridge data found', bridgeError);
            
            // Last attempt: check if analysis is linked directly to the scan ID
            const { data: directScanAnalysis, error: scanError } = await supabase
              .from('skin_analysis')
              .select('*')
              .eq('scan_id', analysisId)
              .maybeSingle();
              
            if (directScanAnalysis) {
              console.log('Found analysis directly linked to scan_id');
              return transformSkinAnalysis(directScanAnalysis);
            } else {
              console.log('No analysis found linked to scan_id:', scanError);
            }
          }
        } catch (error) {
          console.error('Error in skin analysis lookup by ID:', error);
        }
      }

      // If no specific analysis was found by ID or no ID provided, fall back to standard query
      if (!userId) {
        console.error('Could not find analysis by ID and no user ID provided as fallback');
        return null;
      }
      
      let query = supabase
        .from("skin_analysis")
        .select("*")
        .eq("user_id", userId);

      if (activeOnly) {
        query = query.eq('is_active', true);
      }

      const { data, error } = await query
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        console.error("Error fetching skin analysis:", error);
        throw error;
      }

      return transformSkinAnalysis(data);
    },
    enabled: !!userId || !!analysisId,
  });
};

export const useSkinAnalysisHistory = (userId: string) => {
  return useQuery({
    queryKey: ["skinAnalysisHistory", userId],
    queryFn: async () => {
      if (!userId) return [];

      const { data, error } = await supabase
        .from("skin_analysis")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Error fetching skin analysis history:", error);
        throw error;
      }

      return data ? data.map(transformSkinAnalysis).filter(Boolean) as SkinAnalysis[] : [];
    },
    enabled: !!userId,
  });
};
