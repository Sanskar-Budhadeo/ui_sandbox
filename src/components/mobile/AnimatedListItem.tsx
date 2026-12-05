import React from 'react';
import { motion, type Variants } from 'framer-motion';
import { cn } from '@/lib/utils';

interface AnimatedListItemProps {
  children: React.ReactNode;
  index?: number;
  className?: string;
  onClick?: () => void;
  swipeable?: boolean;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 15, scale: 0.98 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      delay: index * 0.05,
      duration: 0.3,
      ease: [0.25, 0.46, 0.45, 0.94]
    }
  }),
  exit: { opacity: 0, y: -10, scale: 0.98 }
};

export const AnimatedListItem: React.FC<AnimatedListItemProps> = ({
  children,
  index = 0,
  className,
  onClick,
  swipeable = false,
  onSwipeLeft,
  onSwipeRight
}) => {
  return (
    <motion.div
      custom={index}
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={itemVariants}
      whileTap={onClick ? { scale: 0.98 } : undefined}
      drag={swipeable ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.2}
      onDragEnd={(_, info) => {
        if (info.offset.x < -100 && onSwipeLeft) {
          onSwipeLeft();
        } else if (info.offset.x > 100 && onSwipeRight) {
          onSwipeRight();
        }
      }}
      onClick={onClick}
      className={cn(
        "cursor-pointer",
        className
      )}
    >
      {children}
    </motion.div>
  );
};

export default AnimatedListItem;
