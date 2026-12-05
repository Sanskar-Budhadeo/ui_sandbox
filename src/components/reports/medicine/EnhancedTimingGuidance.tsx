import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  AlertTriangle, 
  Shield, 
  Info, 
  ChevronDown, 
  ChevronUp,
  ExternalLink,
  Clock
} from "lucide-react";

interface DrugInteraction {
  interacting_substance: string;
  interaction_type: string;
  severity_level: string;
  mechanism: string;
  management_strategy: string;
  timing_recommendations?: string;
}

interface DrugInteractionCardProps {
  interactions: DrugInteraction[];
  medicineName: string;
}

export const DrugInteractionCard: React.FC<DrugInteractionCardProps> = ({
  interactions,
  medicineName
}) => {
  const [expandedInteraction, setExpandedInteraction] = useState<number | null>(null);

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'mild':
        return 'bg-yellow-100 text-yellow-800 border-yellow-300';
      case 'moderate':
        return 'bg-orange-100 text-orange-800 border-orange-300';
      case 'severe':
      case 'major':
        return 'bg-red-100 text-red-800 border-red-300';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-300';
    }
  };

  const getSeverityIcon = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'mild':
        return <Info className="h-4 w-4" />;
      case 'moderate':
        return <AlertTriangle className="h-4 w-4" />;
      case 'severe':
      case 'major':
        return <AlertTriangle className="h-4 w-4" />;
      default:
        return <Shield className="h-4 w-4" />;
    }
  };

  const toggleExpansion = (index: number) => {
    setExpandedInteraction(expandedInteraction === index ? null : index);
  };

  if (!interactions || interactions.length === 0) {
    return (
      <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-green-50/30">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-green-700">
            <Shield className="h-5 w-5" />
            Drug Interactions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Shield className="h-12 w-12 mx-auto mb-3 text-green-400" />
            <p className="text-sm font-medium text-green-700">No significant drug interactions identified</p>
            <p className="text-xs text-green-600 mt-2">
              Always inform your healthcare provider about all medications you're taking
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-orange-50/30">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-orange-700">
          <AlertTriangle className="h-5 w-5" />
          Important Drug Interactions for {medicineName}
        </CardTitle>
        <p className="text-sm text-orange-600 mt-2">
          These interactions were identified based on the specific medicine analysis. Always consult your healthcare provider.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        
        {interactions.map((interaction, index) => (
          <div key={index} className="border border-gray-200 rounded-lg overflow-hidden">
            <div 
              className={`p-4 cursor-pointer transition-colors hover:bg-gray-50 ${
                expandedInteraction === index ? 'bg-gray-50' : ''
              }`}
              onClick={() => toggleExpansion(index)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Badge className={`text-xs font-medium ${getSeverityColor(interaction.severity_level)}`}>
                      {getSeverityIcon(interaction.severity_level)}
                      <span className="ml-1">{interaction.severity_level.toUpperCase()}</span>
                    </Badge>
                    <h4 className="font-semibold text-gray-800">
                      {interaction.interacting_substance}
                    </h4>
                  </div>
                  <p className="text-sm text-gray-700 font-medium">
                    {interaction.interaction_type}
                  </p>
                </div>
                <Button variant="ghost" size="sm">
                  {expandedInteraction === index ? 
                    <ChevronUp className="h-4 w-4" /> : 
                    <ChevronDown className="h-4 w-4" />
                  }
                </Button>
              </div>
            </div>

            {expandedInteraction === index && (
              <div className="px-4 pb-4 border-t border-gray-200 bg-gray-50/50">
                <div className="space-y-3 pt-4">
                  
                  {/* Mechanism Explanation */}
                  <Alert className="border-blue-200 bg-blue-50">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-sm">
                      <strong>How this interaction occurs:</strong><br/>
                      {interaction.mechanism}
                    </AlertDescription>
                  </Alert>

                  {/* Management Strategy */}
                  <Alert className={`border-purple-200 bg-purple-50`}>
                    <Shield className="h-4 w-4" />
                    <AlertDescription className="text-sm">
                      <strong>What you should do:</strong><br/>
                      {interaction.management_strategy}
                    </AlertDescription>
                  </Alert>

                  {/* Timing Recommendations */}
                  {interaction.timing_recommendations && 
                   interaction.timing_recommendations !== "No specific timing recommendations" && (
                    <Alert className="border-green-200 bg-green-50">
                      <Clock className="h-4 w-4" />
                      <AlertDescription className="text-sm">
                        <strong>Timing guidance:</strong><br/>
                        {interaction.timing_recommendations}
                      </AlertDescription>
                    </Alert>
                  )}

                  {/* Severity-specific advice */}
                  {interaction.severity_level.toLowerCase() === 'moderate' && (
                    <div className="bg-orange-100 border border-orange-200 rounded-md p-3">
                      <p className="text-xs text-orange-800">
                        <strong>Moderate interaction:</strong> This combination requires monitoring but may be manageable 
                        with proper precautions. Discuss with your healthcare provider.
                      </p>
                    </div>
                  )}

                  {interaction.severity_level.toLowerCase() === 'severe' && (
                    <div className="bg-red-100 border border-red-200 rounded-md p-3">
                      <p className="text-xs text-red-800">
                        <strong>Severe interaction:</strong> This combination may be dangerous. 
                        Contact your healthcare provider immediately if you're taking both medications.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        {/* Educational Footer */}
        <Alert className="border-gray-300 bg-gray-50">
          <Info className="h-4 w-4" />
          <AlertDescription className="text-sm text-gray-700">
            <strong>Remember:</strong> This list includes known interactions for {medicineName}. 
            Always inform all your healthcare providers about every medication, supplement, and herbal product you take.
            Some interactions may not appear until days or weeks after starting a new medication.
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
};