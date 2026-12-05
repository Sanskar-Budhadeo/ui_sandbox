import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Check, AlertCircle } from 'lucide-react';

interface ProfileCompletionRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  avatar?: React.ReactNode;
  showCheck?: boolean;
  className?: string;
}

export const ProfileCompletionRing: React.FC<ProfileCompletionRingProps> = ({
  percentage,
  size = 80,
  strokeWidth = 4,
  avatar,
  showCheck = true,
  className
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  const getColor = () => {
    if (percentage >= 85) return 'text-scoring-excellent';
    if (percentage >= 70) return 'text-scoring-good';
    if (percentage >= 50) return 'text-scoring-average';
    return 'text-scoring-poor';
  };

  const getGradientId = `ring-gradient-${Math.random().toString(36).substr(2, 9)}`;

  return (
    <div className={cn("relative", className)} style={{ width: size, height: size }}>
      <svg
        className="transform -rotate-90"
        width={size}
        height={size}
      >
        <defs>
          <linearGradient id={getGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="hsl(var(--primary))" />
            <stop offset="100%" stopColor="hsl(var(--primary) / 0.6)" />
          </linearGradient>
        </defs>
        
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-muted/20"
        />
        
        {/* Progress circle */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${getGradientId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
          style={{
            strokeDasharray: circumference
          }}
        />
      </svg>
      
      {/* Center content */}
      <div className="absolute inset-0 flex items-center justify-center">
        {avatar ? (
          <div className="relative">
            {avatar}
            {showCheck && percentage >= 100 && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.5, type: 'spring' }}
                className="absolute -bottom-1 -right-1 w-5 h-5 bg-scoring-excellent rounded-full flex items-center justify-center shadow-sm"
              >
                <Check className="w-3 h-3 text-white" />
              </motion.div>
            )}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-center"
          >
            <span className={cn("font-bold text-lg", getColor())}>
              {percentage}%
            </span>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default ProfileCompletionRing;
