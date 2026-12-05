
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DosageDetails } from "@/integrations/supabase/types/json-types";
import { Clock, Coffee, Home, AlertCircle, HeartPulse, Baby, Users } from "lucide-react";

interface DosageInformationProps {
  dosageForm: string;
  routeOfAdministration: string;
  expiryDate: string;
  foodRestrictions: string[];
  usageGuidelines: string;
  storageRequirements?: string;
  dosageDetails?: DosageDetails;
}

export const DosageInformation: React.FC<DosageInformationProps> = ({
  dosageForm,
  routeOfAdministration,
  expiryDate,
  foodRestrictions,
  usageGuidelines,
  storageRequirements,
  dosageDetails
}) => {
  // Format expiry date for display
  const formatDate = (dateString: string) => {
    if (!dateString) return "Not available";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) {
      return dateString;
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <Card className="bg-medicine-light border border-medicine-dark/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center">
              <Coffee className="mr-2 h-4 w-4" /> Dosage Form
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{dosageForm || "Not specified"}</p>
          </CardContent>
        </Card>

        <Card className="bg-medicine-light border border-medicine-dark/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center">
              <Home className="mr-2 h-4 w-4" /> Administration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{routeOfAdministration || "Not specified"}</p>
          </CardContent>
        </Card>

        <Card className="bg-medicine-light border border-medicine-dark/10">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center">
              <Clock className="mr-2 h-4 w-4" /> Expiry Date
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium">{formatDate(expiryDate)}</p>
          </CardContent>
        </Card>

        {foodRestrictions && foodRestrictions.length > 0 && (
          <Card className="bg-medicine-light border border-medicine-dark/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center">
                <AlertCircle className="mr-2 h-4 w-4" /> Food Restrictions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc pl-5 space-y-1">
                {foodRestrictions.map((restriction, index) => (
                  <li key={index} className="text-sm">{restriction}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Enhanced Dosage Details Section */}
      {dosageDetails && (
        <div className="mt-6">
          <h3 className="text-lg font-semibold mb-4">Dosage Instructions</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="bg-medicine-light border border-medicine-dark/10">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center">
                  <Users className="mr-2 h-4 w-4" /> Adult Dosage
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line">{dosageDetails.adult_dosage}</p>
              </CardContent>
            </Card>
            
            {dosageDetails.pediatric_dosage && (
              <Card className="bg-medicine-light border border-medicine-dark/10">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center">
                    <Baby className="mr-2 h-4 w-4" /> Pediatric Dosage
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="whitespace-pre-line">{dosageDetails.pediatric_dosage}</p>
                </CardContent>
              </Card>
            )}
            
            {dosageDetails.maximum_daily_dose && (
              <Card className="bg-medicine-light border border-medicine-dark/10">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center">
                    <AlertCircle className="mr-2 h-4 w-4" /> Maximum Daily Dose
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p>{dosageDetails.maximum_daily_dose}</p>
                </CardContent>
              </Card>
            )}
            
            {dosageDetails.special_populations && Object.keys(dosageDetails.special_populations).length > 0 && (
              <Card className="bg-medicine-light border border-medicine-dark/10 md:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center">
                    <HeartPulse className="mr-2 h-4 w-4" /> Special Populations
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {dosageDetails.special_populations.elderly && (
                    <div>
                      <h4 className="font-medium text-sm">Elderly:</h4>
                      <p className="text-sm">{dosageDetails.special_populations.elderly}</p>
                    </div>
                  )}
                  
                  {dosageDetails.special_populations.pregnancy && (
                    <div>
                      <h4 className="font-medium text-sm">Pregnancy:</h4>
                      <p className="text-sm">{dosageDetails.special_populations.pregnancy}</p>
                    </div>
                  )}
                  
                  {dosageDetails.special_populations.renal_impairment && (
                    <div>
                      <h4 className="font-medium text-sm">Renal Impairment:</h4>
                      <p className="text-sm">{dosageDetails.special_populations.renal_impairment}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-lg font-semibold mb-4">Usage Guidelines</h3>
        <div className="bg-white p-4 rounded-lg border">
          <p className="whitespace-pre-line">{usageGuidelines}</p>
          
          {storageRequirements && (
            <div className="mt-4 pt-4 border-t">
              <h4 className="font-semibold mb-2">Storage Instructions</h4>
              <p>{storageRequirements}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
