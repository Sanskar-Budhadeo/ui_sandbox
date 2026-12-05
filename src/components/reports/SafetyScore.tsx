import { cn } from "@/lib/utils";

interface SafetyScoreProps {
  score: number;
}

export const SafetyScore = ({ score }: SafetyScoreProps) => {
  // Determine color based on score
  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-500";
    if (score >= 60) return "text-yellow-500";
    return "text-red-500";
  };

  return (
    <div className="flex flex-col items-center justify-center my-8">
      <div className={cn(
        "text-5xl font-bold",
        getScoreColor(score)
      )}>
        {score}
      </div>
      <div className="text-sm text-gray-500 mt-2">
        {score >= 80 ? "Very Safe" : score >= 60 ? "Moderately Safe" : "Use with Caution"}
      </div>
    </div>
  );
};