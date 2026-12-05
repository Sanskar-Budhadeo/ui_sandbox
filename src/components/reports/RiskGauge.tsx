import { Gauge } from "lucide-react";

interface RiskGaugeProps {
  label: string;
  value: number;
  maxValue?: number;
}

export const RiskGauge = ({ label, value, maxValue = 100 }: RiskGaugeProps) => {
  const percentage = (value / maxValue) * 100;
  const getColor = () => {
    if (percentage >= 80) return "text-green-500";
    if (percentage >= 60) return "text-yellow-500";
    return "text-red-500";
  };

  return (
    <div className="flex flex-col items-center p-2">
      <div className="relative w-28 h-14 md:w-32 md:h-16">
        <svg className="w-full h-full" viewBox="0 0 100 50">
          {/* Background arc */}
          <path
            d="M10 40 A 40 40 0 0 1 90 40"
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="8"
            strokeLinecap="round"
          />
          {/* Foreground arc */}
          <path
            d="M10 40 A 40 40 0 0 1 90 40"
            fill="none"
            stroke="currentColor"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${percentage} 100`}
            className={`${getColor()} transition-all duration-1000 ease-out`}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <Gauge className={`w-6 h-6 ${getColor()}`} />
        </div>
      </div>
      <div className={`text-2xl font-bold mt-2 ${getColor()}`}>
        {value}%
      </div>
      <div className="text-sm font-medium text-gray-600 mt-1">{label}</div>
    </div>
  );
};