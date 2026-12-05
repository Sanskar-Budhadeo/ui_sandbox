
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DrugInteractionGraph } from "./DrugInteractionGraph";
import { AlertTriangle, Shield, User } from "lucide-react";

interface SpecialConsideration {
  type: "pregnancy" | "breastfeeding" | "alcohol" | "driving" | "kidney_liver" | "elderly" | "children" | "allergy" | "overdose";
  status: "safe" | "caution" | "avoid" | "consult_doctor";
  message: string;
}

interface SideEffectsContentProps {
  warnings: string[];
  drugInteractions?: string[];
  specialConsiderations?: SpecialConsideration[];
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'safe':
      return 'bg-green-50 border-green-200 text-green-800';
    case 'caution':
      return 'bg-yellow-50 border-yellow-200 text-yellow-800';
    case 'avoid':
      return 'bg-red-50 border-red-200 text-red-800';
    case 'consult_doctor':
      return 'bg-blue-50 border-blue-200 text-blue-800';
    default:
      return 'bg-gray-50 border-gray-200 text-gray-800';
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'safe':
      return '✅';
    case 'caution':
      return '⚠️';
    case 'avoid':
      return '❌';
    case 'consult_doctor':
      return '👨‍⚕️';
    default:
      return 'ℹ️';
  }
};

export const SideEffectsContent: React.FC<SideEffectsContentProps> = ({ 
  warnings, 
  drugInteractions = [],
  specialConsiderations = []
}) => {
  const hasWarnings = warnings && warnings.length > 0;
  const hasDrugInteractions = drugInteractions && drugInteractions.length > 0;
  const hasSpecialConsiderations = specialConsiderations && specialConsiderations.length > 0;

  return (
    <div className="space-y-6">
      {/* General Warnings */}
      {hasWarnings && (
        <Card className="border-none shadow-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-red-800 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Important Warnings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {warnings.map((warning, index) => (
                <li key={index} className="flex items-start gap-3 p-3 bg-red-50 rounded-lg border-l-4 border-red-400">
                  <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
                  <span className="text-red-800 font-medium">{warning}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Drug Interactions - Only show if there are interactions */}
      {hasDrugInteractions && (
        <Card className="border-none shadow-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-orange-800 flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Drug Interactions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DrugInteractionGraph 
              drugInteractions={drugInteractions} 
              medicineName="This Medicine" 
            />
            <div className="mt-4">
              <ul className="space-y-2">
                {drugInteractions.map((interaction, index) => (
                  <li key={index} className="flex items-start gap-3 p-3 bg-orange-50 rounded-lg border-l-4 border-orange-400">
                    <Shield className="h-5 w-5 text-orange-600 mt-0.5 flex-shrink-0" />
                    <span className="text-orange-800">{interaction}</span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Special Considerations */}
      {hasSpecialConsiderations && (
        <Card className="border-none shadow-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-purple-800 flex items-center gap-2">
              <User className="h-5 w-5" />
              Special Considerations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4">
              {specialConsiderations.map((consideration, index) => (
                <div 
                  key={index} 
                  className={`p-4 rounded-lg border-2 ${getStatusColor(consideration.status)}`}
                >
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-2xl">{getStatusIcon(consideration.status)}</span>
                    <h4 className="font-semibold capitalize">
                      {consideration.type.replace('_', ' ')}
                    </h4>
                    <span className="text-sm font-medium px-2 py-1 bg-white/50 rounded-full">
                      {consideration.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed">{consideration.message}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* No warnings message */}
      {!hasWarnings && !hasDrugInteractions && !hasSpecialConsiderations && (
        <Card className="border-none shadow-xl bg-gradient-to-br from-green-50 to-emerald-50">
          <CardContent className="p-6 text-center">
            <div className="text-4xl mb-4">✅</div>
            <h3 className="text-lg font-semibold text-green-800 mb-2">No Major Warnings</h3>
            <p className="text-green-700">
              This product appears to have no major warnings or drug interactions on record. 
              However, always consult with a healthcare professional before use.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
