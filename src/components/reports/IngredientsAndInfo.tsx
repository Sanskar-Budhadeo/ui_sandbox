import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { 
  Brain, 
  Clock, 
  Target, 
  Activity,
  Loader2
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { MechanismStep } from "./mechanism/MechanismStep";
import { TargetSystems } from "./mechanism/TargetSystems";
import { IngredientsDisplay } from "./IngredientsDisplay";
import { MobileIngredientsView } from "@/components/mobile/MobileIngredientsView";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { supabase } from "@/integrations/supabase/client";

interface IngredientsAndInfoProps {
  ingredients: string[];
  reportId?: string;
  category?: "medicine" | "cosmetic" | "skin" | "hair" | "neutral";
}

export const IngredientsAndInfo = ({ ingredients, reportId, category = "neutral" }: IngredientsAndInfoProps) => {
  const { isMobile } = useMobileDetection();
  
  console.log('IngredientsAndInfo received ingredients:', ingredients);
  console.log('IngredientsAndInfo received category:', category);

  // First try to get mechanism data from the database if reportId is provided
  const { data: dbMechanismData, isLoading: isLoadingDbData } = useQuery({
    queryKey: ['mechanism-db', reportId],
    queryFn: async () => {
      if (!reportId) return null;
      
      const { data, error } = await supabase
        .from('mechanism_data')
        .select('*')
        .eq('report_id', reportId)
        .single();
        
      if (error) {
        console.error('Error fetching mechanism data from database:', error);
        return null;
      }
      
      return data;
    },
    enabled: !!reportId,
  });

  // If no data in database, try to fetch from edge function
  const { data: apiMechanismData, isLoading: isLoadingApiData, isError } = useQuery({
    queryKey: ['mechanism-api', reportId],
    queryFn: async () => {
      if (!reportId) return null;
      
      try {
        console.log('Fetching mechanism data for reportId:', reportId);
        
        const { data, error } = await supabase.functions.invoke('get-mechanism', {
          body: { reportId }
        });
        
        if (error) {
          console.error('Error from get-mechanism function:', error);
          return null;
        }
        
        console.log('Received mechanism data:', data);
        return data;
      } catch (error) {
        console.error('Error fetching mechanism data:', error);
        return null;
      }
    },
    enabled: !dbMechanismData && !!reportId,
    retry: false, // Don't retry failed requests
  });

  // Combine data sources - use DB data if available, otherwise use API data
  const mechanismData = dbMechanismData || apiMechanismData;
  const isLoading = isLoadingDbData || isLoadingApiData;

  // Ensure ingredients is always an array
  const safeIngredients = Array.isArray(ingredients) ? ingredients : [];
  
  console.log('Safe ingredients to display:', safeIngredients);

  // Use mobile-optimized view on mobile devices
  if (isMobile) {
    return (
      <div className="space-y-4">
        <div className="border rounded-lg">
          <MobileIngredientsView ingredients={safeIngredients} category={category} />
        </div>

        {mechanismData && (
          <Card className="border-none shadow-lg bg-gradient-to-br from-white to-medicine-light/20">
            <CardHeader className="pb-3 px-4">
              <CardTitle className="flex items-center gap-2 text-lg text-medicine-primary">
                <Brain className="h-5 w-5 flex-shrink-0" />
                <span className="leading-tight">Mechanism of Action</span>
              </CardTitle>
              <CardDescription className="text-sm text-gray-600 leading-relaxed">
                How this product works in your body
              </CardDescription>
            </CardHeader>
            <CardContent className="px-4 space-y-4">
              <div className="bg-gradient-to-r from-medicine-light/30 to-purple-50/30 p-3 rounded-lg border border-medicine-primary/10">
                <h4 className="text-sm font-semibold text-medicine-primary mb-2">Primary Action</h4>
                <p className="text-sm text-gray-700 leading-relaxed break-words">{mechanismData.primary_action}</p>
              </div>
              
              {mechanismData.steps && mechanismData.steps.length > 0 && (
                <div className="bg-white/50 p-3 rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 mb-3">
                    <Brain className="w-4 h-4 text-medicine-primary flex-shrink-0" />
                    <h4 className="text-sm font-semibold text-gray-800">Process Steps</h4>
                  </div>
                  <div className="space-y-2">
                    {mechanismData.steps.map((step, index) => (
                      <MechanismStep 
                        key={index} 
                        step={step} 
                        index={index} 
                      />
                    ))}
                  </div>
                </div>
              )}
              
              <div className="grid grid-cols-1 gap-3">
                {mechanismData.onset_time && (
                  <div className="bg-blue-50/50 p-3 rounded-lg border border-blue-100">
                    <div className="flex gap-2 items-start">
                      <Clock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold text-blue-800 mb-1">Onset Time</h4>
                        <p className="text-sm text-blue-700 break-words">{mechanismData.onset_time}</p>
                      </div>
                    </div>
                  </div>
                )}
                
                {mechanismData.duration && (
                  <div className="bg-green-50/50 p-3 rounded-lg border border-green-100">
                    <div className="flex gap-2 items-start">
                      <Activity className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-semibold text-green-800 mb-1">Duration</h4>
                        <p className="text-sm text-green-700 break-words">{mechanismData.duration}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {mechanismData.target_systems && mechanismData.target_systems.length > 0 && (
                <div className="bg-white/50 p-3 rounded-lg border border-gray-100">
                  <div className="flex items-center gap-2 mb-3">
                    <Target className="w-4 h-4 text-medicine-primary flex-shrink-0" />
                    <h4 className="text-sm font-semibold text-gray-800">Target Systems</h4>
                  </div>
                  <TargetSystems systems={mechanismData.target_systems} />
                </div>
              )}
            </CardContent>
          </Card>
        )}
        
        {isLoading && (
          <div className="flex justify-center items-center p-6">
            <Loader2 className="h-6 w-6 animate-spin text-medicine-primary" />
            <span className="ml-2 text-sm text-gray-600">Loading mechanism data...</span>
          </div>
        )}
        
        {isError && !isLoading && !mechanismData && (
          <Card className="border-none shadow-md">
            <CardContent className="pt-4 px-4">
              <div className="text-center text-gray-500 py-4">
                <Brain className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Mechanism data not available for this product</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  // Desktop version - keep existing layout
  return (
    <div className="space-y-3 sm:space-y-4 md:space-y-6 px-2 sm:px-0">
      <div className="w-full">
        <IngredientsDisplay ingredients={safeIngredients} category={category} />
      </div>

      {mechanismData && (
        <Card className="border-none shadow-lg bg-gradient-to-br from-white to-medicine-light/20">
          <CardHeader className="pb-3 sm:pb-4 px-3 sm:px-4 md:px-6">
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg md:text-xl text-medicine-primary">
              <Brain className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
              <span className="leading-tight">Mechanism of Action</span>
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              How this product works in your body
            </CardDescription>
          </CardHeader>
          <CardContent className="px-3 sm:px-4 md:px-6 space-y-3 sm:space-y-4 md:space-y-6">
            <div className="bg-gradient-to-r from-medicine-light/30 to-purple-50/30 p-3 sm:p-4 rounded-lg border border-medicine-primary/10">
              <h4 className="text-sm sm:text-base font-semibold text-medicine-primary mb-2">Primary Action</h4>
              <p className="text-xs sm:text-sm text-gray-700 leading-relaxed break-words">{mechanismData.primary_action}</p>
            </div>
            
            {mechanismData.steps && mechanismData.steps.length > 0 && (
              <div className="bg-white/50 p-3 sm:p-4 rounded-lg border border-gray-100">
                <div className="flex items-center gap-2 mb-3 sm:mb-4">
                  <Brain className="w-4 h-4 text-medicine-primary flex-shrink-0" />
                  <h4 className="text-sm sm:text-base font-semibold text-gray-800">Process Steps</h4>
                </div>
                <div className="space-y-2 sm:space-y-3">
                  {mechanismData.steps.map((step, index) => (
                    <MechanismStep 
                      key={index} 
                      step={step} 
                      index={index} 
                    />
                  ))}
                </div>
              </div>
            )}
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {mechanismData.onset_time && (
                <div className="bg-blue-50/50 p-3 rounded-lg border border-blue-100">
                  <div className="flex gap-2 items-start">
                    <Clock className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-blue-800 mb-1">Onset Time</h4>
                      <p className="text-xs sm:text-sm text-blue-700 break-words">{mechanismData.onset_time}</p>
                    </div>
                  </div>
                </div>
              )}
              
              {mechanismData.duration && (
                <div className="bg-green-50/50 p-3 rounded-lg border border-green-100">
                  <div className="flex gap-2 items-start">
                    <Activity className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-sm font-semibold text-green-800 mb-1">Duration</h4>
                      <p className="text-xs sm:text-sm text-green-700 break-words">{mechanismData.duration}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            {mechanismData.target_systems && mechanismData.target_systems.length > 0 && (
              <div className="bg-white/50 p-3 sm:p-4 rounded-lg border border-gray-100">
                <div className="flex items-center gap-2 mb-3 sm:mb-4">
                  <Target className="w-4 h-4 text-medicine-primary flex-shrink-0" />
                  <h4 className="text-sm sm:text-base font-semibold text-gray-800">Target Systems</h4>
                </div>
                <TargetSystems systems={mechanismData.target_systems} />
              </div>
            )}
          </CardContent>
        </Card>
      )}
      
      {isLoading && (
        <div className="flex justify-center items-center p-6 sm:p-8">
          <Loader2 className="h-6 w-6 sm:h-8 sm:w-8 animate-spin text-medicine-primary" />
          <span className="ml-2 text-sm sm:text-base text-gray-600">Loading mechanism data...</span>
        </div>
      )}
      
      {isError && !isLoading && !mechanismData && (
        <Card className="border-none shadow-md">
          <CardContent className="pt-4 sm:pt-6 px-3 sm:px-6">
            <div className="text-center text-gray-500 py-4 sm:py-6">
              <Brain className="h-8 w-8 sm:h-10 sm:w-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm sm:text-base">Mechanism data not available for this product</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
