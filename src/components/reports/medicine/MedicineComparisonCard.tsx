import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowUpDown, Star, DollarSign, Shield, TrendingUp } from "lucide-react";

interface MedicineComparisonProps {
  currentMedicine: string;
  ingredients?: string[];
  safetyScore?: number;
  authenticityScore?: number;
}

interface ComparisonMedicine {
  name: string;
  type: "generic" | "alternative" | "brand";
  ingredients: string[];
  safetyScore: number;
  authenticityScore: number;
  estimatedCost: string;
  pros: string[];
  cons: string[];
  availability: "widely_available" | "prescription_only" | "limited";
}

export const MedicineComparisonCard: React.FC<MedicineComparisonProps> = ({
  currentMedicine,
  ingredients = [],
  safetyScore = 0,
  authenticityScore = 0
}) => {
  const [activeTab, setActiveTab] = useState("alternatives");

  // Generate comparison medicines based on current medicine
  const getComparisonMedicines = (): ComparisonMedicine[] => {
    // Mock data - in real implementation, this would come from a medical database
    const hasParacetamol = ingredients.some(ing => ing.toLowerCase().includes('paracetamol'));
    const hasIbuprofen = ingredients.some(ing => ing.toLowerCase().includes('ibuprofen'));
    
    const alternatives: ComparisonMedicine[] = [];

    if (hasParacetamol) {
      alternatives.push({
        name: "Generic Paracetamol",
        type: "generic",
        ingredients: ["Paracetamol 500mg"],
        safetyScore: Math.min(safetyScore + 5, 95),
        authenticityScore: 90,
        estimatedCost: "$2-5",
        pros: ["Much cheaper", "Same effectiveness", "Widely available"],
        cons: ["Less brand recognition", "Packaging may vary"],
        availability: "widely_available"
      });
      
      alternatives.push({
        name: "Ibuprofen",
        type: "alternative",
        ingredients: ["Ibuprofen 400mg"],
        safetyScore: Math.max(safetyScore - 10, 70),
        authenticityScore: 85,
        estimatedCost: "$3-8",
        pros: ["Anti-inflammatory", "Longer lasting", "Good for pain + swelling"],
        cons: ["Not suitable for stomach issues", "More side effects"],
        availability: "widely_available"
      });
    }

    if (hasIbuprofen) {
      alternatives.push({
        name: "Generic Ibuprofen",
        type: "generic",
        ingredients: ["Ibuprofen 400mg"],
        safetyScore: safetyScore,
        authenticityScore: 88,
        estimatedCost: "$2-6",
        pros: ["Much cheaper", "Same active ingredient", "FDA approved"],
        cons: ["Different packaging", "Less marketing"],
        availability: "widely_available"
      });
      
      alternatives.push({
        name: "Paracetamol",
        type: "alternative",
        ingredients: ["Paracetamol 500mg"],
        safetyScore: Math.min(safetyScore + 10, 95),
        authenticityScore: 90,
        estimatedCost: "$2-5",
        pros: ["Gentler on stomach", "Safe for most people", "Can combine with ibuprofen"],
        cons: ["No anti-inflammatory effect", "Less effective for severe pain"],
        availability: "widely_available"
      });
    }

    // Add some general alternatives if no specific ingredients detected
    if (alternatives.length === 0) {
      alternatives.push({
        name: "Generic Equivalent",
        type: "generic",
        ingredients: ingredients,
        safetyScore: safetyScore,
        authenticityScore: 85,
        estimatedCost: "30-80% less",
        pros: ["Much cheaper", "Same active ingredients", "FDA approved"],
        cons: ["Different packaging", "Less brand recognition"],
        availability: "widely_available"
      });
    }

    return alternatives;
  };

  const comparisonMedicines = getComparisonMedicines();

  const getScoreColor = (score: number) => {
    if (score >= 85) return "text-green-600";
    if (score >= 70) return "text-yellow-600";
    return "text-red-600";
  };

  const getAvailabilityColor = (availability: string) => {
    switch (availability) {
      case "widely_available": return "bg-green-100 text-green-800";
      case "prescription_only": return "bg-blue-100 text-blue-800";
      case "limited": return "bg-yellow-100 text-yellow-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getAvailabilityText = (availability: string) => {
    switch (availability) {
      case "widely_available": return "Widely Available";
      case "prescription_only": return "Prescription Only";
      case "limited": return "Limited Availability";
      default: return "Unknown";
    }
  };

  return (
    <Card className="border-none shadow-lg hover:shadow-xl transition-all duration-300">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <ArrowUpDown className="h-5 w-5 text-purple-600" />
          Compare with Similar Medicines
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="alternatives">Alternatives</TabsTrigger>
            <TabsTrigger value="generics">Generic Options</TabsTrigger>
          </TabsList>
          
          <TabsContent value="alternatives" className="space-y-4 mt-4">
            <div className="space-y-4">
              {comparisonMedicines
                .filter(med => med.type === "alternative")
                .map((medicine, index) => (
                <div key={index} className="p-4 border border-gray-200 rounded-lg hover:border-purple-300 transition-colors">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-semibold text-gray-800">{medicine.name}</h4>
                      <p className="text-sm text-gray-600">{medicine.ingredients.join(", ")}</p>
                    </div>
                    <Badge className={getAvailabilityColor(medicine.availability)}>
                      {getAvailabilityText(medicine.availability)}
                    </Badge>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-3">
                    <div className="text-center">
                      <div className={`font-bold ${getScoreColor(medicine.safetyScore)}`}>
                        {medicine.safetyScore}
                      </div>
                      <div className="text-xs text-gray-500">Safety</div>
                    </div>
                    <div className="text-center">
                      <div className={`font-bold ${getScoreColor(medicine.authenticityScore)}`}>
                        {medicine.authenticityScore}
                      </div>
                      <div className="text-xs text-gray-500">Authenticity</div>
                    </div>
                    <div className="text-center">
                      <div className="font-bold text-green-600">{medicine.estimatedCost}</div>
                      <div className="text-xs text-gray-500">Est. Cost</div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <div className="text-sm font-medium text-green-700 mb-1">✅ Pros:</div>
                      <ul className="text-xs text-green-600 space-y-1">
                        {medicine.pros.map((pro, idx) => (
                          <li key={idx}>• {pro}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="text-sm font-medium text-red-700 mb-1">⚠️ Cons:</div>
                      <ul className="text-xs text-red-600 space-y-1">
                        {medicine.cons.map((con, idx) => (
                          <li key={idx}>• {con}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
          
          <TabsContent value="generics" className="space-y-4 mt-4">
            <div className="space-y-4">
              {comparisonMedicines
                .filter(med => med.type === "generic")
                .map((medicine, index) => (
                <div key={index} className="p-4 border border-gray-200 rounded-lg hover:border-green-300 transition-colors">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-semibold text-gray-800 flex items-center gap-2">
                        {medicine.name}
                        <Star className="h-4 w-4 text-yellow-500" />
                      </h4>
                      <p className="text-sm text-gray-600">{medicine.ingredients.join(", ")}</p>
                    </div>
                    <Badge className="bg-green-100 text-green-800">
                      💰 Best Value
                    </Badge>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-3">
                    <div className="text-center">
                      <div className={`font-bold ${getScoreColor(medicine.safetyScore)}`}>
                        {medicine.safetyScore}
                      </div>
                      <div className="text-xs text-gray-500">Safety</div>
                    </div>
                    <div className="text-center">
                      <div className={`font-bold ${getScoreColor(medicine.authenticityScore)}`}>
                        {medicine.authenticityScore}
                      </div>
                      <div className="text-xs text-gray-500">Authenticity</div>
                    </div>
                    <div className="text-center">
                      <div className="font-bold text-green-600">{medicine.estimatedCost}</div>
                      <div className="text-xs text-gray-500">Est. Cost</div>
                    </div>
                  </div>
                  
                  <div className="p-3 bg-green-50 rounded-lg">
                    <div className="text-sm font-medium text-green-800 mb-1">
                      💡 Why choose generic?
                    </div>
                    <p className="text-xs text-green-700">
                      Generic medicines contain the same active ingredients as brand-name drugs 
                      and are just as effective, but cost significantly less. They must meet 
                      the same FDA standards for quality, strength, and purity.
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
        
        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
          <p className="text-sm text-blue-800">
            <strong>💬 Always consult your healthcare provider</strong> before switching medications. 
            They can help you choose the best option based on your specific health needs and medical history.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};