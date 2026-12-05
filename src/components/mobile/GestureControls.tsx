
import React, { useRef, useEffect } from 'react';
import { motion, useMotionValue, useTransform, PanInfo } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useNativeFeatures } from '@/hooks/useNativeFeatures';

interface GestureControlsProps {
  children: React.ReactNode;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
}

export const GestureControls = ({ 
  children, 
  onSwipeLeft, 
  onSwipeRight, 
  onSwipeUp, 
  onSwipeDown 
}: GestureControlsProps) => {
  const navigate = useNavigate();
  const { hapticFeedback } = useNativeFeatures();
  
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  
  const rotateX = useTransform(y, [-200, 200], [5, -5]);
  const rotateY = useTransform(x, [-200, 200], [-5, 5]);

  const handlePanEnd = (event: any, info: PanInfo) => {
    const threshold = 100;
    const velocity = 500;

    // Horizontal swipes
    if (Math.abs(info.offset.x) > threshold || Math.abs(info.velocity.x) > velocity) {
      if (info.offset.x > 0) {
        // Swipe right
        hapticFeedback.light();
        if (onSwipeRight) {
          onSwipeRight();
        } else {
          navigate(-1); // Default: go back
        }
      } else {
        // Swipe left
        hapticFeedback.light();
        if (onSwipeLeft) {
          onSwipeLeft();
        } else {
          navigate('/scan'); // Default: go to scan
        }
      }
    }

    // Vertical swipes
    if (Math.abs(info.offset.y) > threshold || Math.abs(info.velocity.y) > velocity) {
      if (info.offset.y > 0) {
        // Swipe down
        hapticFeedback.light();
        // No default action: a full reload here restarted the app (splash screen)
        // whenever the user scrolled down on the camera/scan screen.
        onSwipeDown?.();
      } else {
        // Swipe up
        hapticFeedback.light();
        if (onSwipeUp) {
          onSwipeUp();
        } else {
          navigate('/dashboard'); // Default: go to dashboard
        }
      }
    }

    // Reset position
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      style={{ 
        x, 
        y, 
        rotateX, 
        rotateY,
        perspective: 1000
      }}
      drag
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={0.2}
      onPanEnd={handlePanEnd}
      className="h-full w-full"
    >
      {children}
    </motion.div>
  );
};

// Hook for gesture shortcuts
export const useGestureShortcuts = () => {
  const navigate = useNavigate();
  const { hapticFeedback } = useNativeFeatures();

  const gestureActions = {
    quickScan: () => {
      hapticFeedback.medium();
      navigate('/scan');
    },
    
    viewReports: () => {
      hapticFeedback.light();
      navigate('/reports');
    },
    
    goToDashboard: () => {
      hapticFeedback.light();
      navigate('/dashboard');
    },
    
    goBack: () => {
      hapticFeedback.light();
      navigate(-1);
    },
    
    refresh: () => {
      hapticFeedback.medium();
      window.location.reload();
    }
  };

  return gestureActions;
};

// Gesture Guide Component
export const GestureGuide = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      className="fixed bottom-20 left-4 right-4 bg-black/80 text-white p-4 rounded-xl z-nav"
    >
      <h3 className="font-semibold mb-2">Gesture Controls</h3>
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div>← Swipe Right: Go Back</div>
        <div>→ Swipe Left: Quick Scan</div>
        <div>↑ Swipe Up: Dashboard</div>
        <div>↓ Swipe Down: Refresh</div>
      </div>
    </motion.div>
  );
};
