
import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { useTheme } from './MobileThemeProvider';
import { cn } from '@/lib/utils';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

interface PlatformSpecificButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link' | 'native';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  children: React.ReactNode;
  hapticFeedback?: boolean;
  category?: 'medicine' | 'cosmetic' | 'skin' | 'hair';
}

export const PlatformSpecificButton = ({ 
  variant = 'default',
  size = 'default',
  children,
  hapticFeedback = true,
  category,
  className,
  onClick,
  ...props
}: PlatformSpecificButtonProps) => {
  const { colorScheme, isDark, isNative } = useTheme();

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (hapticFeedback && isNative) {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
    onClick?.(e);
  };

  const getCategoryStyles = () => {
    // For monolithic theme, all categories use neutral styling
    return "bg-primary hover:bg-primary/90 text-primary-foreground";
  };

  const getNativeStyles = () => {
    if (!isNative) return '';
    
    return cn(
      "font-medium tracking-wide",
      "ios:rounded-xl android:rounded-lg",
      "shadow-sm active:shadow-none",
      "transform active:scale-95 transition-all duration-150"
    );
  };

  if (variant === 'native') {
    return (
      <motion.div
        whileTap={{ scale: 0.95 }}
        transition={{ type: "spring", stiffness: 300, damping: 20 }}
      >
        <button
          className={cn(
            "px-6 py-3 rounded-xl font-semibold shadow-lg",
            getCategoryStyles(),
            getNativeStyles(),
            className
          )}
          onClick={handleClick}
          {...props}
        >
          {children}
        </button>
      </motion.div>
    );
  }

  return (
    <Button
      variant={variant}
      size={size}
      className={cn(
        getCategoryStyles(),
        getNativeStyles(),
        className
      )}
      onClick={handleClick}
      {...props}
    >
      {children}
    </Button>
  );
};
