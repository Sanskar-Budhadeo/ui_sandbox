import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface FloatingParticle {
  id: number;
  size: number;
  x: number;
  y: number;
  delay: number;
  duration: number;
}

interface MobileAnimatedBackgroundProps {
  category?: 'medicine' | 'cosmetic' | 'skin' | 'hair' | 'neutral';
  intensity?: 'subtle' | 'medium' | 'high';
  children?: React.ReactNode;
  className?: string;
}

export const MobileAnimatedBackground = ({
  category = 'neutral',
  intensity = 'medium',
  children,
  className
}: MobileAnimatedBackgroundProps) => {
  // Generate particles based on intensity
  const particleCount = intensity === 'subtle' ? 8 : intensity === 'medium' ? 15 : 25;
  
  const particles: FloatingParticle[] = React.useMemo(() => 
    Array.from({ length: particleCount }, (_, i) => ({
      id: i,
      size: Math.random() * 60 + 20,
      x: Math.random() * 100,
      y: Math.random() * 100,
      delay: Math.random() * 5,
      duration: Math.random() * 20 + 15
    })),
    [particleCount]
  );

  // Category-specific colors
  const getCategoryColors = () => {
    switch (category) {
      case 'medicine':
        return {
          primary: 'hsl(var(--category-medicine))',
          secondary: 'hsl(var(--category-medicine-light))',
          gradient: 'from-category-medicine/10 via-category-medicine/5 to-transparent'
        };
      case 'cosmetic':
        return {
          primary: 'hsl(var(--category-cosmetic))',
          secondary: 'hsl(var(--category-cosmetic-light))',
          gradient: 'from-category-cosmetic/10 via-category-cosmetic/5 to-transparent'
        };
      case 'skin':
        return {
          primary: 'hsl(var(--category-skin))',
          secondary: 'hsl(var(--category-skin-light))',
          gradient: 'from-category-skin/10 via-category-skin/5 to-transparent'
        };
      case 'hair':
        return {
          primary: 'hsl(var(--category-hair))',
          secondary: 'hsl(var(--category-hair-light))',
          gradient: 'from-category-hair/10 via-category-hair/5 to-transparent'
        };
      default:
        return {
          primary: 'hsl(var(--muted-foreground))',
          secondary: 'hsl(var(--muted))',
          gradient: 'from-muted/10 via-muted/5 to-transparent'
        };
    }
  };

  const colors = getCategoryColors();

  return (
    <div className={cn("relative w-full overflow-hidden", className)}>
      {/* Gradient background waves */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className={cn("absolute inset-0 bg-gradient-to-br", colors.gradient)}
          animate={{
            scale: [1, 1.1, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
        
        {/* Animated orbs */}
        <motion.div
          className="absolute top-0 right-0 w-64 h-64 rounded-full blur-3xl opacity-20"
          style={{ backgroundColor: colors.primary }}
          animate={{
            scale: [1, 1.2, 1],
            x: [0, 20, 0],
            y: [0, 30, 0],
          }}
          transition={{
            duration: 10,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
        
        <motion.div
          className="absolute bottom-0 left-0 w-56 h-56 rounded-full blur-3xl opacity-15"
          style={{ backgroundColor: colors.primary }}
          animate={{
            scale: [1, 1.3, 1],
            x: [0, -20, 0],
            y: [0, -30, 0],
          }}
          transition={{
            duration: 12,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 2
          }}
        />
      </div>

      {/* Floating particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {particles.map((particle) => (
          <motion.div
            key={particle.id}
            className="absolute rounded-full opacity-20"
            style={{
              width: particle.size,
              height: particle.size,
              left: `${particle.x}%`,
              top: `${particle.y}%`,
              backgroundColor: colors.primary,
              filter: 'blur(8px)'
            }}
            animate={{
              y: [0, -30, 0],
              x: [0, Math.sin(particle.id) * 20, 0],
              scale: [1, 1.2, 1],
              opacity: [0.1, 0.3, 0.1]
            }}
            transition={{
              duration: particle.duration,
              repeat: Infinity,
              delay: particle.delay,
              ease: "easeInOut"
            }}
          />
        ))}
      </div>

      {/* Content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};

// Lightweight version for cards and smaller components
export const MobileAnimatedCardBackground = ({
  category = 'neutral',
  children,
  className
}: Omit<MobileAnimatedBackgroundProps, 'intensity'>) => {
  const getCategoryGradient = () => {
    switch (category) {
      case 'medicine':
        return 'from-category-medicine/5 to-transparent';
      case 'cosmetic':
        return 'from-category-cosmetic/5 to-transparent';
      case 'skin':
        return 'from-category-skin/5 to-transparent';
      case 'hair':
        return 'from-category-hair/5 to-transparent';
      default:
        return 'from-muted/5 to-transparent';
    }
  };

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <motion.div
        className={cn("absolute inset-0 bg-gradient-to-br", getCategoryGradient())}
        animate={{
          opacity: [0.3, 0.6, 0.3],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      />
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
};
