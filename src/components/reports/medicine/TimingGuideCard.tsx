import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Utensils, AlertTriangle, Calendar } from "lucide-react";

interface TimingGuideCardProps {
  timingGuidance?: {
    best_time_to_take?: string;
    missed_dose_instructions?: string;
    meal_timing?: string;
  };
  dosageForm?: string;
  usageGuidelines?: string;
}

export const TimingGuideCard: React.FC<TimingGuideCardProps> = ({
  timingGuidance,
  dosageForm,
  usageGuidelines
}) => {
  // Generate timing recommendations based on available data
  const getBestTime = () => {
    if (timingGuidance?.best_time_to_take) {
      return timingGuidance.best_time_to_take;
    }
    
    // Default recommendations based on dosage form
    switch (dosageForm?.toLowerCase()) {
      case 'tablet':
      case 'capsule':
        return "Take at the same time each day for best results";
      case 'syrup':
      case 'liquid':
        return "Take as directed, preferably with food to reduce stomach upset";
      case 'injection':
        return "Administered by healthcare professional at scheduled times";
      default:
        return "Follow the schedule recommended by your healthcare provider";
    }
  };

  const getMealTiming = () => {
    if (timingGuidance?.meal_timing) {
      return timingGuidance.meal_timing;
    }
    
    // Extract from usage guidelines if available
    if (usageGuidelines?.toLowerCase().includes('with food') || 
        usageGuidelines?.toLowerCase().includes('after meal')) {
      return "Take with food or after meals";
    }
    if (usageGuidelines?.toLowerCase().includes('empty stomach') ||
        usageGuidelines?.toLowerCase().includes('before meal')) {
      return "Take on empty stomach (1 hour before or 2 hours after meals)";
    }
    
    return "Can be taken with or without food";
  };

  const getMissedDoseGuidance = () => {
    if (timingGuidance?.missed_dose_instructions) {
      return timingGuidance.missed_dose_instructions;
    }
    
    return "Take as soon as you remember, unless it's almost time for your next dose. Never double up on doses.";
  };

  const bestTime = getBestTime();
  const mealTiming = getMealTiming();
  const missedDoseGuidance = getMissedDoseGuidance();

  return (
    <Card className="border-none shadow-lg hover:shadow-xl transition-all duration-300">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Clock className="h-5 w-5 text-blue-600" />
          When & How to Take This Medicine
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        
        {/* Best Time to Take */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-green-600" />
            <span className="font-medium text-gray-700">Best Time to Take</span>
          </div>
          <div className="p-4 bg-green-50 rounded-lg">
            <p className="text-sm text-green-800 font-medium">⏰ {bestTime}</p>
            <p className="text-xs text-green-700 mt-1">
              Consistency is key - try to take your medicine at the same time each day.
            </p>
          </div>
        </div>

        {/* Meal Timing */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Utensils className="h-4 w-4 text-orange-600" />
            <span className="font-medium text-gray-700">Food Instructions</span>
          </div>
          <div className="p-4 bg-orange-50 rounded-lg">
            <p className="text-sm text-orange-800 font-medium">🍽️ {mealTiming}</p>
            <div className="text-xs text-orange-700 mt-2 space-y-1">
              {mealTiming.toLowerCase().includes('with food') && (
                <p>• Taking with food can help reduce stomach upset and improve absorption</p>
              )}
              {mealTiming.toLowerCase().includes('empty stomach') && (
                <p>• Empty stomach means better absorption for this medication</p>
              )}
              {mealTiming.toLowerCase().includes('without food') && (
                <p>• You can take this with or without food based on your preference</p>
              )}
            </div>
          </div>
        </div>

        {/* Missed Dose Instructions */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <span className="font-medium text-gray-700">What If I Miss a Dose?</span>
          </div>
          <div className="p-4 bg-red-50 rounded-lg">
            <p className="text-sm text-red-800 font-medium">❗ {missedDoseGuidance}</p>
            <div className="text-xs text-red-700 mt-2 space-y-1">
              <p>• Don't take a double dose to make up for a missed one</p>
              <p>• If you frequently miss doses, set phone reminders or use a pill organizer</p>
              <p>• Contact your healthcare provider if you've missed multiple doses</p>
            </div>
          </div>
        </div>

        {/* Quick Tips */}
        <div className="space-y-2">
          <span className="font-medium text-gray-700">💡 Quick Tips for Success</span>
          <div className="grid grid-cols-1 gap-2">
            <div className="p-2 bg-blue-50 rounded text-xs text-blue-800">
              <strong>Set a daily alarm</strong> - Use your phone to remind you when to take your medicine
            </div>
            <div className="p-2 bg-purple-50 rounded text-xs text-purple-800">
              <strong>Use a pill organizer</strong> - Organize weekly doses to avoid confusion
            </div>
            <div className="p-2 bg-green-50 rounded text-xs text-green-800">
              <strong>Track your doses</strong> - Mark on a calendar when you take your medicine
            </div>
            <div className="p-2 bg-yellow-50 rounded text-xs text-yellow-800">
              <strong>Tell someone</strong> - Ask family/friends to help remind you if needed
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};