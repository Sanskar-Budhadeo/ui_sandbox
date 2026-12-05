
import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface MobileAnimationWrapperProps {
  children: React.ReactNode;
  animationType?: 'fade' | 'slide' | 'scale' | 'bounce' | 'zoom' | 'none';
  direction?: 'up' | 'down' | 'left' | 'right';
  delay?: number;
  duration?: number;
  staggerChildren?: boolean;
}

export const MobileAnimationWrapper = ({
  children,
  animationType = 'fade',
  direction = 'up',
  delay = 0,
  duration = 0.3,
  staggerChildren = false
}: MobileAnimationWrapperProps) => {
  if (animationType === 'none') {
    return <>{children}</>;
  }

  const getAnimationVariants = () => {
    switch (animationType) {
      case 'fade':
        return {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          exit: { opacity: 0 }
        };
      
      case 'slide':
        const slideDirections = {
          up: { y: 20 },
          down: { y: -20 },
          left: { x: 20 },
          right: { x: -20 }
        };
        return {
          initial: { opacity: 0, ...slideDirections[direction] },
          animate: { opacity: 1, x: 0, y: 0 },
          exit: { opacity: 0, ...slideDirections[direction] }
        };
      
      case 'scale':
        return {
          initial: { opacity: 0, scale: 0.8 },
          animate: { opacity: 1, scale: 1 },
          exit: { opacity: 0, scale: 0.8 }
        };
      
      case 'bounce':
        return {
          initial: { opacity: 0, y: -50 },
          animate: { opacity: 1, y: 0 },
          exit: { opacity: 0, y: 50 }
        };
      
      case 'zoom':
        return {
          initial: { opacity: 0, scale: 0 },
          animate: { opacity: 1, scale: 1 },
          exit: { opacity: 0, scale: 0 }
        };
      
      default:
        return {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          exit: { opacity: 0 }
        };
    }
  };

  const variants = getAnimationVariants();

  const containerVariants = staggerChildren ? {
    animate: {
      transition: {
        staggerChildren: 0.1
      }
    }
  } : {};

  return (
    <motion.div
      initial={variants.initial}
      animate={variants.animate}
      exit={variants.exit}
      variants={staggerChildren ? containerVariants : undefined}
      transition={{ 
        duration,
        delay,
        type: animationType === 'bounce' ? "spring" : "tween",
        stiffness: 300,
        damping: animationType === 'bounce' ? 20 : 30,
        ease: animationType === 'zoom' ? [0.34, 1.56, 0.64, 1] : "easeOut"
      }}
    >
      {children}
    </motion.div>
  );
};

export const MobilePageTransition = ({ children }: { children: React.ReactNode }) => {
  return (
    <AnimatePresence mode="wait">
      <MobileAnimationWrapper animationType="slide" direction="up" duration={0.4}>
        {children}
      </MobileAnimationWrapper>
    </AnimatePresence>
  );
};
