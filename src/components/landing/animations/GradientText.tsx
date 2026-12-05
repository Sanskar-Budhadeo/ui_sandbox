import { motion, useInView } from 'framer-motion';
import { ReactNode, useRef } from 'react';

interface GradientTextProps {
  children: ReactNode;
  className?: string;
  colors?: string[];
  animated?: boolean;
}

export const GradientText = ({
  children,
  className = '',
  colors = ['hsl(var(--primary))', 'hsl(var(--category-medicine))', 'hsl(var(--primary))'],
  animated = true
}: GradientTextProps) => {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true });

  const gradient = `linear-gradient(90deg, ${colors.join(', ')})`;

  return (
    <motion.span
      ref={ref}
      className={`bg-clip-text text-transparent ${className}`}
      style={{
        backgroundImage: gradient,
        backgroundSize: animated ? '200% 100%' : '100% 100%',
      }}
      initial={animated ? { backgroundPosition: '100% 0%' } : undefined}
      animate={animated && isInView ? { 
        backgroundPosition: ['100% 0%', '0% 0%', '100% 0%'] 
      } : undefined}
      transition={animated ? {
        duration: 5,
        repeat: Infinity,
        ease: 'linear'
      } : undefined}
    >
      {children}
    </motion.span>
  );
};
