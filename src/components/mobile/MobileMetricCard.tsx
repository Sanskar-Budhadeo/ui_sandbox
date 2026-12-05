
import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';

interface MobileMetricCardProps {
  icon: LucideIcon;
  value: number;
  label: string;
  color: string;
  bgColor: string;
  trend?: number;
  unit?: string;
  size?: 'small' | 'medium' | 'large';
}

export const MobileMetricCard = ({
  icon: Icon,
  value,
  label,
  color,
  bgColor,
  trend,
  unit = '%',
  size = 'medium'
}: MobileMetricCardProps) => {
  const sizeClasses = {
    small: 'p-2 min-h-[80px]',
    medium: 'p-3 min-h-[100px]',
    large: 'p-4 min-h-[120px]'
  };

  const iconSizes = {
    small: 'h-5 w-5',
    medium: 'h-6 w-6',
    large: 'h-7 w-7'
  };

  const textSizes = {
    small: 'text-xl',
    medium: 'text-2xl',
    large: 'text-3xl'
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600';
    if (score >= 60) return 'text-blue-600';
    if (score >= 40) return 'text-amber-600';
    return 'text-red-500';
  };

  const getProgressColor = (score: number) => {
    if (score >= 80) return 'from-emerald-400 to-emerald-500';
    if (score >= 60) return 'from-blue-400 to-blue-500';
    if (score >= 40) return 'from-amber-400 to-amber-500';
    return 'from-red-400 to-red-500';
  };

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className={`bg-white rounded-2xl ${sizeClasses[size]} shadow-lg border border-gray-100 relative overflow-hidden group flex flex-col justify-between`}
    >
      {/* Background Gradient */}
      <div className={`absolute inset-0 ${bgColor} opacity-5 group-hover:opacity-10 transition-opacity`} />
      
      {/* Header with Icon */}
      <div className="flex items-center justify-between mb-1 relative z-10">
        <div className={`${bgColor} rounded-lg p-1.5`}>
          <Icon className={`${iconSizes[size]} ${color}`} />
        </div>
        
        {trend !== undefined && (
          <div className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${
            trend > 0 ? 'bg-emerald-100 text-emerald-700' : 
            trend < 0 ? 'bg-red-100 text-red-700' : 
            'bg-gray-100 text-gray-700'
          }`}>
            {trend > 0 ? '+' : ''}{trend}%
          </div>
        )}
      </div>

      {/* Value Display */}
      <div className="mb-1 text-center flex-1 flex flex-col justify-center relative z-10">
        <div className={`${textSizes[size]} font-bold ${getScoreColor(value)} mb-0.5`}>
          {value}{unit}
        </div>
        <div className="text-xs text-gray-600 font-medium truncate px-1 leading-tight">
          {label}
        </div>
      </div>

      {/* Progress Ring/Bar */}
      <div className="relative z-10">
        {/* Progress Bar */}
        <div className="h-1 bg-gray-200 rounded-full overflow-hidden">
          <motion.div
            className={`h-full bg-gradient-to-r ${getProgressColor(value)} rounded-full`}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(value, 100)}%` }}
            transition={{ duration: 1, delay: 0.2 }}
          />
        </div>
        
        {/* Status Badge */}
        <div className="mt-1 text-center">
          <span className={`text-xs font-semibold ${getScoreColor(value)}`}>
            {value >= 80 ? 'Excellent' : 
             value >= 60 ? 'Good' : 
             value >= 40 ? 'Fair' : 'Poor'}
          </span>
        </div>
      </div>
    </motion.div>
  );
};
