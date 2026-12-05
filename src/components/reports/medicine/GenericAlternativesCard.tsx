import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingDown, Star, MapPin, DollarSign } from "lucide-react";

interface GenericAlternative {
  brand_name: string;
  manufacturer: string;
  price_range_inr: string;
  availability: string;
  quality_rating: string;
}

interface GenericAlternativesCardProps {
  alternatives: GenericAlternative[];
  currentMedicine: string;
}

const getQualityColor = (rating: string) => {
  const lowerRating = rating.toLowerCase();
  if (lowerRating.includes('excellent') || lowerRating.includes('premium')) {
    return 'bg-green-100 text-green-800 border-green-200';
  }
  if (lowerRating.includes('good') || lowerRating.includes('reliable')) {
    return 'bg-blue-100 text-blue-800 border-blue-200';
  }
  return 'bg-gray-100 text-gray-800 border-gray-200';
};

export const GenericAlternativesCard: React.FC<GenericAlternativesCardProps> = ({
  alternatives = [],
  currentMedicine
}) => {
  return (
    <Card className="border-none shadow-lg hover:shadow-xl transition-all duration-300">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <TrendingDown className="h-5 w-5 text-green-600" />
          💊 Generic Alternatives Available
        </CardTitle>
        <p className="text-sm text-gray-600">
          Save money with these equivalent generic options for {currentMedicine}
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        
        {alternatives.length === 0 && (
          <div className="p-4 bg-yellow-50 rounded-lg border border-yellow-200">
            <p className="text-yellow-800 font-medium">ℹ️ Generic information not available</p>
            <p className="text-yellow-700 text-sm mt-1">
              Ask your pharmacist about generic alternatives that may be available for this medicine.
            </p>
          </div>
        )}

        {alternatives.map((alternative, index) => (
          <div key={index} className="border rounded-lg p-4 bg-gradient-to-r from-white to-green-50">
            <div className="flex items-start justify-between mb-3">
              <div>
                <h4 className="font-semibold text-gray-800 text-lg">{alternative.brand_name}</h4>
                <p className="text-sm text-gray-600">{alternative.manufacturer}</p>
              </div>
              <Badge className={getQualityColor(alternative.quality_rating)}>
                <Star className="h-3 w-3 mr-1" />
                {alternative.quality_rating}
              </Badge>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-green-600" />
                <div>
                  <p className="text-xs text-gray-500">Price Range</p>
                  <p className="font-semibold text-green-700">{alternative.price_range_inr}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-blue-600" />
                <div>
                  <p className="text-xs text-gray-500">Availability</p>
                  <p className="font-medium text-blue-700">{alternative.availability}</p>
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Generic Medicine Information */}
        <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <h4 className="font-semibold text-blue-800 mb-2">💡 About Generic Medicines</h4>
          <div className="space-y-2 text-sm text-blue-700">
            <p>• Generic medicines have the same active ingredients as branded versions</p>
            <p>• They undergo strict quality testing and are equally effective</p>
            <p>• Can cost 30-80% less than brand name medicines</p>
            <p>• Jan Aushadhi stores offer quality generic medicines at affordable prices</p>
            <p>• Always ask your doctor or pharmacist if a generic alternative is suitable</p>
          </div>
        </div>

        {/* Savings Calculator */}
        {alternatives.length > 0 && (
          <div className="mt-3 p-3 bg-green-50 rounded-lg border border-green-200">
            <h4 className="font-semibold text-green-800 mb-1">💰 Potential Savings</h4>
            <p className="text-sm text-green-700">
              By choosing a generic alternative, you could save up to ₹50-500 per month 
              depending on your treatment duration and medicine strength.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};