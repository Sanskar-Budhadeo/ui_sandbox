
import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface IconProps {
  icon: LucideIcon;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'default' | 'medicine' | 'cosmetic' | 'skin' | 'hair' | 'muted';
  className?: string;
}

const iconSizes = {
  xs: 'h-3 w-3',
  sm: 'h-4 w-4', 
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
  xl: 'h-8 w-8'
};

const iconVariants = {
  default: 'text-foreground',
  medicine: 'text-category-medicine',
  cosmetic: 'text-category-cosmetic', 
  skin: 'text-category-skin',
  hair: 'text-category-hair',
  muted: 'text-muted-foreground'
};

export const Icon: React.FC<IconProps> = ({ 
  icon: LucideIcon, 
  size = 'md',
  variant = 'default',
  className,
  ...props 
}) => {
  return (
    <LucideIcon 
      className={cn(
        iconSizes[size],
        iconVariants[variant],
        'transition-colors duration-200',
        className
      )}
      {...props}
    />
  );
};

// Category icon wrapper for consistent theming
export interface CategoryIconProps extends Omit<IconProps, 'variant'> {
  category: 'medicine' | 'cosmetic' | 'skin' | 'hair';
  background?: boolean;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  category,
  background = false,
  className,
  ...props
}) => {
  if (background) {
    return (
      <div className={cn(
        'rounded-lg p-2 transition-all duration-200',
        `bg-category-${category}-light`,
        className
      )}>
        <Icon variant={category} {...props} />
      </div>
    );
  }

  return <Icon variant={category} className={className} {...props} />;
};
