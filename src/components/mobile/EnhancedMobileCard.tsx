
import React from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { useTheme } from './MobileThemeProvider';
import { cn } from '@/lib/utils';

interface EnhancedMobileCardProps {
  children: React.ReactNode;
  variant?: 'default' | 'glass' | 'elevated' | 'outlined';
  category?: 'medicine' | 'cosmetic' | 'skin' | 'hair';
  className?: string;
  onClick?: () => void;
  animated?: boolean;
}

export const EnhancedMobileCard = ({ 
  children, 
  variant = 'default',
  category,
  className,
  onClick,
  animated = true
}: EnhancedMobileCardProps) => {
  const { colorScheme, isDark, isNative } = useTheme();

  const getCardStyles = () => {
    const baseStyles = "transition-all duration-300";
    
    if (variant === 'glass') {
      return cn(baseStyles, "bg-card/80 backdrop-blur-md border border-border/20");
    }
    
    if (variant === 'elevated') {
      return cn(baseStyles, "shadow-xl border-0 bg-card");
    }
    
    if (variant === 'outlined') {
      return cn(baseStyles, "border-2 bg-transparent border-border");
    }

    // For monolithic theme, all categories use neutral styling
    return cn(baseStyles, "bg-card border border-border");
  };

  const content = (
    <Card className={cn(
      getCardStyles(),
      isNative && "native-card",
      onClick && "hover:shadow-lg active:shadow-sm"
    )}>
      <CardContent className="p-4">{children}</CardContent>
    </Card>
  );

  return animated ? (
    <motion.div
      whileTap={{ scale: onClick ? 0.98 : 1 }}
      whileHover={{ scale: onClick ? 1.02 : 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      className={cn(onClick && "cursor-pointer", className)}
      onClick={onClick}
    >
      {content}
    </motion.div>
  ) : (
    <div className={cn(onClick && "cursor-pointer", className)} onClick={onClick}>
      {content}
    </div>
  );
};
