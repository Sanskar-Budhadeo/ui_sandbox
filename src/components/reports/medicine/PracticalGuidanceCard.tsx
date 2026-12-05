import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Coffee, Car, AlertCircle, DollarSign } from "lucide-react";

interface PracticalGuidanceCardProps {
  dosageForm?: string;
  routeOfAdministration?: string;
  drugInteractions?: string[];
  foodRestrictions?: string[];
  usageGuidelines?: string;
  medicineName: string;
}

export const PracticalGuidanceCard: React.FC<PracticalGuidanceCardProps> = ({
  dosageForm,
  routeOfAdministration,
  drugInteractions = [],
  foodRestrictions = [],
  usageGuidelines,
  medicineName
}) => {
  
  const getTimingAdvice = (form?: string) => {
    if (!form) return "Follow package instructions";
    
    const formLower = form.toLowerCase();
    if (formLower.includes('tablet') || formLower.includes('capsule')) {
      return "Take with a full glass of water. Can be taken with or without food unless specified otherwise.";
    }
    if (formLower.includes('liquid') || formLower.includes('syrup')) {
      return "Measure dose carefully using provided measuring cup or spoon. Shake well before use.";
    }
    if (formLower.includes('injection')) {
      return "Must be administered by healthcare professional only.";
    }
    return "Follow the specific instructions on the package or from your healthcare provider.";
  };

  const getFoodAdvice = (restrictions: string[]) => {
    if (restrictions.length === 0) {
      return "No specific food restrictions noted. Can generally be taken with or without food.";
    }
    return restrictions.join(". ");
  };

  const getDrivingAdvice = (interactions: string[]) => {
    const drowsinessKeywords = ['drowsiness', 'sleepiness', 'dizziness', 'sedation'];
    const hasDrowsiness = interactions.some(interaction => 
      drowsinessKeywords.some(keyword => interaction.toLowerCase().includes(keyword))
    );
    
    if (hasDrowsiness) {
      return "⚠️ May cause drowsiness. Avoid driving or operating machinery.";
    }
    return "✅ Generally safe for driving, but monitor how you feel.";
  };

  const getEstimatedCost = (medicineName: string) => {
    // This would typically come from a price API or database
    // For now, we'll provide generic guidance
    return {
      generic: "₹20-₹100",
      branded: "₹50-₹300",
      advice: "Ask your pharmacist about generic alternatives to save money."
    };
  };

  const costInfo = getEstimatedCost(medicineName);

  return (
    <div className="space-y-6">
      {/* How to Take This Medicine */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-blue-50 to-indigo-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-blue-800 flex items-center gap-2">
            <Clock className="h-5 w-5" />
            How to Take This Medicine
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white rounded-lg border-l-4 border-blue-400">
              <h4 className="font-semibold text-blue-800 mb-2">💊 Form & Method</h4>
              <p className="text-sm text-blue-700">
                <strong>Type:</strong> {dosageForm || "Check package"}<br/>
                <strong>How:</strong> {routeOfAdministration || "As directed"}
              </p>
            </div>
            <div className="p-4 bg-white rounded-lg border-l-4 border-green-400">
              <h4 className="font-semibold text-green-800 mb-2">⏰ Best Practices</h4>
              <p className="text-sm text-green-700">
                {getTimingAdvice(dosageForm)}
              </p>
            </div>
          </div>
          
          {usageGuidelines && (
            <div className="p-4 bg-white rounded-lg border border-blue-200">
              <h4 className="font-semibold text-blue-800 mb-2">📋 Special Instructions</h4>
              <p className="text-sm text-blue-700">{usageGuidelines}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Food & Lifestyle */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-green-50 to-emerald-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-green-800 flex items-center gap-2">
            <Coffee className="h-5 w-5" />
            Food & Lifestyle
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white rounded-lg border-l-4 border-green-400">
              <h4 className="font-semibold text-green-800 mb-2">🍽️ Food Guidelines</h4>
              <p className="text-sm text-green-700">
                {getFoodAdvice(foodRestrictions)}
              </p>
            </div>
            <div className="p-4 bg-white rounded-lg border-l-4 border-amber-400">
              <h4 className="font-semibold text-amber-800 mb-2">🚗 Driving & Activities</h4>
              <p className="text-sm text-amber-700">
                {getDrivingAdvice(drugInteractions)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Cost Information */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-purple-50 to-pink-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-purple-800 flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Cost & Affordability
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-white rounded-lg border-l-4 border-purple-400">
              <h4 className="font-semibold text-purple-800 mb-2">💰 Estimated Cost</h4>
              <div className="space-y-1 text-sm text-purple-700">
                <div><strong>Generic:</strong> {costInfo.generic}</div>
                <div><strong>Branded:</strong> {costInfo.branded}</div>
              </div>
            </div>
            <div className="p-4 bg-white rounded-lg border-l-4 border-pink-400">
              <h4 className="font-semibold text-pink-800 mb-2">💡 Money-Saving Tips</h4>
              <p className="text-sm text-pink-700">
                {costInfo.advice}
              </p>
            </div>
          </div>
          
          <div className="p-3 bg-white rounded-lg border border-purple-200">
            <p className="text-xs text-purple-600">
              💡 <strong>Pro Tip:</strong> Prices may vary between pharmacies. Compare prices at 2-3 different stores or ask about generic alternatives.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* What If I Miss a Dose */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-amber-50 to-orange-50">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-amber-800 flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            What If I Miss a Dose?
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="p-4 bg-white rounded-lg border-l-4 border-amber-400">
              <h4 className="font-semibold text-amber-800 mb-2">⏰ If You Remember Soon</h4>
              <p className="text-sm text-amber-700">
                Take the missed dose as soon as you remember, unless it's almost time for your next dose.
              </p>
            </div>
            
            <div className="p-4 bg-white rounded-lg border-l-4 border-red-400">
              <h4 className="font-semibold text-red-800 mb-2">❌ Never Do This</h4>
              <p className="text-sm text-red-700">
                Don't take a double dose to make up for the missed one. This can be dangerous.
              </p>
            </div>
            
            <div className="p-4 bg-white rounded-lg border-l-4 border-blue-400">
              <h4 className="font-semibold text-blue-800 mb-2">📞 When to Call Doctor</h4>
              <p className="text-sm text-blue-700">
                If you frequently forget doses or are unsure what to do, contact your healthcare provider.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};