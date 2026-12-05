
import { motion, useScroll, useTransform } from 'framer-motion';
import { ReactNode, useRef } from 'react';

interface ParallaxWrapperProps {
  children: ReactNode;
  className?: string;
  offset?: number;
  direction?: 'up' | 'down';
}

export const ParallaxWrapper = ({ 
  children, 
  className = '',
  offset = 50,
  direction = 'up'
}: ParallaxWrapperProps) => {
  const ref = useRef<HTMLDivElement>(null);
  
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const multiplier = direction === 'up' ? -1 : 1;
  const y = useTransform(scrollYProgress, [0, 1], [offset * multiplier, -offset * multiplier]);

  return (
    <motion.div
      ref={ref}
      style={{ y }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
