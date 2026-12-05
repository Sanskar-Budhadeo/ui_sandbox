import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface PremiumScoreGaugeProps {
  score: number;
  size?: number;
  label?: string;
  sublabel?: string;
  className?: string;
}

const getSeverityToken = (score: number) => {
  if (score >= 85) return { text: 'text-scoring-excellent', stroke: 'hsl(var(--scoring-excellent))', glow: 'hsl(var(--scoring-excellent) / 0.4)', level: 'Excellent' };
  if (score >= 70) return { text: 'text-scoring-good', stroke: 'hsl(var(--scoring-good))', glow: 'hsl(var(--scoring-good) / 0.4)', level: 'Good' };
  if (score >= 50) return { text: 'text-scoring-average', stroke: 'hsl(var(--scoring-average))', glow: 'hsl(var(--scoring-average) / 0.4)', level: 'Fair' };
  if (score >= 30) return { text: 'text-scoring-poor', stroke: 'hsl(var(--scoring-poor))', glow: 'hsl(var(--scoring-poor) / 0.4)', level: 'Needs Attention' };
  return { text: 'text-scoring-critical', stroke: 'hsl(var(--scoring-critical))', glow: 'hsl(var(--scoring-critical) / 0.4)', level: 'Critical' };
};

export const PremiumScoreGauge: React.FC<PremiumScoreGaugeProps> = ({
  score,
  size = 180,
  label,
  sublabel,
  className,
}) => {
  const [displayScore, setDisplayScore] = useState(0);
  const severity = getSeverityToken(score);
  const radius = (size / 2) - 14;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference - (score / 100) * circumference;
  const gradientId = `gauge-grad-${Math.random().toString(36).slice(2, 8)}`;

  useEffect(() => {
    if (score === 0) { setDisplayScore(0); return; }
    const duration = 1200;
    const steps = 40;
    const increment = score / steps;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      setDisplayScore(Math.min(Math.round(increment * step), score));
      if (step >= steps) clearInterval(interval);
    }, duration / steps);
    return () => clearInterval(interval);
  }, [score]);

  return (
    <div className={cn('flex flex-col items-center', className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="transform -rotate-90"
          style={{ width: size, height: size }}
        >
          {/* Background track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth={10}
            opacity={0.4}
          />
          {/* Gradient definition */}
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={severity.stroke} stopOpacity={1} />
              <stop offset="100%" stopColor={severity.stroke} stopOpacity={0.6} />
            </linearGradient>
          </defs>
          {/* Progress arc */}
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={10}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: progressOffset }}
            transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
            style={{
              filter: `drop-shadow(0 0 8px ${severity.glow})`,
            }}
            className="print:filter-none"
          />
        </svg>

        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className={cn('font-black tabular-nums', severity.text)}
            style={{ fontSize: size * 0.28 }}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.6, type: 'spring', stiffness: 200 }}
          >
            {displayScore}
          </motion.span>
          <span className="text-xs font-medium text-muted-foreground -mt-1">/ 100</span>
        </div>
      </div>

      {label && (
        <motion.div
          className="text-center mt-3"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
        >
          <div className={cn('text-sm font-bold', severity.text)}>{label || severity.level}</div>
          {sublabel && <div className="text-xs text-muted-foreground mt-0.5">{sublabel}</div>}
        </motion.div>
      )}
    </div>
  );
};
