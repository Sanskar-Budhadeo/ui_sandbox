import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Car, Wine, Dumbbell, Briefcase, AlertTriangle } from "lucide-react";

interface LifestyleImpactCardProps {
  lifestyleImpact?: {
    driving_safety?: string;
    alcohol_interaction?: string;
    exercise_considerations?: string;
    work_considerations?: string;
  };
  drugInteractions?: string[];
  medicineName?: string;
}

export const LifestyleImpactCard: React.FC<LifestyleImpactCardProps> = ({
  lifestyleImpact,
  drugInteractions = [],
  medicineName = ""
}) => {
  // Generate lifestyle recommendations based on available data
  const getDrivingGuidance = () => {
    if (lifestyleImpact?.driving_safety) {
      return lifestyleImpact.driving_safety;
    }
    
    // Check for common drowsiness-causing medications
    const drowsinessMeds = ['antihistamine', 'sedative', 'muscle relaxant', 'opioid'];
    const causesDrowsiness = drowsinessMeds.some(med => 
      medicineName.toLowerCase().includes(med) ||
      drugInteractions.some(interaction => interaction.toLowerCase().includes('drowsiness'))
    );
    
    return causesDrowsiness 
      ? "May cause drowsiness - avoid driving until you know how this affects you"
      : "Generally safe for driving - but monitor how you feel";
  };

  const getAlcoholGuidance = () => {
    if (lifestyleImpact?.alcohol_interaction) {
      return lifestyleImpact.alcohol_interaction;
    }
    
    // Antibiotic-specific alcohol guidance
    const isAntibiotic = medicineName.toLowerCase().includes('amoxicillin') || 
      medicineName.toLowerCase().includes('antibiotic') ||
      medicineName.toLowerCase().includes('clavulanate');
    
    if (isAntibiotic) {
      return "Avoid alcohol - can worsen side effects like nausea and diarrhea";
    }
    
    // Check for alcohol interactions
    const hasAlcoholWarning = drugInteractions.some(interaction => 
      interaction.toLowerCase().includes('alcohol')
    );
    
    return hasAlcoholWarning
      ? "Avoid alcohol completely while taking this medication"
      : "Limit alcohol consumption and drink responsibly";
  };

  const getExerciseGuidance = () => {
    if (lifestyleImpact?.exercise_considerations) {
      return lifestyleImpact.exercise_considerations;
    }
    
    // Antibiotic-specific exercise guidance
    const isAntibiotic = medicineName.toLowerCase().includes('amoxicillin') || 
      medicineName.toLowerCase().includes('antibiotic') ||
      medicineName.toLowerCase().includes('clavulanate');
    
    if (isAntibiotic) {
      return "Light exercise is fine, but stay hydrated - antibiotics can cause dehydration";
    }
    
    // Default exercise guidance
    return "Generally safe to exercise - stay hydrated and monitor how you feel";
  };

  const getWorkGuidance = () => {
    if (lifestyleImpact?.work_considerations) {
      return lifestyleImpact.work_considerations;
    }
    
    // Check for concentration/alertness effects
    const affectsConcentration = drugInteractions.some(interaction => 
      interaction.toLowerCase().includes('drowsiness') ||
      interaction.toLowerCase().includes('concentration') ||
      interaction.toLowerCase().includes('alertness')
    );
    
    return affectsConcentration
      ? "May affect concentration - avoid complex tasks until you adjust"
      : "Generally doesn't interfere with work activities";
  };

  const drivingGuidance = getDrivingGuidance();
  const alcoholGuidance = getAlcoholGuidance();
  const exerciseGuidance = getExerciseGuidance();
  const workGuidance = getWorkGuidance();

  // Determine severity levels for visual indicators
  const getDrivingSeverity = () => {
    if (drivingGuidance.toLowerCase().includes('avoid driving')) return 'high';
    if (drivingGuidance.toLowerCase().includes('drowsiness')) return 'medium';
    return 'low';
  };

  const getAlcoholSeverity = () => {
    if (alcoholGuidance.toLowerCase().includes('avoid alcohol')) return 'high';
    if (alcoholGuidance.toLowerCase().includes('limit')) return 'medium';
    return 'low';
  };

  const severityColors = {
    high: { bg: 'bg-red-50', text: 'text-red-800', border: 'border-red-200', icon: '🚫' },
    medium: { bg: 'bg-yellow-50', text: 'text-yellow-800', border: 'border-yellow-200', icon: '⚠️' },
    low: { bg: 'bg-green-50', text: 'text-green-800', border: 'border-green-200', icon: '✅' }
  };

  return (
    <Card className="border-none shadow-lg hover:shadow-xl transition-all duration-300">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          Impact on Your Daily Life
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* Driving Safety */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Car className="h-4 w-4 text-blue-600" />
            <span className="font-medium text-gray-700">Driving & Operating Machinery</span>
          </div>
          <div className={`p-4 rounded-lg border ${severityColors[getDrivingSeverity()].bg} ${severityColors[getDrivingSeverity()].border}`}>
            <p className={`text-sm font-medium ${severityColors[getDrivingSeverity()].text}`}>
              {severityColors[getDrivingSeverity()].icon} {drivingGuidance}
            </p>
            {getDrivingSeverity() === 'high' && (
              <p className="text-xs text-red-700 mt-1">
                Wait at least 24 hours after stopping this medication before driving.
              </p>
            )}
          </div>
        </div>

        {/* Alcohol Interaction */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Wine className="h-4 w-4 text-purple-600" />
            <span className="font-medium text-gray-700">Alcohol</span>
          </div>
          <div className={`p-4 rounded-lg border ${severityColors[getAlcoholSeverity()].bg} ${severityColors[getAlcoholSeverity()].border}`}>
            <p className={`text-sm font-medium ${severityColors[getAlcoholSeverity()].text}`}>
              {severityColors[getAlcoholSeverity()].icon} {alcoholGuidance}
            </p>
            {getAlcoholSeverity() === 'high' && (
              <p className="text-xs text-red-700 mt-1">
                {medicineName.toLowerCase().includes('amoxicillin') || medicineName.toLowerCase().includes('antibiotic') 
                  ? "Alcohol can worsen antibiotic side effects and reduce effectiveness against infection."
                  : "Alcohol can increase side effects and reduce medication effectiveness."
                }
              </p>
            )}
          </div>
        </div>

        {/* Exercise & Physical Activity */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-green-600" />
            <span className="font-medium text-gray-700">Exercise & Physical Activity</span>
          </div>
          <div className="p-4 bg-green-50 rounded-lg border border-green-200">
            <p className="text-sm text-green-800 font-medium">✅ {exerciseGuidance}</p>
            <div className="text-xs text-green-700 mt-2 space-y-1">
              {medicineName.toLowerCase().includes('amoxicillin') || medicineName.toLowerCase().includes('antibiotic') ? (
                <>
                  <p>• Take probiotics 2 hours after your antibiotic dose</p>
                  <p>• Stay extra hydrated - antibiotics can dehydrate you</p>
                  <p>• Stop if you experience unusual fatigue or diarrhea</p>
                  <p>• Light activities are better than intense workouts</p>
                </>
              ) : (
                <>
                  <p>• Start slowly if you're new to this medication</p>
                  <p>• Stay extra hydrated during workouts</p>
                  <p>• Stop exercising if you feel dizzy or unwell</p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Work Considerations */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-indigo-600" />
            <span className="font-medium text-gray-700">Work & Concentration</span>
          </div>
          <div className="p-4 bg-indigo-50 rounded-lg border border-indigo-200">
            <p className="text-sm text-indigo-800 font-medium">💼 {workGuidance}</p>
            <div className="text-xs text-indigo-700 mt-2 space-y-1">
              <p>• Take your first dose on a day when you can rest if needed</p>
              <p>• Inform your supervisor if the medication affects your performance</p>
              <p>• Consider timing doses to minimize workplace impact</p>
            </div>
          </div>
        </div>

        {/* Medicine-Specific Lifestyle Tips */}
        <div className="space-y-2">
          <span className="font-medium text-gray-700">🌟 {medicineName.toLowerCase().includes('amoxicillin') || medicineName.toLowerCase().includes('antibiotic') ? 'Antibiotic' : 'General'} Lifestyle Tips</span>
          <div className="grid grid-cols-1 gap-2">
            {medicineName.toLowerCase().includes('amoxicillin') || medicineName.toLowerCase().includes('antibiotic') ? (
              <>
                <div className="p-2 bg-blue-50 rounded text-xs text-blue-800">
                  <strong>Take probiotics</strong> - Start probiotics to protect gut health (2+ hours after antibiotic)
                </div>
                <div className="p-2 bg-purple-50 rounded text-xs text-purple-800">
                  <strong>Complete full course</strong> - Take all doses even if you feel better to prevent resistance
                </div>
                <div className="p-2 bg-green-50 rounded text-xs text-green-800">
                  <strong>Watch for yeast infections</strong> - Women: monitor for vaginal yeast infections
                </div>
                <div className="p-2 bg-yellow-50 rounded text-xs text-yellow-800">
                  <strong>Monitor for diarrhea</strong> - Contact doctor if severe or bloody diarrhea occurs
                </div>
                <div className="p-2 bg-red-50 rounded text-xs text-red-800">
                  <strong>Allergy alert</strong> - Stop immediately if you develop rash, swelling, or breathing problems
                </div>
              </>
            ) : (
              <>
                <div className="p-2 bg-blue-50 rounded text-xs text-blue-800">
                  <strong>Stay hydrated</strong> - Drink plenty of water throughout the day
                </div>
                <div className="p-2 bg-purple-50 rounded text-xs text-purple-800">
                  <strong>Get enough sleep</strong> - Proper rest helps your body process medication
                </div>
                <div className="p-2 bg-green-50 rounded text-xs text-green-800">
                  <strong>Eat regularly</strong> - Maintain consistent meal times for best results
                </div>
                <div className="p-2 bg-yellow-50 rounded text-xs text-yellow-800">
                  <strong>Monitor changes</strong> - Keep track of how the medication affects you
                </div>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};