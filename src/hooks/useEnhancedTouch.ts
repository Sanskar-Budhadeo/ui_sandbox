
import { useState, useEffect, useCallback } from 'react';
import { useMobileDetection } from './useMobileDetection';

interface TouchGesture {
  type: 'tap' | 'longPress' | 'swipe' | 'pinch';
  startTime: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

interface SwipeDirection {
  direction: 'left' | 'right' | 'up' | 'down' | null;
  distance: number;
}

interface UseEnhancedTouchOptions {
  onTap?: () => void;
  onLongPress?: () => void;
  onSwipe?: (direction: SwipeDirection) => void;
  longPressDuration?: number;
  swipeThreshold?: number;
  enableHapticFeedback?: boolean;
}

export const useEnhancedTouch = (options: UseEnhancedTouchOptions = {}) => {
  const {
    onTap,
    onLongPress,
    onSwipe,
    longPressDuration = 500,
    swipeThreshold = 50,
    enableHapticFeedback = true
  } = options;

  const { isMobile } = useMobileDetection();
  const [gesture, setGesture] = useState<TouchGesture | null>(null);
  const [longPressTimer, setLongPressTimer] = useState<NodeJS.Timeout | null>(null);

  const triggerHapticFeedback = useCallback(async (type: 'light' | 'medium' | 'heavy' = 'light') => {
    if (!enableHapticFeedback || !isMobile) return;
    
    try {
      // Try to use Capacitor haptics if available
      if (typeof window !== 'undefined' && (window as any).Capacitor) {
        const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
        const style = type === 'light' ? ImpactStyle.Light : 
                    type === 'medium' ? ImpactStyle.Medium : 
                    ImpactStyle.Heavy;
        await Haptics.impact({ style });
      }
    } catch (error) {
      // Fallback to web vibration API
      if (navigator.vibrate) {
        const duration = type === 'light' ? 10 : type === 'medium' ? 20 : 30;
        navigator.vibrate(duration);
      }
    }
  }, [enableHapticFeedback, isMobile]);

  const calculateSwipeDirection = useCallback((startX: number, startY: number, endX: number, endY: number): SwipeDirection => {
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

    if (distance < swipeThreshold) {
      return { direction: null, distance: 0 };
    }

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      return {
        direction: deltaX > 0 ? 'right' : 'left',
        distance
      };
    } else {
      return {
        direction: deltaY > 0 ? 'down' : 'up',
        distance
      };
    }
  }, [swipeThreshold]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (!isMobile) return;

    const touch = e.touches[0];
    const newGesture: TouchGesture = {
      type: 'tap',
      startTime: Date.now(),
      startX: touch.clientX,
      startY: touch.clientY,
      currentX: touch.clientX,
      currentY: touch.clientY
    };

    setGesture(newGesture);

    // Start long press timer
    const timer = setTimeout(() => {
      triggerHapticFeedback('medium');
      onLongPress?.();
      setGesture(prev => prev ? { ...prev, type: 'longPress' } : null);
    }, longPressDuration);

    setLongPressTimer(timer);
  }, [isMobile, longPressDuration, onLongPress, triggerHapticFeedback]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!gesture || !isMobile) return;

    const touch = e.touches[0];
    setGesture(prev => prev ? {
      ...prev,
      currentX: touch.clientX,
      currentY: touch.clientY
    } : null);

    // Cancel long press if moved too much
    const deltaX = Math.abs(touch.clientX - gesture.startX);
    const deltaY = Math.abs(touch.clientY - gesture.startY);
    
    if (deltaX > 10 || deltaY > 10) {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        setLongPressTimer(null);
      }
    }
  }, [gesture, isMobile, longPressTimer]);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!gesture || !isMobile) return;

    // Clear long press timer
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      setLongPressTimer(null);
    }

    const duration = Date.now() - gesture.startTime;

    // Handle swipe
    const swipeDirection = calculateSwipeDirection(
      gesture.startX,
      gesture.startY,
      gesture.currentX,
      gesture.currentY
    );

    if (swipeDirection.direction) {
      triggerHapticFeedback('light');
      onSwipe?.(swipeDirection);
      setGesture(null);
      return;
    }

    // Handle tap (if not a long press and didn't move much)
    if (gesture.type === 'tap' && duration < longPressDuration) {
      triggerHapticFeedback('light');
      onTap?.();
    }

    setGesture(null);
  }, [gesture, isMobile, longPressTimer, longPressDuration, calculateSwipeDirection, onTap, onSwipe, triggerHapticFeedback]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
      }
    };
  }, [longPressTimer]);

  return {
    touchHandlers: {
      onTouchStart: handleTouchStart,
      onTouchMove: handleTouchMove,
      onTouchEnd: handleTouchEnd
    },
    currentGesture: gesture,
    triggerHapticFeedback
  };
};
