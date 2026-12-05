
import { GaugeScore } from "./GaugeScore";
import { Shield, Sparkles, Zap } from "lucide-react";

interface ScoreGaugesProps {
  safetyScore: number;
  authenticityScore: number;
  usageComplexityScore: number;
  category?: string;
}

export const ScoreGauges = ({
  safetyScore,
  authenticityScore,
  usageComplexityScore,
  category = "medicine"
}: ScoreGaugesProps) => {
  // Define colors based on category from our enhanced multi-color palette
  const getCategoryColor = (category: string) => {
    // Return a neutral color regardless of category
    return "#737373"; // neutral-500
  };

  const safetyColor = "#10B981"; // Keep safety consistently green (as it's a score)
  const authenticityColor = "#737373"; // Make authenticity neutral
  const usageColor = getCategoryColor(category); // will be neutral

  const getBgClass = (category: string) => {
    // Return neutral background regardless of category
    return "bg-neutral-light"; // Light gray background
  };
  
  const bgClass = getBgClass(category);

  return (
    <div className={`rounded-lg p-6 ${bgClass} backdrop-blur-sm shadow-md`}>
      <h2 className="text-xl font-semibold mb-4 text-gray-800">Product Analysis Scores</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 my-4">
        <div className="bg-white/80 rounded-lg p-3 flex justify-center backdrop-blur-sm border border-gray-200 shadow-sm hover:shadow-md transition-all">
          <GaugeScore
            score={safetyScore}
            label="Safety Score"
            color={safetyColor}
            icon={<Shield size={18} color={safetyColor} />}
          />
        </div>
        
        <div className="bg-white/80 rounded-lg p-3 flex justify-center backdrop-blur-sm border border-gray-200 shadow-sm hover:shadow-md transition-all">
          <GaugeScore
            score={authenticityScore}
            label="Authenticity"
            color={authenticityColor}
            icon={<Sparkles size={18} color={authenticityColor} />}
          />
        </div>
        
        <div className="bg-white/80 rounded-lg p-3 flex justify-center backdrop-blur-sm border border-gray-200 shadow-sm hover:shadow-md transition-all">
          <GaugeScore
            score={usageComplexityScore}
            label="Usage Score"
            color={usageColor}
            icon={<Zap size={18} color={usageColor} />}
          />
        </div>
      </div>
    </div>
  );
};
