import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface CategoryPillOption {
  value: string;
  label: string;
  emoji?: string;
  activeColor?: string;
  count?: number;
}

interface CategoryPillSelectorProps {
  options: CategoryPillOption[];
  selected: string;
  onChange: (value: string) => void;
  compact?: boolean;
  className?: string;
}

export const CategoryPillSelector: React.FC<CategoryPillSelectorProps> = ({
  options,
  selected,
  onChange,
  compact = false,
  className
}) => {
  return (
    <div className={cn(
      "flex flex-wrap items-center gap-1.5",
      className
    )}>
      {options.map((option, index) => {
        const isActive = selected === option.value;
        
        return (
          <motion.button
            key={option.value}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.03 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-full font-medium transition-all duration-200",
              compact ? "px-2.5 py-1 text-xs h-7" : "px-3 py-1.5 text-sm h-8",
              isActive 
                ? cn(
                    option.activeColor || "bg-primary",
                    "text-white shadow-md"
                  )
                : "bg-muted/60 text-muted-foreground hover:bg-muted"
            )}
          >
            <span className="flex items-center gap-1">
              {option.emoji && <span>{option.emoji}</span>}
              {(!compact || option.value === 'all') && <span>{option.label}</span>}
              {option.count !== undefined && option.count > 0 && (
                <span className={cn(
                  "ml-1 px-1.5 py-0.5 rounded-full text-xs",
                  isActive ? "bg-white/20" : "bg-muted-foreground/20"
                )}>
                  {option.count}
                </span>
              )}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
};

export default CategoryPillSelector;
