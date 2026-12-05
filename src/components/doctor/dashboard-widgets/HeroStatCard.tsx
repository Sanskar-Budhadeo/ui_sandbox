import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon, TrendingUp, TrendingDown, Minus, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface HeroStatCardProps {
  title: string;
  value: number;
  subtitle?: string;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: LucideIcon;
  onClick?: () => void;
  greeting?: string;
}

export const HeroStatCard: React.FC<HeroStatCardProps> = ({
  title,
  value,
  subtitle,
  change,
  changeType = 'neutral',
  icon: Icon,
  onClick,
  greeting
}) => {
  const TrendIcon = changeType === 'positive' ? TrendingUp : changeType === 'negative' ? TrendingDown : Minus;

  return (
    <motion.div
      className={cn(
        'relative bg-gradient-to-br from-primary via-primary to-primary/80 rounded-2xl p-5 overflow-hidden shadow-lg',
        onClick && 'cursor-pointer'
      )}
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={onClick ? { scale: 1.02, y: -2 } : {}}
      whileTap={onClick ? { scale: 0.98 } : {}}
      onClick={onClick}
    >
      {/* Decorative elements */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full translate-y-1/2 -translate-x-1/2" />
      
      {/* Sparkle decoration */}
      <motion.div 
        className="absolute top-4 right-4"
        animate={{ rotate: [0, 15, -15, 0], scale: [1, 1.1, 1] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      >
        <Sparkles className="w-5 h-5 text-white/40" />
      </motion.div>

      <div className="relative z-10">
        {/* Greeting */}
        {greeting && (
          <motion.p 
            className="text-white/70 text-xs font-medium mb-1"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            {greeting}
          </motion.p>
        )}

        {/* Title with icon */}
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center">
            <Icon className="w-4 h-4 text-white" />
          </div>
          <span className="text-white/90 text-sm font-semibold uppercase tracking-wider">{title}</span>
        </div>

        {/* Main value */}
        <motion.div 
          className="flex items-baseline gap-3"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
        >
          <span className="text-5xl font-bold text-white tracking-tight">{value}</span>
          {subtitle && (
            <span className="text-white/60 text-sm">{subtitle}</span>
          )}
        </motion.div>

        {/* Change indicator */}
        {change && (
          <motion.div 
            className="flex items-center gap-2 mt-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            <div className={cn(
              'flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold',
              changeType === 'positive' && 'bg-white/20 text-white',
              changeType === 'negative' && 'bg-white/20 text-white',
              changeType === 'neutral' && 'bg-white/10 text-white/70'
            )}>
              <TrendIcon className="w-3 h-3" />
              {change}
            </div>
            <span className="text-white/50 text-xs">vs yesterday</span>
          </motion.div>
        )}
      </div>

      {/* Bottom gradient line */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-white/30 to-transparent" />
    </motion.div>
  );
};
