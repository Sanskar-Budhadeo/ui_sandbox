import React from 'react';
import { LucideIcon } from 'lucide-react';
import { motion } from 'framer-motion';
import { ProfessionalIcon } from './professional-icon';
import { cn } from '@/lib/utils';

interface SectionHeaderProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  variant?: 'default' | 'gradient' | 'minimal';
  className?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  icon,
  title,
  description,
  badge,
  action,
  variant = 'default',
  className,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex items-center justify-between",
        variant === 'gradient' && "p-6 rounded-xl bg-gradient-to-br from-primary/5 to-accent/5 border border-primary/10",
        variant === 'default' && "pb-4 border-b border-border",
        className
      )}
    >
      <div className="flex items-center gap-4">
        {icon && (
          <ProfessionalIcon
            icon={icon}
            variant="primary"
            size="lg"
            container="elevated"
          />
        )}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
            {badge}
          </div>
          {description && (
            <p className="text-sm text-muted-foreground max-w-2xl">
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div>{action}</div>}
    </motion.div>
  );
};
