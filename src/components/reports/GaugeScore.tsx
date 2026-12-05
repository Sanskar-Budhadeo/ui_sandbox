
import { cn } from "@/lib/utils";
import { CircleGauge, Donut } from "lucide-react";

interface GaugeScoreProps {
  score: number;
  label?: string;
  color?: string;
  icon?: React.ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  category?: string;
}

export const GaugeScore = ({ 
  score, 
  label,
  color, 
  icon,
  size = "md",
  category 
}: GaugeScoreProps) => {
  // Calculate dimensions based on size
  const getDimensions = () => {
    switch(size) {
      case "sm": return { width: "w-20 h-20", textSize: "text-xl" };
      case "lg": return { width: "w-40 h-40", textSize: "text-4xl" };
      case "xl": return { width: "w-32 h-32", textSize: "text-3xl" };
      case "md":
      default: return { width: "w-32 h-32", textSize: "text-3xl" };
    }
  };
  
  // Get color from category if color is not directly provided
  const getColorFromCategory = () => {
    if (color) return color;
    
    switch(category?.toLowerCase()) {
      case 'medicine': return "hsl(var(--category-medicine))";
      case 'cosmetic': return "hsl(var(--category-cosmetic))";
      case 'skin': return "hsl(var(--category-skin))";
      case 'hair': return "hsl(var(--category-hair))";
      case 'neutral':
      default: return "hsl(var(--scoring-neutral))";
    }
  };
  
  const { width, textSize } = getDimensions();
  const displayColor = getColorFromCategory();
  
  // Calculate the circular progress for the doughnut chart
  const radius = 35;
  const circumference = 2 * Math.PI * radius;
  const validScore = Number.isFinite(score) ? Math.min(100, Math.max(0, score)) : null;
  const strokeDashoffset = circumference - ((validScore ?? 0) / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center transition-all duration-300 hover:scale-105 p-4">
      <div className={`relative ${width} flex items-center justify-center`}>
        {/* Background circle */}
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          {/* Background circle (lighter version of color) */}
          <circle 
            cx="50" 
            cy="50" 
            r={radius} 
            fill="none" 
            stroke={displayColor}
            strokeWidth="6" 
            strokeOpacity="0.2"
          />
          
          {/* Progress circle */}
          <circle 
            cx="50" 
            cy="50" 
            r={radius} 
            fill="none" 
            stroke={displayColor} 
            strokeWidth="6" 
            strokeDasharray={circumference} 
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </svg>
        
        {/* Score display */}
        <div className="absolute flex flex-col items-center justify-center">
          <span className={`${textSize} font-bold`} style={{ color: displayColor }}>
            {validScore === null ? 'N/A' : `${validScore}%`}
          </span>
          {icon && <div className="mt-1">{icon}</div>}
        </div>
      </div>
      
      {/* Label */}
      {label && (
        <div className="mt-3 text-center">
          <span className="text-sm font-medium" style={{ color: displayColor }}>{label}</span>
        </div>
      )}
    </div>
  );
};
