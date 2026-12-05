
import { Progress } from "@/components/ui/progress";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Droplet, ScissorsIcon, Leaf } from "lucide-react";

interface AnalyticsCardProps {
  skinCompatibilityScore: number;
  comedogenicRating: number;
  getComedogenicDescription: (rating: number) => string;
  irritationRisk: number;
  stabilityScore: number;
}

export const AnalyticsCard = ({
  skinCompatibilityScore,
  comedogenicRating,
  getComedogenicDescription,
  irritationRisk,
  stabilityScore,
}: AnalyticsCardProps) => {
  const getScoreText = (score: number, isInverted: boolean = false): string => {
    const adjustedScore = isInverted ? 100 - score : score;
    if (adjustedScore >= 80) return "Excellent";
    if (adjustedScore >= 60) return "Good";
    if (adjustedScore >= 40) return "Moderate";
    if (adjustedScore >= 20) return "Fair";
    return "Poor";
  };

  const getScoreColor = (score: number, isInverted: boolean = false): string => {
    const adjustedScore = isInverted ? 100 - score : score;
    if (adjustedScore >= 80) return "bg-green-500";
    if (adjustedScore >= 60) return "bg-teal-400";
    if (adjustedScore >= 40) return "bg-yellow-400";
    if (adjustedScore >= 20) return "bg-orange-400";
    return "bg-red-500";
  };

  return (
    <Card className="bg-white">
      <CardHeader className="pb-2 lg:pb-1">
        <CardTitle className="text-lg lg:text-xl">Detailed Analysis</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 lg:space-y-4">
        {/* Desktop Grid Layout */}
        <div className="hidden lg:grid lg:grid-cols-2 lg:gap-x-5 lg:gap-y-3">
          {/* Skin Compatibility */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-purple-500" />
                <span className="font-medium text-sm">Skin Compatibility</span>
              </div>
              <span className="font-medium text-purple-600 text-sm">
                {getScoreText(skinCompatibilityScore)}
              </span>
            </div>
            <div className="h-2 relative rounded-full overflow-hidden bg-gray-100">
              <div 
                className={`h-full ${getScoreColor(skinCompatibilityScore)}`} 
                style={{ width: `${skinCompatibilityScore}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">
              {skinCompatibilityScore > 75 
                ? "Highly compatible with multiple skin types."
                : skinCompatibilityScore > 50 
                ? "Works well with select skin types." 
                : "May only suit specific skin types."}
            </p>
          </div>

          {/* Comedogenic Rating */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ScissorsIcon className="h-4 w-4 text-blue-500" />
                <span className="font-medium text-sm">Pore Clogging Potential</span>
              </div>
              <span className="font-medium text-blue-600 text-sm">
                {comedogenicRating}/5
              </span>
            </div>
            <div className="h-2 relative rounded-full overflow-hidden bg-gray-100">
              <div 
                className={`h-full ${comedogenicRating <= 2 ? "bg-green-500" : comedogenicRating <= 3 ? "bg-yellow-400" : "bg-red-500"}`} 
                style={{ width: `${(comedogenicRating / 5) * 100}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">{getComedogenicDescription(comedogenicRating)}</p>
          </div>

          {/* Irritation Risk */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplet className="h-4 w-4 text-red-500" />
                <span className="font-medium text-sm">Irritation Risk</span>
              </div>
              <span className="font-medium text-red-600 text-sm">
                {getScoreText(irritationRisk, true)}
              </span>
            </div>
            <div className="h-2 relative rounded-full overflow-hidden bg-gray-100">
              <div 
                className={`h-full ${getScoreColor(irritationRisk, true)}`} 
                style={{ width: `${irritationRisk}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">
              {irritationRisk < 30 
                ? "Low chance of causing irritation." 
                : irritationRisk < 60 
                ? "May cause irritation for sensitive skin."
                : "Higher potential for irritation."}
            </p>
          </div>

          {/* Stability Score */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Leaf className="h-4 w-4 text-green-500" />
                <span className="font-medium text-sm">Product Stability</span>
              </div>
              <span className="font-medium text-green-600 text-sm">
                {getScoreText(stabilityScore)}
              </span>
            </div>
            <div className="h-2 relative rounded-full overflow-hidden bg-gray-100">
              <div 
                className={`h-full ${getScoreColor(stabilityScore)}`} 
                style={{ width: `${stabilityScore}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">
              {stabilityScore > 75 
                ? "High stability with longer shelf life." 
                : stabilityScore > 50 
                ? "Moderate stability. Store as recommended."
                : "Limited stability. Check expiration dates."}
            </p>
          </div>
        </div>

        {/* Mobile Vertical Layout */}
        <div className="lg:hidden space-y-3 sm:space-y-4">
          {/* Skin Compatibility */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-purple-500" />
                <span className="font-medium">Skin Compatibility</span>
              </div>
              <span className="font-medium text-purple-600">
                {getScoreText(skinCompatibilityScore)}
              </span>
            </div>
            <div className="h-2 relative rounded-full overflow-hidden bg-gray-100">
              <div 
                className={`h-full ${getScoreColor(skinCompatibilityScore)}`} 
                style={{ width: `${skinCompatibilityScore}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">
              {skinCompatibilityScore > 75 
                ? "This product is highly compatible with multiple skin types."
                : skinCompatibilityScore > 50 
                ? "This product works well with select skin types." 
                : "This product may only be suitable for specific skin types."}
            </p>
          </div>

          {/* Comedogenic Rating */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ScissorsIcon className="h-5 w-5 text-blue-500" />
                <span className="font-medium">Pore Clogging Potential</span>
              </div>
              <span className="font-medium text-blue-600">
                {comedogenicRating}/5
              </span>
            </div>
            <div className="h-2 relative rounded-full overflow-hidden bg-gray-100">
              <div 
                className={`h-full ${comedogenicRating <= 2 ? "bg-green-500" : comedogenicRating <= 3 ? "bg-yellow-400" : "bg-red-500"}`} 
                style={{ width: `${(comedogenicRating / 5) * 100}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">{getComedogenicDescription(comedogenicRating)}</p>
          </div>

          {/* Irritation Risk */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplet className="h-5 w-5 text-red-500" />
                <span className="font-medium">Irritation Risk</span>
              </div>
              <span className="font-medium text-red-600">
                {getScoreText(irritationRisk, true)}
              </span>
            </div>
            <div className="h-2 relative rounded-full overflow-hidden bg-gray-100">
              <div 
                className={`h-full ${getScoreColor(irritationRisk, true)}`} 
                style={{ width: `${irritationRisk}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">
              {irritationRisk < 30 
                ? "Low chance of causing skin irritation." 
                : irritationRisk < 60 
                ? "May cause irritation for sensitive skin types."
                : "Higher potential for causing skin irritation."}
            </p>
          </div>

          {/* Stability Score */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Leaf className="h-5 w-5 text-green-500" />
                <span className="font-medium">Product Stability</span>
              </div>
              <span className="font-medium text-green-600">
                {getScoreText(stabilityScore)}
              </span>
            </div>
            <div className="h-2 relative rounded-full overflow-hidden bg-gray-100">
              <div 
                className={`h-full ${getScoreColor(stabilityScore)}`} 
                style={{ width: `${stabilityScore}%` }}
              ></div>
            </div>
            <p className="text-xs text-gray-500">
              {stabilityScore > 75 
                ? "High stability with longer shelf life." 
                : stabilityScore > 50 
                ? "Moderate stability. Store as recommended."
                : "Limited stability. Check expiration dates carefully."}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
