
import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

interface MobileHealthCardProps {
  title: string;
  value: number | null;
  trend?: number;
  category: string;
  onClick?: () => void;
  icon?: LucideIcon;
  showText?: boolean;
}

export const MobileHealthCard = ({ 
  title, 
  value, 
  trend, 
  category, 
  onClick,
  icon: Icon,
  showText = false
}: MobileHealthCardProps) => {
  const getCardColors = () => {
    const colors = {
      medicine: "from-medicine-primary/20 to-medicine-primary/10 border-medicine-primary/30",
      cosmetic: "from-cosmetic-primary/20 to-cosmetic-primary/10 border-cosmetic-primary/30",
      skin: "from-skin-primary/20 to-skin-primary/10 border-skin-primary/30",
      hair: "from-hair-primary/20 to-hair-primary/10 border-hair-primary/30"
    };
    return colors[category as keyof typeof colors] || "from-gray-50 to-gray-25 border-gray-200";
  };

  const getIconColor = () => {
    const colors = {
      medicine: "text-medicine-primary",
      cosmetic: "text-cosmetic-primary", 
      skin: "text-skin-primary",
      hair: "text-hair-primary"
    };
    return colors[category as keyof typeof colors] || "text-gray-600";
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-emerald-600";
    if (score >= 60) return "text-blue-600";
    if (score >= 40) return "text-amber-600";
    return "text-red-500";
  };

  const getProgressColor = (score: number) => {
    if (score >= 80) return "from-emerald-400 to-emerald-500";
    if (score >= 60) return "from-blue-400 to-blue-500";
    if (score >= 40) return "from-amber-400 to-amber-500";
    return "from-red-400 to-red-500";
  };

  const getTrendIcon = () => {
    if (!trend || trend === 0) return <Minus className="h-3 w-3" />;
    return trend > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />;
  };

  const getTrendColor = () => {
    if (!trend || trend === 0) return "text-gray-400";
    return trend > 0 ? "text-emerald-500" : "text-red-500";
  };

  return (
    <motion.div
      whileTap={{ scale: 0.95 }}
      className="cursor-pointer w-full h-full"
      onClick={onClick}
    >
      <Card className={`bg-gradient-to-br ${getCardColors()} border-2 shadow-lg hover:shadow-xl transition-all duration-300 h-full min-h-[140px] group relative overflow-hidden flex flex-col`}>
        {/* Background Pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.3)_0%,transparent_50%)] pointer-events-none" />
        
        <CardContent className="p-3 relative z-10 flex-1 flex flex-col justify-between">
          {/* Header with Icon and Trend */}
          <div className="flex items-center justify-between mb-3">
            {Icon && (
              <div className={`p-2 rounded-lg ${getCardColors().split(' ')[0].replace('from-', 'bg-')} group-hover:scale-110 transition-transform`}>
                <Icon className={`h-5 w-5 ${getIconColor()}`} />
              </div>
            )}
            
            {trend !== undefined && (
              <div className={`flex items-center gap-1 ${getTrendColor()} bg-white/80 backdrop-blur-sm rounded-full px-2 py-1 shadow-sm`}>
                {getTrendIcon()}
                <span className="text-xs font-bold">
                  {trend ? `${trend > 0 ? '+' : ''}${trend.toFixed(1)}%` : '—'}
                </span>
              </div>
            )}
          </div>
          
          {/* Value Display */}
          <div className="text-center mb-3 flex-1 flex flex-col justify-center">
            <div className={`text-2xl sm:text-3xl font-bold ${value !== null ? getScoreColor(value) : 'text-gray-400'} mb-1`}>
              {value !== null ? `${value}%` : '—'}
            </div>
            
            {showText && (
              <div className="text-xs text-gray-600 font-medium truncate px-1 leading-tight">
                {title}
              </div>
            )}
          </div>
          
          {/* Progress Visualization */}
          {value !== null && (
            <div className="space-y-2">
              {/* Progress Bar */}
              <div className="h-1.5 bg-white/50 rounded-full overflow-hidden shadow-inner">
                <motion.div
                  className={`h-full bg-gradient-to-r ${getProgressColor(value)} rounded-full shadow-sm`}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(value, 100)}%` }}
                  transition={{ duration: 1.2, delay: 0.3, ease: "easeOut" }}
                />
              </div>
              
              {/* Status Badge */}
              <div className="text-center">
                <span className={`text-xs font-bold px-2 py-1 rounded-full bg-white/80 backdrop-blur-sm ${getScoreColor(value)} shadow-sm`}>
                  {value >= 80 ? '🌟 Excellent' : 
                   value >= 60 ? '👍 Good' : 
                   value >= 40 ? '⚠️ Fair' : '🔴 Poor'}
                </span>
              </div>
            </div>
          )}

          {/* Visual Enhancement for Empty State */}
          {value === null && (
            <div className="text-center">
              <div className="w-full h-1.5 bg-gray-200 rounded-full mb-2">
                <div className="h-full bg-gray-300 rounded-full w-0"></div>
              </div>
              <span className="text-xs text-gray-500 font-medium">No data available</span>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
