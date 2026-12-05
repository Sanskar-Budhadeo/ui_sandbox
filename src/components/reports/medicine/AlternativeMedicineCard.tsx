import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Pill, 
  Zap, 
  Star, 
  TrendingUp, 
  Users, 
  CheckCircle,
  AlertCircle,
  ArrowRight,
  ThumbsUp
} from "lucide-react";

interface AlternativeMedicineCardProps {
  currentMedicine: string;
  ingredients?: string[];
  safetyScore?: number;
  authenticityScore?: number;
}

interface AlternativeOption {
  name: string;
  type: 'generic' | 'branded' | 'similar_ingredient' | 'different_class';
  effectiveness: number;
  safetyProfile: number;
  costSavings: string;
  advantages: string[];
  considerations: string[];
  popularity: number;
  prescriptionRequired: boolean;
}

export const AlternativeMedicineCard: React.FC<AlternativeMedicineCardProps> = ({
  currentMedicine,
  ingredients = [],
  safetyScore = 70,
  authenticityScore = 70
}) => {
  
  const generateAlternatives = (): AlternativeOption[] => {
    const mainIngredient = ingredients[0]?.split(' ')[0] || 'Active';
    
    return [
      {
        name: `Generic ${mainIngredient}`,
        type: 'generic',
        effectiveness: 95,
        safetyProfile: safetyScore,
        costSavings: '40-60%',
        advantages: [
          'Same active ingredient',
          'Significant cost savings',
          'FDA approved',
          'Widely available'
        ],
        considerations: [
          'Different inactive ingredients',
          'May look different',
          'Brand preference'
        ],
        popularity: 85,
        prescriptionRequired: true
      },
      {
        name: `${currentMedicine} Extended Release`,
        type: 'branded',
        effectiveness: 90,
        safetyProfile: safetyScore + 5,
        costSavings: '0%',
        advantages: [
          'Longer lasting effect',
          'Less frequent dosing',
          'Better compliance',
          'Steady blood levels'
        ],
        considerations: [
          'Higher cost',
          'May take longer to work',
          'Cannot be split'
        ],
        popularity: 70,
        prescriptionRequired: true
      },
      {
        name: 'Alternative Brand Medicine',
        type: 'similar_ingredient',
        effectiveness: 88,
        safetyProfile: safetyScore + 10,
        costSavings: '20-30%',
        advantages: [
          'Better tolerance by some',
          'Different formulation',
          'Proven effectiveness',
          'Good safety record'
        ],
        considerations: [
          'Different side effect profile',
          'May need dosage adjustment',
          'Doctor consultation needed'
        ],
        popularity: 75,
        prescriptionRequired: true
      },
      {
        name: 'Natural/Herbal Alternative',
        type: 'different_class',
        effectiveness: 65,
        safetyProfile: 80,
        costSavings: '50-70%',
        advantages: [
          'Natural ingredients',
          'Fewer side effects',
          'Available over-counter',
          'Lower cost'
        ],
        considerations: [
          'Less scientifically proven',
          'May take longer to work',
          'Variable quality',
          'Consult doctor first'
        ],
        popularity: 60,
        prescriptionRequired: false
      }
    ];
  };

  const alternatives = generateAlternatives();

  const getTypeInfo = (type: string) => {
    switch (type) {
      case 'generic':
        return { emoji: '💊', label: 'Generic', color: 'bg-green-100 text-green-800' };
      case 'branded':
        return { emoji: '🏷️', label: 'Brand', color: 'bg-blue-100 text-blue-800' };
      case 'similar_ingredient':
        return { emoji: '🔄', label: 'Alternative', color: 'bg-purple-100 text-purple-800' };
      case 'different_class':
        return { emoji: '🌿', label: 'Natural', color: 'bg-orange-100 text-orange-800' };
      default:
        return { emoji: '💊', label: 'Other', color: 'bg-gray-100 text-gray-800' };
    }
  };

  const getEffectivenessColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 80) return 'text-yellow-600';
    if (score >= 70) return 'text-orange-600';
    return 'text-red-600';
  };

  const getPopularityStars = (popularity: number) => {
    const stars = Math.round(popularity / 20);
    return '⭐'.repeat(stars);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-indigo-50 to-purple-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-indigo-800 flex items-center gap-2">
            <Zap className="h-6 w-6" />
            🔄 Alternative Medicine Options
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="p-4 bg-white rounded-lg border-l-4 border-indigo-400">
            <h4 className="font-semibold text-indigo-800 mb-2">Current Medicine: {currentMedicine}</h4>
            <p className="text-sm text-indigo-700">
              Here are some alternatives you can discuss with your doctor or pharmacist. 
              Each option has different benefits and considerations.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Alternative Options */}
      {alternatives.map((alternative, index) => {
        const typeInfo = getTypeInfo(alternative.type);
        
        return (
          <Card key={index} className="border-none shadow-lg hover:shadow-xl transition-shadow bg-white">
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">{typeInfo.emoji}</span>
                    <h3 className="font-bold text-gray-800 text-lg">{alternative.name}</h3>
                    <Badge className={typeInfo.color}>
                      {typeInfo.label}
                    </Badge>
                    {!alternative.prescriptionRequired && (
                      <Badge className="bg-green-100 text-green-800">
                        OTC
                      </Badge>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-4 text-sm mb-3">
                    <span className="flex items-center gap-1">
                      <TrendingUp className="h-4 w-4 text-blue-500" />
                      <span className={`font-semibold ${getEffectivenessColor(alternative.effectiveness)}`}>
                        {alternative.effectiveness}% effective
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="h-4 w-4 text-purple-500" />
                      <span>{getPopularityStars(alternative.popularity)} Popular</span>
                    </span>
                    {alternative.costSavings !== '0%' && (
                      <span className="flex items-center gap-1">
                        <Star className="h-4 w-4 text-green-500" />
                        <span className="text-green-600 font-semibold">Save {alternative.costSavings}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="p-4 bg-green-50 rounded-lg border-l-4 border-green-400">
                  <h4 className="font-semibold text-green-800 mb-2 flex items-center gap-2">
                    <ThumbsUp className="h-4 w-4" />
                    ✅ Advantages
                  </h4>
                  <ul className="text-sm text-green-700 space-y-1">
                    {alternative.advantages.map((advantage, i) => (
                      <li key={i} className="flex items-start gap-1">
                        <span>•</span>
                        <span>{advantage}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 bg-yellow-50 rounded-lg border-l-4 border-yellow-400">
                  <h4 className="font-semibold text-yellow-800 mb-2 flex items-center gap-2">
                    <AlertCircle className="h-4 w-4" />
                    ⚠️ Consider This
                  </h4>
                  <ul className="text-sm text-yellow-700 space-y-1">
                    {alternative.considerations.map((consideration, i) => (
                      <li key={i} className="flex items-start gap-1">
                        <span>•</span>
                        <span>{consideration}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex items-center gap-1">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-gray-700">Safety: {alternative.safetyProfile}/100</span>
                  </div>
                  <div className="h-4 border-l border-gray-300"></div>
                  <div className="text-gray-600">
                    {alternative.prescriptionRequired ? '🔒 Prescription Required' : '🛒 Available OTC'}
                  </div>
                </div>
                
                <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                  <ArrowRight className="h-4 w-4 mr-1" />
                  Discuss with Doctor
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Comparison Summary */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-blue-50 to-cyan-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-blue-800 flex items-center gap-2">
            <Pill className="h-6 w-6" />
            📊 Quick Comparison
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-blue-200">
                  <th className="text-left p-2 text-blue-800">Option</th>
                  <th className="text-center p-2 text-blue-800">Effectiveness</th>
                  <th className="text-center p-2 text-blue-800">Safety</th>
                  <th className="text-center p-2 text-blue-800">Cost Savings</th>
                  <th className="text-center p-2 text-blue-800">Popularity</th>
                </tr>
              </thead>
              <tbody>
                {alternatives.map((alt, index) => (
                  <tr key={index} className="border-b border-blue-100">
                    <td className="p-2 font-medium text-gray-800">{alt.name}</td>
                    <td className="text-center p-2">
                      <span className={`font-semibold ${getEffectivenessColor(alt.effectiveness)}`}>
                        {alt.effectiveness}%
                      </span>
                    </td>
                    <td className="text-center p-2">
                      <span className="text-gray-700">{alt.safetyProfile}/100</span>
                    </td>
                    <td className="text-center p-2">
                      <span className={alt.costSavings === '0%' ? 'text-gray-500' : 'text-green-600 font-semibold'}>
                        {alt.costSavings}
                      </span>
                    </td>
                    <td className="text-center p-2">{getPopularityStars(alt.popularity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 p-4 bg-blue-100 rounded-lg">
            <h4 className="font-semibold text-blue-800 mb-2">💡 How to Choose:</h4>
            <div className="text-sm text-blue-700 space-y-1">
              <p>• <strong>Cost-conscious:</strong> Choose generic options for maximum savings</p>
              <p>• <strong>Convenience:</strong> Extended-release formulations need fewer doses</p>
              <p>• <strong>Natural preference:</strong> Herbal alternatives may have fewer side effects</p>
              <p>• <strong>Always:</strong> Discuss with your doctor before switching medications</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};