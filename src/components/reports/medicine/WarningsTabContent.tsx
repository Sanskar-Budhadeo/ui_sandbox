
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SideEffectsContent } from "../SideEffectsContent";
import { DrugInteractionGraph } from "../DrugInteractionGraph";
import { DosageInformation } from "../DosageInformation";
import { AlertTriangle, Info, Shield, Clock, Pill } from "lucide-react";

interface SpecialConsideration {
  type: "pregnancy" | "breastfeeding" | "alcohol" | "driving" | "kidney_liver" | "elderly" | "children" | "allergy" | "overdose";
  status: "safe" | "caution" | "avoid" | "consult_doctor";
  message: string;
}

interface WarningsTabContentProps {
  warnings: string[];
  drugInteractions: string[];
  usageGuidelines?: string;
  storageRequirements?: string;
  medicineName: string;
  specialConsiderations?: SpecialConsideration[];
  dosageForm?: string;
  routeOfAdministration?: string;
  expiryDate?: string;
  foodRestrictions?: string[];
}

export const WarningsTabContent: React.FC<WarningsTabContentProps> = ({
  warnings,
  drugInteractions,
  usageGuidelines,
  storageRequirements,
  medicineName,
  specialConsiderations,
  dosageForm = "Not specified",
  routeOfAdministration = "As directed by physician",
  expiryDate = "",
  foodRestrictions = []
}) => {
  // Only show drug interactions if there are actual interactions
  const hasDrugInteractions = drugInteractions && drugInteractions.length > 0;

  console.log('WarningsTabContent - Drug interactions:', drugInteractions);
  console.log('WarningsTabContent - Has drug interactions:', hasDrugInteractions);

  return (
    <div className="space-y-6 pb-24">
      {/* Drug Interactions Graph - Show prominently if there are interactions */}
      {hasDrugInteractions && (
        <Card className="border-none shadow-xl bg-gradient-to-br from-orange-50 to-red-50/30">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-orange-800 flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Drug Interactions Network
            </CardTitle>
          </CardHeader>
          <CardContent>
            <DrugInteractionGraph 
              drugInteractions={drugInteractions} 
              medicineName={medicineName} 
            />
          </CardContent>
        </Card>
      )}

      {/* Dosage Information */}
      <Card className="border-none shadow-xl bg-gradient-to-br from-blue-50 to-indigo-50/30">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-blue-800 flex items-center gap-2">
            <Pill className="h-5 w-5" />
            Dosage Information
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DosageInformation
            dosageForm={dosageForm}
            routeOfAdministration={routeOfAdministration}
            expiryDate={expiryDate}
            foodRestrictions={foodRestrictions}
            usageGuidelines={usageGuidelines || ""}
            storageRequirements={storageRequirements}
          />
        </CardContent>
      </Card>

      {/* Side Effects and Warnings - Don't pass drug interactions if we already showed them above */}
      <SideEffectsContent 
        warnings={warnings}
        drugInteractions={hasDrugInteractions ? [] : drugInteractions}
        specialConsiderations={specialConsiderations}
      />
      
      {/* Usage Guidelines */}
      {usageGuidelines && (
        <Card className="border-none shadow-xl bg-gradient-to-br from-white to-blue-50/20">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-blue-800 flex items-center gap-2">
              <Info className="h-5 w-5" />
              Additional Usage Guidelines
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 leading-relaxed">{usageGuidelines}</p>
          </CardContent>
        </Card>
      )}

      {/* Storage Requirements */}
      {storageRequirements && (
        <Card className="border-none shadow-xl bg-gradient-to-br from-white to-green-50/20">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-green-800 flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Storage Requirements
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 leading-relaxed">{storageRequirements}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
