
import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const iconVariants = cva(
  "transition-colors duration-200",
  {
    variants: {
      size: {
        xs: 'h-3 w-3',
        sm: 'h-4 w-4', 
        md: 'h-5 w-5',
        lg: 'h-6 w-6',
        xl: 'h-8 w-8',
        '2xl': 'h-10 w-10'
      },
      variant: {
        default: 'text-foreground',
        muted: 'text-muted-foreground',
        medicine: 'text-category-medicine',
        cosmetic: 'text-category-cosmetic', 
        skin: 'text-category-skin',
        hair: 'text-category-hair',
        excellent: 'text-scoring-excellent',
        good: 'text-scoring-good',
        average: 'text-scoring-average',
        poor: 'text-scoring-poor',
        critical: 'text-scoring-critical',
        neutral: 'text-scoring-neutral'
      },
      background: {
        none: '',
        light: 'p-2 rounded-lg',
        medium: 'p-3 rounded-xl',
        strong: 'p-4 rounded-2xl'
      }
    },
    defaultVariants: {
      size: 'md',
      variant: 'default',
      background: 'none'
    }
  }
);

const backgroundVariants = cva(
  "",
  {
    variants: {
      variant: {
        default: 'bg-muted/20',
        medicine: 'bg-category-medicine-light',
        cosmetic: 'bg-category-cosmetic-light',
        skin: 'bg-category-skin-light',
        hair: 'bg-category-hair-light',
        excellent: 'bg-scoring-excellent/10',
        good: 'bg-scoring-good/10',
        average: 'bg-scoring-average/10',
        poor: 'bg-scoring-poor/10',
        critical: 'bg-scoring-critical/10',
        neutral: 'bg-scoring-neutral/10',
        muted: 'bg-muted/20'
      }
    },
    defaultVariants: {
      variant: 'default'
    }
  }
);

export interface EnhancedIconProps extends VariantProps<typeof iconVariants> {
  icon: LucideIcon;
  className?: string;
}

export const EnhancedIcon: React.FC<EnhancedIconProps> = ({ 
  icon: LucideIcon, 
  size,
  variant,
  background,
  className,
  ...props 
}) => {
  const iconClasses = cn(
    iconVariants({ size, variant }),
    background !== 'none' && backgroundVariants({ variant }),
    background !== 'none' && iconVariants({ background }),
    className
  );

  return (
    <LucideIcon 
      className={iconClasses}
      {...props}
    />
  );
};

// Category icon wrapper for consistent theming
export interface CategoryIconProps extends Omit<EnhancedIconProps, 'variant'> {
  category: 'medicine' | 'cosmetic' | 'skin' | 'hair';
  withBackground?: boolean;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  category,
  withBackground = false,
  className,
  ...props
}) => {
  return (
    <EnhancedIcon 
      variant={category} 
      background={withBackground ? 'light' : 'none'}
      className={className} 
      {...props} 
    />
  );
};

// Scoring icon for results display
export interface ScoringIconProps extends Omit<EnhancedIconProps, 'variant'> {
  score: number;
  withBackground?: boolean;
}

export const ScoringIcon: React.FC<ScoringIconProps> = ({
  score,
  withBackground = false,
  className,
  ...props
}) => {
  const getVariant = () => {
    if (score >= 85) return 'excellent';
    if (score >= 70) return 'good';
    if (score >= 50) return 'average';
    if (score >= 30) return 'poor';
    return 'critical';
  };

  return (
    <EnhancedIcon 
      variant={getVariant()} 
      background={withBackground ? 'light' : 'none'}
      className={className} 
      {...props} 
    />
  );
};
