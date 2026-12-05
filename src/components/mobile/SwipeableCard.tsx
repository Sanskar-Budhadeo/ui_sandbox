import React, { useState } from 'react';
import { motion, useMotionValue, useTransform, PanInfo } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Trash2, Archive, Check } from 'lucide-react';

interface SwipeAction {
  icon: React.ReactNode;
  color: string;
  bgColor: string;
  onAction: () => void;
}

interface SwipeableCardProps {
  children: React.ReactNode;
  leftAction?: SwipeAction;
  rightAction?: SwipeAction;
  className?: string;
  threshold?: number;
}

export const SwipeableCard: React.FC<SwipeableCardProps> = ({
  children,
  leftAction,
  rightAction,
  className,
  threshold = 80
}) => {
  const [isSwipingLeft, setIsSwipingLeft] = useState(false);
  const [isSwipingRight, setIsSwipingRight] = useState(false);
  
  const x = useMotionValue(0);
  
  const leftOpacity = useTransform(x, [0, threshold], [0, 1]);
  const rightOpacity = useTransform(x, [-threshold, 0], [1, 0]);
  const leftScale = useTransform(x, [0, threshold], [0.5, 1]);
  const rightScale = useTransform(x, [-threshold, 0], [1, 0.5]);

  const handleDragEnd = (_: any, info: PanInfo) => {
    if (info.offset.x > threshold && leftAction) {
      leftAction.onAction();
    } else if (info.offset.x < -threshold && rightAction) {
      rightAction.onAction();
    }
    setIsSwipingLeft(false);
    setIsSwipingRight(false);
  };

  const handleDrag = (_: any, info: PanInfo) => {
    setIsSwipingLeft(info.offset.x > 20);
    setIsSwipingRight(info.offset.x < -20);
  };

  return (
    <div className={cn("relative overflow-hidden rounded-2xl", className)}>
      {/* Left action background */}
      {leftAction && (
        <motion.div
          className={cn(
            "absolute inset-y-0 left-0 flex items-center justify-start pl-4 rounded-l-2xl",
            leftAction.bgColor
          )}
          style={{ opacity: leftOpacity }}
        >
          <motion.div style={{ scale: leftScale }} className={leftAction.color}>
            {leftAction.icon}
          </motion.div>
        </motion.div>
      )}

      {/* Right action background */}
      {rightAction && (
        <motion.div
          className={cn(
            "absolute inset-y-0 right-0 flex items-center justify-end pr-4 rounded-r-2xl",
            rightAction.bgColor
          )}
          style={{ opacity: rightOpacity }}
        >
          <motion.div style={{ scale: rightScale }} className={rightAction.color}>
            {rightAction.icon}
          </motion.div>
        </motion.div>
      )}

      {/* Main card content */}
      <motion.div
        drag="x"
        dragConstraints={{ left: rightAction ? -threshold * 1.5 : 0, right: leftAction ? threshold * 1.5 : 0 }}
        dragElastic={0.2}
        style={{ x }}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        className="relative z-10 bg-card"
      >
        {children}
      </motion.div>
    </div>
  );
};

// Pre-configured action presets
export const deleteAction = (onDelete: () => void): SwipeAction => ({
  icon: <Trash2 className="w-5 h-5" />,
  color: "text-white",
  bgColor: "bg-destructive",
  onAction: onDelete
});

export const archiveAction = (onArchive: () => void): SwipeAction => ({
  icon: <Archive className="w-5 h-5" />,
  color: "text-white", 
  bgColor: "bg-scoring-average",
  onAction: onArchive
});

export const completeAction = (onComplete: () => void): SwipeAction => ({
  icon: <Check className="w-5 h-5" />,
  color: "text-white",
  bgColor: "bg-scoring-excellent",
  onAction: onComplete
});

export default SwipeableCard;
