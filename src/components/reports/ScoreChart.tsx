import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ScoreChartProps {
  safetyScore: number;
  authenticityScore: number;
  usageComplexityScore: number;
  productCategory: "cosmetic" | "medicine";
}

export const ScoreChart = ({
  safetyScore,
  authenticityScore,
  usageComplexityScore,
  productCategory,
}: ScoreChartProps) => {
  const scores = [
    {
      name: "Safety",
      value: safetyScore || 0,
      color: "bg-emerald-500",
      textColor: "text-emerald-700",
    },
    {
      name: "Authenticity",
      value: authenticityScore || 0,
      color: "bg-blue-500",
      textColor: "text-blue-700",
    },
    {
      name: "Usage",
      value: usageComplexityScore || 0,
      color: "bg-purple-500",
      textColor: "text-purple-700",
    },
  ];

  return (
    <Card className="bg-white border-none shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-medium text-gray-900">
          Product Scores
        </CardTitle>
        <CardDescription className="text-xs text-gray-500">
          Key metrics
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {scores.map((score) => (
            <div key={score.name} className="flex flex-col items-center">
              <div className="relative w-16 h-16">
                <svg className="w-full h-full" viewBox="0 0 36 36">
                  {/* Background circle */}
                  <path
                    d="M18 2.0845
                      a 15.9155 15.9155 0 0 1 0 31.831
                      a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="#eee"
                    strokeWidth="3"
                  />
                  {/* Foreground circle */}
                  <path
                    d="M18 2.0845
                      a 15.9155 15.9155 0 0 1 0 31.831
                      a 15.9155 15.9155 0 0 1 0 -31.831"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeDasharray={`${score.value}, 100`}
                    className={cn("animate-fadeIn", score.color)}
                  />
                  {/* Score text */}
                  <text
                    x="18"
                    y="20.35"
                    className={score.textColor}
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="8"
                  >
                    {score.value}%
                  </text>
                </svg>
              </div>
              <span className="mt-2 text-xs font-medium text-gray-600">
                {score.name}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};