import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingDown, Shield, AlertCircle } from "lucide-react";

interface CostBreakdownCardProps {
  medicineName: string;
  costInformation?: {
    estimated_price_range?: string;
    generic_available?: boolean;
    insurance_coverage?: string;
    cost_per_dose?: string;
  };
  ingredients?: string[];
}

export const CostBreakdownCard: React.FC<CostBreakdownCardProps> = ({
  medicineName,
  costInformation,
  ingredients = []
}) => {
  // Generate estimated cost information if not provided
  const getCostEstimate = () => {
    if (costInformation?.estimated_price_range) {
      return costInformation.estimated_price_range;
    }
    
    // Basic estimation based on medicine name/ingredients (INR)
    const commonGeneric = ingredients.some(ing => 
      ing.toLowerCase().includes('paracetamol') || 
      ing.toLowerCase().includes('ibuprofen') ||
      ing.toLowerCase().includes('aspirin')
    );
    
    return commonGeneric ? "₹10-50" : "₹50-200";
  };

  const getGenericAvailability = () => {
    if (costInformation?.generic_available !== undefined) {
      return costInformation.generic_available;
    }
    
    // Estimate based on common medicines
    const commonMeds = ['paracetamol', 'ibuprofen', 'aspirin', 'metformin'];
    return commonMeds.some(med => 
      medicineName.toLowerCase().includes(med) ||
      ingredients.some(ing => ing.toLowerCase().includes(med))
    );
  };

  const estimatedPrice = getCostEstimate();
  const hasGeneric = getGenericAvailability();
  const insuranceCoverage = costInformation?.insurance_coverage || "May be covered under CGHS, ESI, or private insurance plans";
  const costPerDose = costInformation?.cost_per_dose || "Estimated ₹2-15 per dose";

  return (
    <Card className="border-none shadow-lg hover:shadow-xl transition-all duration-300">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <DollarSign className="h-5 w-5 text-green-600" />
          How Much Will This Cost You?
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* Price Range */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-gray-700">Estimated Price Range</span>
            <Badge variant="outline" className="text-green-600 border-green-600">
              {estimatedPrice}
            </Badge>
          </div>
          <p className="text-sm text-gray-600">
            Prices may vary by pharmacy and location. Consider comparing prices at different pharmacies.
          </p>
        </div>

        {/* Cost Per Dose */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-medium text-gray-700">Cost Per Dose</span>
            <span className="text-sm text-gray-600">{costPerDose}</span>
          </div>
        </div>

        {/* Generic Availability */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-gray-700">Generic Options</span>
          </div>
          {hasGeneric ? (
            <div className="p-3 bg-green-50 rounded-lg">
              <p className="text-sm text-green-800 font-medium">✅ Generic versions available</p>
              <p className="text-xs text-green-700 mt-1">
                Generic versions can cost 30-80% less than brand names with the same effectiveness.
              </p>
            </div>
          ) : (
            <div className="p-3 bg-yellow-50 rounded-lg">
              <p className="text-sm text-yellow-800 font-medium">⚠️ Limited generic options</p>
              <p className="text-xs text-yellow-700 mt-1">
                Ask your pharmacist about any available alternatives that might be more affordable.
              </p>
            </div>
          )}
        </div>

        {/* Insurance Coverage */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-purple-600" />
            <span className="font-medium text-gray-700">Insurance Coverage</span>
          </div>
          <div className="p-3 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-800">{insuranceCoverage}</p>
            <p className="text-xs text-blue-700 mt-1">
              Check with your insurance provider for exact coverage details and copay amounts.
            </p>
          </div>
        </div>

        {/* Money-Saving Tips */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <span className="font-medium text-gray-700">Money-Saving Tips</span>
          </div>
          <div className="space-y-2">
            <div className="text-sm text-gray-600">
               💡 <strong>Compare prices:</strong> Check different pharmacies and online medicine platforms
             </div>
             <div className="text-sm text-gray-600">
               💡 <strong>Ask for generics:</strong> Indian generic medicines offer same quality at lower cost
             </div>
             <div className="text-sm text-gray-600">
               💡 <strong>Government schemes:</strong> Check PMJAY, CGHS, or ESI eligibility for coverage
             </div>
             <div className="text-sm text-gray-600">
               💡 <strong>Jan Aushadhi:</strong> Visit Jan Aushadhi stores for affordable generic medicines
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};