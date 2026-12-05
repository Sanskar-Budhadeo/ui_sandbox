
import { CosmeticAnalysisChart } from "./CosmeticAnalysisChart";
import { Badge } from "@/components/ui/badge";
import { SkinTypeCompatibility } from "@/integrations/supabase/types/json-types";
import { CosmeticAnalysis } from "./types";

interface CosmeticTabContentProps {
  skin_safety_index: number;
  comedogenic_rating: number;
  environmental_impact_score: number;
  shelf_life_stability: number;
  skin_type_compatibility: SkinTypeCompatibility;
}

export const CosmeticTabContent = ({
  skin_safety_index,
  comedogenic_rating,
  environmental_impact_score,
  shelf_life_stability,
  skin_type_compatibility,
}: CosmeticTabContentProps) => {
  // Create a CosmeticAnalysis object from the individual props
  const analysis: CosmeticAnalysis = {
    skin_safety_index,
    comedogenic_rating,
    environmental_impact_score,
    shelf_life_stability,
    skin_type_compatibility
  };

  return (
    <div className="space-y-6 mt-6">
      <CosmeticAnalysisChart analysis={analysis} />
      
      <div>
        <h3 className="text-lg font-semibold mb-3">Skin Type Compatibility</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-gray-50 rounded">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Dry Skin</span>
              <Badge variant={skin_type_compatibility?.dry ? "default" : "secondary"}>
                {skin_type_compatibility?.dry ? "Suitable" : "Not Suitable"}
              </Badge>
            </div>
          </div>
          
          <div className="p-3 bg-gray-50 rounded">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Oily Skin</span>
              <Badge variant={skin_type_compatibility?.oily ? "default" : "secondary"}>
                {skin_type_compatibility?.oily ? "Suitable" : "Not Suitable"}
              </Badge>
            </div>
          </div>
          
          <div className="p-3 bg-gray-50 rounded">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Sensitive Skin</span>
              <Badge variant={skin_type_compatibility?.sensitive ? "default" : "secondary"}>
                {skin_type_compatibility?.sensitive ? "Suitable" : "Not Suitable"}
              </Badge>
            </div>
          </div>
          
          <div className="p-3 bg-gray-50 rounded">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Combination Skin</span>
              <Badge variant={skin_type_compatibility?.combination ? "default" : "secondary"}>
                {skin_type_compatibility?.combination ? "Suitable" : "Not Suitable"}
              </Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
