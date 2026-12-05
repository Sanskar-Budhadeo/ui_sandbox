
import React from 'react';
import { cn } from '@/lib/utils';
import { BackgroundPattern } from '@/components/ui/background-pattern';
import { motion } from "framer-motion";
import { ProductCategory } from '@/components/reports/types';

interface CategoryBackgroundProps {
  category?: ProductCategory | 'neutral';
  children?: React.ReactNode;
  className?: string;
  animated?: boolean;
  intensity?: 'light' | 'medium' | 'heavy';
}

export const CategoryBackground = ({
  category = 'neutral',
  children,
  className,
  animated = true,
  intensity = 'light',
}: CategoryBackgroundProps) => {
  // Get category-specific colors
  const getBgColor = () => {
    switch (category) {
      case 'medicine':
        return 'bg-gradient-to-br from-medicine-light via-white to-medicine-light/50';
      case 'cosmetic':
        return 'bg-gradient-to-br from-cosmetic-light via-white to-cosmetic-light/50';
      case 'skin':
        return 'bg-gradient-to-br from-skin-light via-white to-skin-light/50';
      case 'hair':
        return 'bg-gradient-to-br from-hair-light via-white to-hair-light/50';
      default:
        return 'bg-gradient-to-br from-gray-50 via-white to-gray-50/50';
    }
  };
  
  // Get pattern color
  const getPatternColor = () => {
    switch (category) {
      case 'medicine': return '#8B5CF6';
      case 'cosmetic': return '#3B82F6';
      case 'skin': return '#10B981';
      case 'hair': return '#F59E0B';
      default: return '#6B7280';
    }
  };
  
  // Get pattern type
  const getPatternType = () => {
    switch (category) {
      case 'medicine': return 'circles';
      case 'cosmetic': return 'dots';
      case 'skin': return 'waves';
      case 'hair': return 'grid';
      default: return 'grid';
    }
  };

  // Animated elements for the background
  const renderAnimatedElements = () => {
    if (!animated) return null;
    
    const orbColor = getPatternColor();
    
    return (
      <>
        {/* Main animated orbs */}
        <motion.div 
          className="absolute w-[500px] h-[500px] rounded-full filter blur-[100px] opacity-20"
          style={{ 
            top: '-10%', 
            right: '-10%',
            backgroundColor: orbColor
          }}
          animate={{
            scale: [1, 1.05, 1],
            opacity: [0.2, 0.25, 0.2],
            x: [0, 20, 0],
            y: [0, 30, 0],
          }}
          transition={{
            duration: 7,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        />
        
        <motion.div 
          className="absolute w-[400px] h-[400px] rounded-full filter blur-[100px] opacity-20"
          style={{ 
            bottom: '-5%', 
            left: '-5%',
            backgroundColor: orbColor
          }}
          animate={{
            scale: [1, 1.1, 1],
            opacity: [0.15, 0.2, 0.15],
            x: [0, -20, 0],
            y: [0, -30, 0],
          }}
          transition={{
            duration: 10,
            repeat: Infinity,
            ease: "easeInOut",
            delay: 1
          }}
        />

        {/* Additional floating particles for mobile */}
        {intensity !== 'light' && (
          <>
            <motion.div
              className="absolute w-32 h-32 rounded-full filter blur-2xl opacity-10"
              style={{ 
                top: '20%', 
                left: '10%',
                backgroundColor: orbColor
              }}
              animate={{
                y: [0, -40, 0],
                x: [0, 20, 0],
                scale: [1, 1.3, 1],
              }}
              transition={{
                duration: 8,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 0.5
              }}
            />
            
            <motion.div
              className="absolute w-24 h-24 rounded-full filter blur-xl opacity-15"
              style={{ 
                bottom: '30%', 
                right: '15%',
                backgroundColor: orbColor
              }}
              animate={{
                y: [0, 40, 0],
                x: [0, -20, 0],
                scale: [1, 1.2, 1],
              }}
              transition={{
                duration: 9,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 1.5
              }}
            />
          </>
        )}
      </>
    );
  };

  return (
    <div className={cn("relative h-full w-full overflow-hidden", getBgColor(), className)}>
      {renderAnimatedElements()}
      
      <BackgroundPattern 
        pattern={getPatternType()}
        color={getPatternColor()}
        intensity={intensity}
        animated={animated}
      />
      
      {children}
    </div>
  );
};
