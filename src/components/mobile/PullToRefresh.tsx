import React, { useState, useRef, useCallback } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';
import { Loader2, ArrowDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PullToRefreshProps {
  children: React.ReactNode;
  onRefresh: () => Promise<void>;
  disabled?: boolean;
  className?: string;
}

const PULL_THRESHOLD = 80;
const RESISTANCE = 2.5;

export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  children,
  onRefresh,
  disabled = false,
  className
}) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const startY = useRef<number>(0);
  const currentY = useRef<number>(0);
  const isPulling = useRef<boolean>(false);
  
  const pullDistance = useMotionValue(0);
  const pullProgress = useTransform(pullDistance, [0, PULL_THRESHOLD], [0, 1]);
  const pullRotation = useTransform(pullDistance, [0, PULL_THRESHOLD], [0, 180]);
  const pullOpacity = useTransform(pullDistance, [0, 30, PULL_THRESHOLD], [0, 0.5, 1]);

  const isAtTop = useCallback(() => {
    const container = containerRef.current;
    if (!container) return false;
    return container.scrollTop <= 0;
  }, []);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (disabled || isRefreshing) return;
    if (!isAtTop()) return;
    
    startY.current = e.touches[0].clientY;
    isPulling.current = true;
  }, [disabled, isRefreshing, isAtTop]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isPulling.current || disabled || isRefreshing) return;
    if (!isAtTop()) {
      isPulling.current = false;
      pullDistance.set(0);
      return;
    }

    currentY.current = e.touches[0].clientY;
    const delta = Math.max(0, (currentY.current - startY.current) / RESISTANCE);
    pullDistance.set(Math.min(delta, PULL_THRESHOLD * 1.5));
  }, [disabled, isRefreshing, isAtTop, pullDistance]);

  const handleTouchEnd = useCallback(async () => {
    if (!isPulling.current) return;
    isPulling.current = false;

    const currentPull = pullDistance.get();
    
    if (currentPull >= PULL_THRESHOLD && !isRefreshing) {
      setIsRefreshing(true);
      animate(pullDistance, PULL_THRESHOLD / 2, { duration: 0.2 });
      
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        animate(pullDistance, 0, { duration: 0.3 });
      }
    } else {
      animate(pullDistance, 0, { duration: 0.3 });
    }
  }, [pullDistance, isRefreshing, onRefresh]);

  return (
    <div
      ref={containerRef}
      className={cn("relative overflow-auto", className)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Pull indicator */}
      <motion.div
        style={{ height: pullDistance, opacity: pullOpacity }}
        className="flex items-center justify-center overflow-hidden bg-muted/30"
      >
        {isRefreshing ? (
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        ) : (
          <motion.div style={{ rotate: pullRotation }}>
            <ArrowDown className="h-5 w-5 text-muted-foreground" />
          </motion.div>
        )}
      </motion.div>
      
      {children}
    </div>
  );
};

export default PullToRefresh;
