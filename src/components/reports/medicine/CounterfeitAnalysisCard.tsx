
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Shield, CheckCircle, XCircle, AlertTriangle, Award } from "lucide-react";

interface CounterfeitIndicators {
  hologram_present?: boolean;
  batch_number_valid?: boolean;
  packaging_quality?: string;
  confidence_score?: number;
}

interface CounterfeitAnalysisCardProps {
  counterfeitIndicators: CounterfeitIndicators;
  authenticityScore: number;
}

export const CounterfeitAnalysisCard: React.FC<CounterfeitAnalysisCardProps> = ({ 
  counterfeitIndicators, 
  authenticityScore 
}) => {
  const getQualityColor = (quality: string) => {
    switch (quality?.toLowerCase()) {
      case 'high': return 'bg-green-100 text-green-800 border-green-200';
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const securityFeatures = [
    {
      label: "Hologram Present",
      value: counterfeitIndicators.hologram_present,
      icon: Shield
    },
    {
      label: "Valid Batch Number",
      value: counterfeitIndicators.batch_number_valid,
      icon: Award
    }
  ];

  return (
    <Card className="border-none shadow-xl bg-gradient-to-br from-white to-blue-50/30">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-blue-600">
          <Shield className="h-5 w-5" />
          Authenticity Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="text-center">
          <div className="text-3xl font-bold text-blue-600 mb-2">
            {authenticityScore}%
          </div>
          <Progress value={authenticityScore} className="w-full mb-2" />
          <p className="text-sm text-gray-600">Authenticity Confidence</p>
        </div>

        <div className="space-y-3">
          <h4 className="font-semibold text-gray-800">Security Features</h4>
          {securityFeatures.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <div 
                key={index}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border"
              >
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-gray-600" />
                  <span className="text-sm font-medium text-gray-700">{feature.label}</span>
                </div>
                {feature.value ? (
                  <div className="flex items-center gap-1">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    <span className="text-xs font-semibold text-green-600">Present</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <XCircle className="h-4 w-4 text-red-600" />
                    <span className="text-xs font-semibold text-red-600">Missing</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {counterfeitIndicators.packaging_quality && (
          <div>
            <h4 className="font-semibold text-gray-800 mb-2">Packaging Quality</h4>
            <Badge className={`text-sm px-3 py-1 ${getQualityColor(counterfeitIndicators.packaging_quality)}`}>
              {counterfeitIndicators.packaging_quality.toUpperCase()} QUALITY
            </Badge>
          </div>
        )}

        {counterfeitIndicators.confidence_score && (
          <div className="p-3 bg-blue-50 rounded-lg border-l-4 border-blue-400">
            <p className="text-sm text-blue-800">
              <strong>Confidence Score:</strong> {counterfeitIndicators.confidence_score}%
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
