import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  AlertTriangle, 
  Shield, 
  Clock, 
  Package, 
  Pill,
  Heart,
  Baby,
  Droplets,
  Car,
  Utensils
} from "lucide-react";
import { MedicalTooltip } from "./MedicalTooltip";
import { SpecialConsideration } from "@/integrations/supabase/types/analysis-types";

interface ConsolidatedWarningsCardProps {
  warnings: string[];
  drugInteractions: string[];
  usageGuidelines?: string | null;
  storageRequirements?: string | null;
  specialConsiderations?: (SpecialConsideration | string)[];
  timingGuidance?: {
    best_time_to_take?: string;
    missed_dose_instructions?: string;
    meal_timing?: string;
  } | null;
  medicineName?: string;
}

export const ConsolidatedWarningsCard: React.FC<ConsolidatedWarningsCardProps> = ({
  warnings,
  drugInteractions,
  usageGuidelines,
  storageRequirements,
  specialConsiderations,
  timingGuidance,
  medicineName = ""
}) => {
  const isAntibiotic = medicineName.toLowerCase().includes('amoxicillin') || 
    medicineName.toLowerCase().includes('antibiotic') ||
    medicineName.toLowerCase().includes('clavulanate');
  const getConsiderationIcon = (type: string) => {
    switch (type) {
      case 'pregnancy': case 'breastfeeding': return <Baby className="h-4 w-4" />;
      case 'alcohol': return <Droplets className="h-4 w-4" />;
      case 'driving': return <Car className="h-4 w-4" />;
      case 'kidney_liver': case 'elderly': case 'children': return <Heart className="h-4 w-4" />;
      default: return <AlertTriangle className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'safe': return 'bg-green-100 text-green-800';
      case 'caution': return 'bg-yellow-100 text-yellow-800';
      case 'avoid': return 'bg-red-100 text-red-800';
      case 'consult_doctor': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <Card className="shadow-lg border-0 bg-gradient-to-br from-white to-red-50/30">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-red-700">
          <AlertTriangle className="h-5 w-5" />
          Complete Safety & Usage Guide
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="warnings" className="w-full">
          <TabsList className="grid w-full h-auto grid-cols-2 sm:grid-cols-3 lg:grid-cols-3">
            <TabsTrigger value="warnings" className="text-xs">
              <Shield className="h-3 w-3 mr-1" />
              Warnings
            </TabsTrigger>
            <TabsTrigger value="usage" className="text-xs">
              <Pill className="h-3 w-3 mr-1" />
              How to Use
            </TabsTrigger>
            <TabsTrigger value="storage" className="text-xs">
              <Package className="h-3 w-3 mr-1" />
              Storage
            </TabsTrigger>
          </TabsList>

          <TabsContent value="warnings" className="mt-4 space-y-4">
            {/* Antibiotic-specific educational context */}
            {isAntibiotic && (
              <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-start gap-3">
                  <Pill className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-blue-800 mb-2">Understanding Your Antibiotic</h4>
                    <div className="text-sm text-blue-700 space-y-1">
                      <p>• <strong>How it works:</strong> Kills bacteria by preventing cell wall formation</p>
                      <p>• <strong>Complete the course:</strong> Taking all doses prevents antibiotic resistance</p>
                      <p>• <strong>Watch for allergies:</strong> Stop immediately if you develop rash, swelling, or difficulty breathing</p>
                      <p>• <strong>Protect gut health:</strong> Consider probiotics to maintain healthy bacteria</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {warnings.length > 0 && (
              <div>
                <h4 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-red-500" />
                  Important Warnings
                </h4>
                <div className="space-y-2">
                  {warnings.map((warning, index) => (
                    <Alert key={index} className="border-red-200 bg-red-50">
                      <AlertDescription className="text-sm text-red-800">
                        {warning}
                      </AlertDescription>
                    </Alert>
                  ))}
                </div>
              </div>
            )}

            {specialConsiderations && specialConsiderations.length > 0 && (
              <div>
                <h4 className="font-semibold text-gray-800 mb-3">Special Considerations</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {specialConsiderations.map((consideration, index) => {
                    // Handle both string and object formats
                    const isStringFormat = typeof consideration === 'string';
                    const type = isStringFormat ? 'allergy' : consideration.type;
                    const status = isStringFormat ? 'consult_doctor' : consideration.status;
                    const message = isStringFormat ? consideration : consideration.message;
                    
                    return (
                      <div key={index} className="flex items-start gap-3 p-3 rounded-lg border border-gray-200 bg-gray-50">
                        {getConsiderationIcon(type)}
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge className={`text-xs ${getStatusColor(status)}`}>
                              {status?.replace('_', ' ').toUpperCase() || 'IMPORTANT'}
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-700">{message}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="usage" className="mt-4 space-y-4">
            {usageGuidelines && (
              <div>
                <h4 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <Pill className="h-4 w-4 text-blue-500" />
                  Usage Instructions
                </h4>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-sm text-blue-800">{usageGuidelines}</p>
                </div>
              </div>
            )}

            {timingGuidance && (
              <div className="space-y-3">
                <h4 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-purple-500" />
                  Timing Guidelines & Medical Reasoning
                </h4>
                
                {timingGuidance.best_time_to_take && (
                  <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                    <h5 className="font-medium text-purple-800 mb-2">Best Time to Take</h5>
                    <p className="text-sm text-purple-700 mb-3">{timingGuidance.best_time_to_take}</p>
                    
                    {/* Educational Context for Antibiotic Timing */}
                    {timingGuidance.best_time_to_take?.toLowerCase().includes('directed') && (
                      <div className="bg-purple-100 border border-purple-300 rounded-md p-3 mt-3">
                        <p className="text-xs text-purple-800">
                          <strong>Why physician direction matters:</strong> Antibiotics like this one need precise timing based on your specific infection type, severity, and other health factors. Your doctor considers factors like absorption, peak effectiveness time, and interaction with other medications to determine the optimal schedule.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {timingGuidance.meal_timing && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <h5 className="font-medium text-green-800 mb-2 flex items-center gap-1">
                      <Utensils className="h-3 w-3" />
                      Meal Timing
                    </h5>
                    <p className="text-sm text-green-700 mb-3">{timingGuidance.meal_timing}</p>
                    
                    {/* Educational Context for Food Interactions */}
                    {timingGuidance.meal_timing?.toLowerCase().includes('without food') && (
                      <div className="bg-green-100 border border-green-300 rounded-md p-3 mt-3">
                        <p className="text-xs text-green-800">
                          <strong>Why food timing matters:</strong> This antibiotic combination can be taken with or without food because its absorption isn't significantly affected by stomach contents. Taking with food may help reduce stomach upset if you experience nausea.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {timingGuidance.missed_dose_instructions && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                    <h5 className="font-medium text-yellow-800 mb-2">If You Miss a Dose</h5>
                    <p className="text-sm text-yellow-700 mb-3">{timingGuidance.missed_dose_instructions}</p>
                    
                    {/* Educational Context for Missed Doses */}
                    <div className="bg-yellow-100 border border-yellow-300 rounded-md p-3 mt-3">
                      <p className="text-xs text-yellow-800">
                        <strong>Why this matters for antibiotics:</strong> Maintaining consistent levels of antibiotic in your system is crucial for fighting infection effectively and preventing antibiotic resistance. Doubling doses can lead to side effects without providing additional benefit.
                      </p>
                    </div>
                  </div>
                )}

                {/* Additional Antibiotic-Specific Guidance */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h5 className="font-medium text-blue-800 mb-2">Complete Course Importance</h5>
                  <p className="text-xs text-blue-700">
                    <strong>Critical for antibiotics:</strong> Even if you feel better, complete the entire prescribed course. Stopping early can lead to antibiotic resistance and infection recurrence. This helps ensure all bacteria are eliminated and prevents the development of resistant strains.
                  </p>
                </div>
              </div>
            )}
          </TabsContent>


          <TabsContent value="storage" className="mt-4">
            {storageRequirements ? (
              <div>
                <h4 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <Package className="h-4 w-4 text-indigo-500" />
                  Storage Instructions
                </h4>
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-4">
                  <p className="text-sm text-indigo-800">{storageRequirements}</p>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Package className="h-12 w-12 mx-auto mb-3 text-gray-400" />
                <p className="text-sm">Standard storage conditions apply</p>
                <p className="text-xs mt-1">Store in a cool, dry place away from direct sunlight</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};