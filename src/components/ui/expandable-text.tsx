import React, { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface ExpandableTextProps {
  text: string;
  maxLines?: 1 | 2 | 3;
  className?: string;
  textClassName?: string;
}

export const ExpandableText: React.FC<ExpandableTextProps> = ({
  text,
  maxLines = 2,
  className,
  textClassName
}) => {
  const [expanded, setExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const checkOverflow = () => {
      if (textRef.current) {
        setIsOverflowing(textRef.current.scrollHeight > textRef.current.clientHeight);
      }
    };
    
    checkOverflow();
    // Recheck on window resize
    window.addEventListener('resize', checkOverflow);
    return () => window.removeEventListener('resize', checkOverflow);
  }, [text, maxLines]);

  if (!text) return null;

  const lineClampClass = {
    1: 'line-clamp-1',
    2: 'line-clamp-2',
    3: 'line-clamp-3'
  }[maxLines];

  return (
    <div 
      className={cn(className, isOverflowing && "cursor-pointer")}
      onClick={(e) => {
        if (isOverflowing) {
          e.stopPropagation();
          setExpanded(!expanded);
        }
      }}
    >
      <p
        ref={textRef}
        className={cn(
          "text-xs text-muted-foreground transition-all duration-200",
          !expanded && lineClampClass,
          isOverflowing && !expanded && "select-none",
          textClassName
        )}
      >
        {text}
      </p>
    </div>
  );
};
