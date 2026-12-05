
import { motion } from 'framer-motion';

interface ScanLineEffectProps {
  className?: string;
  color?: 'primary' | 'accent' | 'success';
  speed?: 'slow' | 'normal' | 'fast';
}

export const ScanLineEffect = ({ 
  className = '',
  color = 'primary',
  speed = 'normal'
}: ScanLineEffectProps) => {
  const colorClasses = {
    primary: 'from-transparent via-primary/40 to-transparent',
    accent: 'from-transparent via-accent/40 to-transparent',
    success: 'from-transparent via-success/40 to-transparent',
  };

  const glowColors = {
    primary: 'shadow-[0_0_20px_hsl(var(--primary)/0.5)]',
    accent: 'shadow-[0_0_20px_hsl(var(--accent)/0.5)]',
    success: 'shadow-[0_0_20px_hsl(var(--success)/0.5)]',
  };

  const speedDurations = {
    slow: 4,
    normal: 2.5,
    fast: 1.5,
  };

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`}>
      {/* Vertical scan line */}
      <motion.div
        className={`absolute left-0 right-0 h-[2px] bg-gradient-to-r ${colorClasses[color]} ${glowColors[color]}`}
        initial={{ top: '0%', opacity: 0 }}
        animate={{ 
          top: ['0%', '100%', '0%'],
          opacity: [0, 1, 0.8, 1, 0],
        }}
        transition={{
          duration: speedDurations[speed],
          repeat: Infinity,
          ease: 'easeInOut',
        }}
      />
      
      {/* Horizontal pulse lines */}
      <motion.div
        className={`absolute top-1/2 left-0 right-0 h-px bg-gradient-to-r ${colorClasses[color]}`}
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ 
          scaleX: [0, 1, 0],
          opacity: [0, 0.6, 0],
        }}
        transition={{
          duration: speedDurations[speed] * 1.5,
          repeat: Infinity,
          ease: 'easeOut',
          delay: 1,
        }}
      />
    </div>
  );
};
