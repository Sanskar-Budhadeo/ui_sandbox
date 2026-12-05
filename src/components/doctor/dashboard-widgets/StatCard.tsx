import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'positive' | 'negative' | 'neutral';
  icon: LucideIcon;
  gradient: string;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  change,
  changeType = 'neutral',
  icon: Icon,
  gradient,
  onClick
}) => {
  return (
    <motion.div
      className={cn(
        'relative bg-gradient-to-br from-card to-card/50 rounded-xl p-4 border border-border/50 overflow-hidden transition-all duration-300 shadow-sm',
        onClick && 'cursor-pointer hover:shadow-lg hover:border-primary/40 hover:-translate-y-1'
      )}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={onClick ? { scale: 1.02 } : {}}
      onClick={onClick}
    >
      {/* Subtle background gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-transparent to-primary/5 opacity-50" />
      
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider truncate">{title}</p>
          <h3 className="text-3xl font-bold text-foreground mb-2">{value}</h3>

          {change && (
            <div className="flex items-center gap-1.5">
              <span className={cn(
                'text-xs font-bold px-2 py-0.5 rounded-full',
                changeType === 'positive' && 'text-scoring-good bg-scoring-good/10',
                changeType === 'negative' && 'text-scoring-poor bg-scoring-poor/10',
                changeType === 'neutral' && 'text-muted-foreground bg-muted'
              )}>
                {change}
              </span>
              <span className="text-[10px] text-muted-foreground">vs yesterday</span>
            </div>
          )}
        </div>

        <div className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md',
          gradient
        )}>
          <Icon className="w-6 h-6 text-white" />
        </div>
      </div>
    </motion.div>
  );
};
