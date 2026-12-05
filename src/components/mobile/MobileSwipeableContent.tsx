
import React, { useState, useEffect } from 'react';
import { motion, PanInfo } from 'framer-motion';
import { ScrollArea } from '@/components/ui/scroll-area';

interface SwipeableTab {
  id: string;
  content: React.ReactNode;
}

interface MobileSwipeableContentProps {
  tabs: SwipeableTab[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
}

export const MobileSwipeableContent = ({
  tabs,
  activeTab,
  onTabChange
}: MobileSwipeableContentProps) => {
  const [dragInfo, setDragInfo] = useState({ isDragging: false, offset: 0 });
  const [containerWidth, setContainerWidth] = useState(0);
  
  const currentIndex = tabs.findIndex(tab => tab.id === activeTab);

  // Update container width on mount and resize
  useEffect(() => {
    const updateWidth = () => {
      // Use the actual viewport width for better responsiveness
      const vw = Math.min(window.innerWidth, document.documentElement.clientWidth);
      setContainerWidth(vw);
    };
    
    updateWidth();
    window.addEventListener('resize', updateWidth);
    window.addEventListener('orientationchange', () => {
      // Delay to account for orientation change
      setTimeout(updateWidth, 100);
    });
    
    return () => {
      window.removeEventListener('resize', updateWidth);
      window.removeEventListener('orientationchange', updateWidth);
    };
  }, []);

  // Reset drag info when activeTab changes
  useEffect(() => {
    setDragInfo({ isDragging: false, offset: 0 });
  }, [activeTab]);
  
  const handleDragEnd = (event: any, info: PanInfo) => {
    const threshold = containerWidth * 0.2; // 20% of screen width
    const velocity = Math.abs(info.velocity.x);
    const offset = info.offset.x;
    
    // More responsive swipe detection
    if (velocity > 500 || Math.abs(offset) > threshold) {
      if (offset > 0 && currentIndex > 0) {
        // Swipe right - go to previous tab
        onTabChange(tabs[currentIndex - 1].id);
      } else if (offset < 0 && currentIndex < tabs.length - 1) {
        // Swipe left - go to next tab
        onTabChange(tabs[currentIndex + 1].id);
      }
    }
    
    setDragInfo({ isDragging: false, offset: 0 });
  };

  const handleDrag = (event: any, info: PanInfo) => {
    // Constrain drag within reasonable bounds
    const maxOffset = containerWidth * 0.25;
    const constrainedOffset = Math.max(-maxOffset, Math.min(maxOffset, info.offset.x));
    setDragInfo({ isDragging: true, offset: constrainedOffset });
  };

  // Calculate the transform value for the container
  const getTransformValue = () => {
    const baseTransform = -(currentIndex * containerWidth);
    return dragInfo.isDragging ? baseTransform + dragInfo.offset : baseTransform;
  };

  if (!containerWidth) {
    return <div className="w-full h-full flex items-center justify-center">Loading...</div>;
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Swipeable Container */}
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.1}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        animate={{ 
          x: getTransformValue()
        }}
        transition={{ 
          type: dragInfo.isDragging ? "spring" : "tween",
          damping: 25,
          stiffness: 200,
          duration: dragInfo.isDragging ? 0 : 0.3
        }}
        className="flex h-full"
        style={{ 
          width: `${tabs.length * containerWidth}px`,
          willChange: 'transform'
        }}
      >
        {tabs.map((tab, index) => (
          <div 
            key={tab.id}
            className="flex-shrink-0 h-full"
            style={{ width: `${containerWidth}px` }}
          >
            {/* Only render content for current and adjacent tabs for performance */}
            {Math.abs(index - currentIndex) <= 1 && (
              <div className="w-full h-full">
                <ScrollArea className="h-full w-full">
                  <div className="px-0 py-2 pb-20 w-full">
                    <div className="w-full">
                      {tab.content}
                    </div>
                  </div>
                </ScrollArea>
              </div>
            )}
          </div>
        ))}
      </motion.div>
      
      {/* Swipe Indicator */}
      {dragInfo.isDragging && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="absolute bottom-4 left-1/2 transform -translate-x-1/2 z-nav"
        >
          <div className="flex space-x-2 bg-black/20 backdrop-blur-sm rounded-full px-3 py-2">
            {tabs.map((_, index) => (
              <div
                key={index}
                className={`w-2 h-2 rounded-full transition-all duration-200 ${
                  index === currentIndex ? 'bg-hair-primary scale-125' : 'bg-white/60'
                }`}
              />
            ))}
          </div>
        </motion.div>
      )}
    </div>
  );
};
