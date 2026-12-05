import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Clock, Info, Pill } from "lucide-react";

interface DrugInteraction {
  interacting_substance: string;
  interaction_type: string;
  severity_level: string;
  mechanism: string;
  management_strategy: string;
  timing_recommendations: string;
}

interface DrugInteractionCardProps {
  interactions: DrugInteraction[];
  basicInteractions?: string[];
  medicineName: string;
}

const getSeverityColor = (severity: string) => {
  switch (severity.toLowerCase()) {
    case 'severe':
    case 'life-threatening':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'moderate':
      return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    case 'mild':
      return 'bg-green-100 text-green-800 border-green-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
};

const getSeverityIcon = (severity: string) => {
  switch (severity.toLowerCase()) {
    case 'severe':
    case 'life-threatening':
      return '🚨';
    case 'moderate':
      return '⚠️';
    case 'mild':
      return '💡';
    default:
      return 'ℹ️';
  }
};

export const DrugInteractionCard: React.FC<DrugInteractionCardProps> = ({
  interactions = [],
  basicInteractions = [],
  medicineName
}) => {
  const hasInteractions = interactions.length > 0 || basicInteractions.length > 0;

  return (
    <Card className="border-2 border-orange-200 shadow-lg">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg text-orange-800">
          <AlertTriangle className="h-5 w-5" />
          ⚠️ Important Drug Interactions
        </CardTitle>
        <p className="text-sm text-gray-600">
          Know what medicines, foods, and supplements to avoid with {medicineName}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        
        {!hasInteractions && (
          <div className="p-4 bg-green-50 rounded-lg border border-green-200">
            <p className="text-green-800 font-medium">✅ No major interactions identified</p>
            <p className="text-green-700 text-sm mt-1">
              However, always inform your doctor about all medicines you're taking.
            </p>
          </div>
        )}

        {/* Comprehensive Interactions */}
        {interactions.length > 0 && (
          <div className="space-y-3">
            <h4 className="font-semibold text-gray-800 flex items-center gap-2">
              <Pill className="h-4 w-4" />
              Detailed Interaction Analysis
            </h4>
            
            {interactions.map((interaction, index) => (
              <div key={index} className="border rounded-lg p-4 bg-white">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-800">
                      {interaction.interacting_substance}
                    </span>
                    <Badge className={getSeverityColor(interaction.severity_level)}>
                      {getSeverityIcon(interaction.severity_level)} {interaction.severity_level}
                    </Badge>
                  </div>
                </div>
                
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2">
                    <Info className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="font-medium text-gray-700">Why it happens:</span>
                      <p className="text-gray-600">{interaction.mechanism}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-2">
                    <Clock className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="font-medium text-gray-700">What to do:</span>
                      <p className="text-gray-600">{interaction.management_strategy}</p>
                    </div>
                  </div>
                  
                  {interaction.timing_recommendations && (
                    <div className="p-2 bg-blue-50 rounded border-l-4 border-blue-400">
                      <span className="font-medium text-blue-800">⏰ Timing:</span>
                      <p className="text-blue-700 text-sm">{interaction.timing_recommendations}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Basic Interactions (from original schema) */}
        {basicInteractions.length > 0 && (
          <div className="space-y-2">
            <h4 className="font-semibold text-gray-800">General Interactions</h4>
            <div className="grid gap-2">
              {basicInteractions.map((interaction, index) => (
                <div key={index} className="p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                  <p className="text-yellow-800 text-sm">⚠️ {interaction}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Reference Guide */}
        <div className="mt-4 p-4 bg-gray-50 rounded-lg">
          <h4 className="font-semibold text-gray-800 mb-2">📋 Quick Safety Checklist</h4>
          <div className="space-y-1 text-sm text-gray-700">
            <p>• Always tell your doctor about ALL medicines you take</p>
            <p>• Include vitamins, herbs, and over-the-counter medicines</p>
            <p>• Ask your pharmacist before starting any new medicine</p>
            <p>• Keep an updated list of your medicines with you</p>
            <p>• Don't stop medicines suddenly without consulting your doctor</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};