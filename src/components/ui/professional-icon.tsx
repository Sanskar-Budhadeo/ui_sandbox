import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const iconVariants = cva(
  "inline-flex items-center justify-center transition-all duration-200",
  {
    variants: {
      variant: {
        default: "text-foreground",
        primary: "text-primary",
        secondary: "text-muted-foreground",
        success: "text-scoring-excellent",
        warning: "text-scoring-average",
        error: "text-scoring-poor",
        medicine: "text-category-medicine",
        cosmetic: "text-category-cosmetic",
        skin: "text-category-skin",
        hair: "text-category-hair",
      },
      size: {
        xs: "h-3 w-3",
        sm: "h-4 w-4",
        md: "h-5 w-5",
        lg: "h-6 w-6",
        xl: "h-8 w-8",
        "2xl": "h-10 w-10",
      },
      container: {
        none: "",
        minimal: "p-1.5 rounded-md bg-muted/30",
        subtle: "p-2 rounded-lg bg-muted/50",
        default: "p-2.5 rounded-lg bg-background border border-border shadow-sm",
        elevated: "p-3 rounded-xl bg-background border border-border shadow-md",
        gradient: "p-3 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 border border-primary/20",
      },
      animation: {
        none: "",
        pulse: "animate-pulse",
        bounce: "hover:animate-bounce",
        spin: "animate-spin",
        hover: "hover:scale-110 hover:rotate-6",
      }
    },
    defaultVariants: {
      variant: "default",
      size: "md",
      container: "none",
      animation: "none",
    },
  }
);

export interface ProfessionalIconProps extends VariantProps<typeof iconVariants> {
  icon: LucideIcon;
  className?: string;
  containerClassName?: string;
}

export const ProfessionalIcon: React.FC<ProfessionalIconProps> = ({
  icon: Icon,
  variant,
  size,
  container,
  animation,
  className,
  containerClassName,
}) => {
  const iconElement = (
    <Icon
      className={cn(
        iconVariants({ variant, size, animation }),
        container === "none" && className
      )}
    />
  );

  if (container === "none") {
    return iconElement;
  }

  return (
    <div
      className={cn(
        iconVariants({ container }),
        containerClassName,
        className
      )}
    >
      {iconElement}
    </div>
  );
};

// Preset icon components for common use cases
export const StatusIcon: React.FC<{ icon: LucideIcon; status: 'success' | 'warning' | 'error'; size?: VariantProps<typeof iconVariants>['size'] }> = ({ 
  icon, 
  status,
  size = "md"
}) => (
  <ProfessionalIcon
    icon={icon}
    variant={status}
    size={size}
    container="subtle"
    animation="hover"
  />
);

export const CategoryIcon: React.FC<{ icon: LucideIcon; category: 'medicine' | 'cosmetic' | 'skin' | 'hair'; size?: VariantProps<typeof iconVariants>['size'] }> = ({ 
  icon, 
  category,
  size = "md"
}) => (
  <ProfessionalIcon
    icon={icon}
    variant={category}
    size={size}
    container="gradient"
  />
);
